// The game service. The server holds the full state of each game. The browser receives views only.
import crypto from 'node:crypto';
import { getSetting } from './db.js';

export const DEFAULT_ROLES = { opponent: 'bot', rulesmaker: 'claude', adjudicator: 'none', autoImplement: true };
export const roles = db => ({ ...DEFAULT_ROLES, ...(getSetting(db, 'roles') || {}) });

const strip = html => String(html).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

export class Games {
  constructor({ db, rulesets, agents, hub }) {
    this.db = db; this.rulesets = rulesets; this.agents = agents; this.hub = hub;
    this.locks = new Map();
    this.thinking = new Set();
    this.onOver = null; // set by the amendment service
  }

  // One action at a time for each user.
  lock(userId, fn) {
    const prev = this.locks.get(userId) || Promise.resolve();
    const run = prev.then(fn);
    const tail = run.catch(() => {});
    this.locks.set(userId, tail);
    tail.then(() => { if (this.locks.get(userId) === tail) this.locks.delete(userId); });
    return run;
  }

  profile(userId) { return JSON.parse(this.db.prepare('SELECT profile FROM users WHERE id = ?').get(userId).profile); }
  saveProfile(userId, p) { this.db.prepare('UPDATE users SET profile = ? WHERE id = ?').run(JSON.stringify(p), userId); }
  row(userId) { return this.db.prepare('SELECT * FROM games WHERE user_id = ? AND status <> ? ORDER BY id DESC LIMIT 1').get(userId, 'abandoned'); }

  async snapshot(userId) {
    const out = await this.lock(userId, async () => {
      let g = this.row(userId);
      if (!g) { await this.start(userId); g = this.row(userId); }
      const E = await this.rulesets.engine(g.ruleset);
      const S = JSON.parse(g.state), M = this.profile(userId);
      if (g.status === 'active') this.runBot(userId, g, E, S, M); // after a restart, the built-in opponent can owe a move
      return { seq: g.seq, game: this.info(g), view: E.view(S, M) };
    });
    this.afterStep(userId, out.game.id);
    return out;
  }

  info(g) { return { id: g.id, number: g.number, ruleset: g.ruleset, status: g.status, winner: g.winner, drivers: JSON.parse(g.drivers) }; }

  newGame(userId) {
    return this.lock(userId, async () => {
      const steps = await this.start(userId);
      this.afterStep(userId, this.row(userId).id);
      return { steps, game: this.info(this.row(userId)) };
    });
  }

  // Starts a game on the active ruleset. A game in progress is abandoned.
  async start(userId) {
    this.db.prepare("UPDATE games SET status = 'abandoned', ended_at = ? WHERE user_id = ? AND status = 'active'").run(Date.now(), userId);
    const rs = this.rulesets.active().ruleset;
    const E = await this.rulesets.engine(rs);
    const M = this.profile(userId);
    const seed = crypto.randomInt(1, 2 ** 31 - 1);
    const { state, fx } = E.create(M, seed);
    const number = M.record.you + M.record.claude + 1;
    const drivers = { you: 'human', claude: roles(this.db).opponent };
    const id = Number(this.db.prepare('INSERT INTO games (user_id, number, ruleset, seed, status, seq, drivers, state, created_at) VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?)')
      .run(userId, number, rs, seed, 'active', JSON.stringify(drivers), '{}', Date.now()).lastInsertRowid);
    state.id = id;
    this.db.prepare('UPDATE games SET state = ? WHERE id = ?').run(JSON.stringify(state), id);
    this.saveProfile(userId, M);
    const step = { game: id, seq: 1, by: 'you', fx, view: E.view(state, M) };
    this.hub.send(userId, 'game.step', step);
    return [step, ...this.runBot(userId, this.db.prepare('SELECT * FROM games WHERE id = ?').get(id), E, state, M)];
  }

  intent(userId, intent) {
    return this.lock(userId, async () => {
      const g = this.row(userId);
      if (!g || g.status !== 'active') return { error: 'No game is in progress.', code: 409 };
      const E = await this.rulesets.engine(g.ruleset);
      const S = JSON.parse(g.state), M = this.profile(userId);
      if (E.waitsFor(S) !== 'you') return { error: 'It is not your turn.', code: 409, seq: g.seq };
      const r = E.apply(S, M, 'you', intent);
      if (!r.ok) return { error: r.error, code: 409, seq: g.seq };
      const steps = [this.commit(userId, g, E, S, M, 'you', 'human', intent, r.fx)];
      // The built-in opponent answers in the same request. Another agent answers later, on the event stream.
      steps.push(...this.runBot(userId, g, E, S, M));
      this.afterStep(userId, g.id);
      return { steps };
    });
  }

  commit(userId, g, E, S, M, seat, driver, intent, fx) {
    g.seq++;
    const over = S.over && g.status === 'active';
    if (over) { g.status = 'over'; g.winner = S.over; }
    this.db.prepare('UPDATE games SET state = ?, seq = ?, status = ?, winner = ?, ended_at = ? WHERE id = ?').run(JSON.stringify(S), g.seq, g.status, g.winner ?? null, over ? Date.now() : g.ended_at ?? null, g.id);
    this.db.prepare('INSERT INTO game_events (game_id, seq, seat, driver, intent, at) VALUES (?, ?, ?, ?, ?, ?)').run(g.id, g.seq, seat, driver, JSON.stringify(intent), Date.now());
    this.saveProfile(userId, M);
    const step = { game: g.id, seq: g.seq, by: seat, fx, view: E.view(S, M) };
    this.hub.send(userId, 'game.step', step);
    if (over && this.onOver) queueMicrotask(() => this.onOver(userId, g.id));
    return step;
  }

  runBot(userId, g, E, S, M) {
    const steps = [];
    if (JSON.parse(g.drivers).claude !== 'bot') return steps;
    for (let n = 0; n < 200 && E.waitsFor(S) === 'claude'; n++) {
      const r = E.botStep(S, M);
      if (!r) break;
      steps.push(this.commit(userId, g, E, S, M, 'claude', 'bot', { t: 'bot' }, r.fx));
    }
    return steps;
  }

  // After a step: when the opponent seat waits and an agent drives it, ask the agent.
  // The agent thinks outside the lock, so a page load does not wait for it.
  afterStep(userId, gameId) {
    if (this.thinking.has(gameId)) return;
    this.thinking.add(gameId);
    (async () => {
      for (let n = 0; n < 80; n++) {
        const ask = await this.lock(userId, async () => {
          const g = this.db.prepare('SELECT * FROM games WHERE id = ?').get(gameId);
          if (!g || g.status !== 'active') return null;
          const E = await this.rulesets.engine(g.ruleset);
          const S = JSON.parse(g.state), M = this.profile(userId);
          if (E.waitsFor(S) !== 'claude') return null;
          const driver = JSON.parse(g.drivers).claude;
          if (driver === 'bot' || !this.agents.has(driver, 'player')) { this.runBot(userId, { ...g, drivers: '{"claude":"bot"}' }, E, S, M); return null; }
          return { driver, seq: g.seq, ruleset: g.ruleset, E, S, M };
        });
        if (!ask) return;
        this.hub.send(userId, 'game.wait', { game: gameId, agent: ask.driver });
        const intent = await this.agentMove(ask.driver, ask.ruleset, ask.E, ask.S, ask.M);
        await this.lock(userId, async () => {
          const g = this.db.prepare('SELECT * FROM games WHERE id = ?').get(gameId);
          if (!g || g.status !== 'active' || g.seq !== ask.seq) return; // the game changed while the agent was busy
          const E = ask.E, S = JSON.parse(g.state), M = this.profile(userId);
          const r = intent && E.apply(S, M, 'claude', intent);
          if (r && r.ok) { this.commit(userId, g, E, S, M, 'claude', ask.driver, intent, r.fx); return; }
          // The agent gave no legal move in time. The built-in opponent makes this move.
          const S2 = JSON.parse(g.state), M2 = this.profile(userId);
          const b = E.botStep(S2, M2);
          if (b) this.commit(userId, g, E, S2, M2, 'claude', 'bot', { t: 'bot', fallbackFor: ask.driver }, b.fx);
          this.hub.send(userId, 'notice', { text: `The agent "${ask.driver}" gave no legal move. The built-in opponent made the move.` });
        });
      }
    })().catch(err => console.error('[game] opponent move failed:', err)).finally(() => this.thinking.delete(gameId));
  }

  async agentMove(driver, rs, E, S, M) {
    const moves = E.legal(S, M, 'claude');
    if (!moves.length) return null;
    if (moves.length === 1) return moves[0];
    const v = E.agentView(S, M, 'claude');
    const names = Object.fromEntries(v.hand.map(c => [c.id, c.name]));
    const list = moves.map((m, i) => ({ move: i, ...m, ...(m.id !== undefined ? { card: names[m.id] } : {}) }));
    const rules = this.rulesets.rules(rs);
    const prompt = `You are a player in the card game "Amendment". You play the seat "${v.seat}" against a human.\n\n`
      + `RULES IN FORCE (ruleset ${rs}):\n${rules.rules.map(r => `${r.id} ${strip(r.html)}`).join('\n')}\n\n`
      + `POSITION (JSON). You see only your own hand:\n${JSON.stringify(v)}\n\n`
      + `LEGAL MOVES (JSON). Select exactly one:\n${JSON.stringify(list)}\n\n`
      + 'Reply with one JSON object and no other text: {"move": <number>, "why": "<one short sentence>"}';
    const r = await this.agents.askJson(driver, prompt);
    if (!r.ok || !Number.isInteger(r.json.move) || !moves[r.json.move]) return null;
    return moves[r.json.move];
  }

  log(userId) {
    const g = this.row(userId);
    return g ? (JSON.parse(g.state).log || []) : [];
  }
}
