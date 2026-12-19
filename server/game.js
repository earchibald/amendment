// The game service. The server holds the full state of each game. The browser receives views only.
import crypto from 'node:crypto';
import { getSetting, setSetting } from './db.js';
import { HUMAN, BOT, normalize, seatProfile, absorb, gamesWon } from './players.js';

export const DEFAULT_ROLES = { opponent: 'bot', rulesmaker: 'claude', adjudicator: 'none', autoImplement: true };
export const roles = db => ({ ...DEFAULT_ROLES, ...(getSetting(db, 'roles') || {}) });

const strip = html => String(html).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const other = seat => (seat === 'you' ? 'claude' : 'you');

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

  /* ---------- Players, seat types and seats ---------- */
  // The stored profile of an account: the tracking of each player and each pair (see players.js).
  profile(userId) { return normalize(JSON.parse(this.db.prepare('SELECT profile FROM users WHERE id = ?').get(userId).profile)); }
  saveProfile(userId, p) { this.db.prepare('UPDATE users SET profile = ? WHERE id = ?').run(JSON.stringify(p), userId); }
  // The profile for the engine, for the two players of a game.
  seatProfile(userId, drivers) { return seatProfile(this.profile(userId), drivers); }
  saveSeats(userId, drivers, M) { this.saveProfile(userId, absorb(this.profile(userId), drivers, M)); }

  // The player types that can take a seat: the human and each agent with the role "player".
  seatTypes() {
    const stored = getSetting(this.db, 'seat_types') || {};
    const ids = [HUMAN, ...this.agents.list().filter(a => a.id !== BOT && a.roles.includes('player')).map(a => a.id)];
    const on = Object.fromEntries(ids.map(id => [id, stored[id] !== false]));
    if (!Object.values(on).some(Boolean)) on[HUMAN] = true; // at least one type is on
    return on;
  }
  setSeatTypes(next) {
    const cur = this.seatTypes();
    for (const k of Object.keys(cur)) if (typeof next[k] === 'boolean') cur[k] = next[k];
    if (!Object.values(cur).some(Boolean)) return { error: 'At least one player type must be on.' };
    setSetting(this.db, 'seat_types', cur);
    return { ok: true, seatTypes: cur };
  }

  username(userId) { const r = this.db.prepare('SELECT username FROM users WHERE id = ?').get(userId); return r ? r.username : 'You'; }
  // The name of a player: the user name for the human, the short name of the agent for an agent.
  nameOf(userId, id) {
    if (id === HUMAN) return this.username(userId);
    const a = this.agents.list().find(x => x.id === id);
    return a ? a.name : id;
  }
  names(userId, drivers) { return { you: this.nameOf(userId, drivers.you), claude: this.nameOf(userId, drivers.claude) }; }

  // The seats that the user selected. The seat "you" takes the human or an agent. The seat "claude" takes
  // an agent or the built-in opponent, because the engine speaks to the seat "you" as the human.
  checkSeats(want) {
    const on = this.seatTypes();
    const you = want && want.you, claude = want && want.claude;
    if (!on[you]) return { error: you === HUMAN ? 'The human player type is off in Settings.' : 'Select a player type that is on for seat 1.' };
    if (claude !== BOT && !(on[claude] && claude !== HUMAN)) return { error: claude === HUMAN ? 'Only one player can be human. The human plays seat 1.' : 'Select an agent that is on, or the built-in opponent, for seat 2.' };
    if (you === claude) return { error: 'The two seats need two different players, because each player type has its own record and gems.' };
    return { ok: true, seats: { you, claude } };
  }
  seats(userId) {
    const want = getSetting(this.db, `seats:${userId}`) || { you: HUMAN, claude: roles(this.db).opponent };
    if (this.checkSeats(want).ok) return { ...want, fallback: false };
    // A selection that is no longer allowed: the human (or the first type that is on) against the built-in opponent.
    const on = this.seatTypes();
    return { you: on[HUMAN] ? HUMAN : Object.keys(on).find(k => on[k]), claude: BOT, fallback: true };
  }
  setSeats(userId, want) {
    const r = this.checkSeats(want);
    if (!r.ok) return r;
    setSetting(this.db, `seats:${userId}`, r.seats);
    return { ok: true, seats: r.seats };
  }
  // Everything that the seat selector shows.
  seatInfo(userId) {
    const on = this.seatTypes();
    const list = this.agents.list();
    const options = [
      { id: HUMAN, name: this.username(userId), label: `Human (${this.username(userId)})`, kind: 'human', on: on[HUMAN], seats: ['you'] },
      ...list.filter(a => a.id !== BOT && a.roles.includes('player')).map(a => ({ id: a.id, name: a.name, label: a.label, kind: 'agent', on: !!on[a.id], seats: ['you', 'claude'] })),
      { id: BOT, name: this.nameOf(userId, BOT), label: 'Built-in opponent', kind: 'bot', on: true, seats: ['claude'] },
    ];
    return { selected: this.seats(userId), options };
  }

  /* ---------- Games ---------- */
  row(userId) { return this.db.prepare('SELECT * FROM games WHERE user_id = ? AND status <> ? ORDER BY id DESC LIMIT 1').get(userId, 'abandoned'); }

  async snapshot(userId) {
    const out = await this.lock(userId, async () => {
      let g = this.row(userId);
      if (!g) { await this.start(userId); g = this.row(userId); }
      const E = await this.rulesets.engine(g.ruleset);
      const S = JSON.parse(g.state), M = this.seatProfile(userId, JSON.parse(g.drivers));
      if (g.status === 'active') this.runBot(userId, g, E, S, M); // after a restart, the built-in opponent can owe a move
      return { seq: g.seq, game: this.info(g), view: this.view(E, S, M, g) };
    });
    this.afterStep(userId, out.game.id);
    return out;
  }

  // The view for the browser, with the names of the two players. The engine does not know the names.
  view(E, S, M, g) {
    const v = E.view(S, M), drivers = JSON.parse(g.drivers);
    v.seats = { drivers, names: this.names(g.user_id, drivers), watching: drivers.you !== HUMAN };
    return v;
  }

  info(g) {
    const drivers = JSON.parse(g.drivers);
    return { id: g.id, number: g.number, ruleset: g.ruleset, status: g.status, winner: g.winner, drivers, names: this.names(g.user_id, drivers), watching: drivers.you !== HUMAN };
  }

  newGame(userId) {
    return this.lock(userId, async () => {
      const steps = await this.start(userId);
      this.afterStep(userId, this.row(userId).id);
      return { steps, game: this.info(this.row(userId)) };
    });
  }

  // Starts a game on the active ruleset with the selected seats. A game in progress is abandoned.
  async start(userId) {
    this.db.prepare("UPDATE games SET status = 'abandoned', ended_at = ? WHERE user_id = ? AND status = 'active'").run(Date.now(), userId);
    const rs = this.rulesets.active().ruleset;
    const E = await this.rulesets.engine(rs);
    const seats = this.seats(userId);
    if (seats.fallback) this.hub.send(userId, 'notice', { text: 'Your seat selection uses a player type that is off. This game uses the default seats.' });
    const drivers = { you: seats.you, claude: seats.claude };
    const M = this.seatProfile(userId, drivers);
    const seed = crypto.randomInt(1, 2 ** 31 - 1);
    const { state, fx } = E.create(M, seed);
    const number = gamesWon(this.profile(userId)) + 1;
    const id = Number(this.db.prepare('INSERT INTO games (user_id, number, ruleset, seed, status, seq, drivers, state, created_at) VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?)')
      .run(userId, number, rs, seed, 'active', JSON.stringify(drivers), '{}', Date.now()).lastInsertRowid);
    state.id = id;
    this.db.prepare('UPDATE games SET state = ? WHERE id = ?').run(JSON.stringify(state), id);
    this.saveSeats(userId, drivers, M);
    const step = { game: id, seq: 1, by: 'you', fx, view: this.view(E, state, M, { user_id: userId, drivers: JSON.stringify(drivers) }) };
    this.hub.send(userId, 'game.step', step);
    return [step, ...this.runBot(userId, this.db.prepare('SELECT * FROM games WHERE id = ?').get(id), E, state, M)];
  }

  intent(userId, intent) {
    return this.lock(userId, async () => {
      const g = this.row(userId);
      if (!g || g.status !== 'active') return { error: 'No game is in progress.', code: 409 };
      if (JSON.parse(g.drivers).you !== HUMAN) return { error: 'An agent plays seat 1 in this game. You watch it.', code: 409, seq: g.seq };
      const E = await this.rulesets.engine(g.ruleset);
      const S = JSON.parse(g.state), M = this.seatProfile(userId, JSON.parse(g.drivers));
      if (E.waitsFor(S) !== 'you') return { error: 'It is not your turn.', code: 409, seq: g.seq };
      const r = E.apply(S, M, 'you', intent);
      if (!r.ok) return { error: r.error, code: 409, seq: g.seq };
      const steps = [this.commit(userId, g, E, S, M, 'you', HUMAN, intent, r.fx)];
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
    this.saveSeats(userId, JSON.parse(g.drivers), M);
    const step = { game: g.id, seq: g.seq, by: seat, fx, view: this.view(E, S, M, g) };
    this.hub.send(userId, 'game.step', step);
    if (over && this.onOver) queueMicrotask(() => this.onOver(userId, g.id));
    return step;
  }

  // The built-in opponent plays the seat "claude". "stand" is true when it makes a move for an agent.
  runBot(userId, g, E, S, M, stand = false) {
    const steps = [];
    if (!stand && JSON.parse(g.drivers).claude !== BOT) return steps;
    for (let n = 0; n < 200 && E.waitsFor(S) === 'claude'; n++) {
      const r = E.botStep(S, M);
      if (!r) break;
      steps.push(this.commit(userId, g, E, S, M, 'claude', BOT, { t: 'bot' }, r.fx));
      if (stand) break;
    }
    return steps;
  }

  // After a step: when the seat that must act is an agent, ask the agent. Each seat can be an agent.
  // The agent thinks outside the lock, so a page load does not wait for it.
  afterStep(userId, gameId) {
    if (this.thinking.has(gameId)) return;
    this.thinking.add(gameId);
    (async () => {
      // An agent against an agent can take many moves. A game that reaches the discard limit ends as a draw before this.
      for (let n = 0; n < 2000; n++) {
        const ask = await this.lock(userId, async () => {
          const g = this.db.prepare('SELECT * FROM games WHERE id = ?').get(gameId);
          if (!g || g.status !== 'active') return null;
          const E = await this.rulesets.engine(g.ruleset);
          const drivers = JSON.parse(g.drivers);
          const S = JSON.parse(g.state), M = this.seatProfile(userId, drivers);
          const seat = E.waitsFor(S);
          if (!seat) return null;
          const driver = drivers[seat];
          if (driver === HUMAN) return null;
          if (driver === BOT || !this.agents.has(driver, 'player')) {
            if (seat === 'claude') { this.runBot(userId, g, E, S, M, true); return { again: true }; }
            this.fallback(userId, g, E, S, M, seat, driver);
            return { again: true };
          }
          return { seat, driver, seq: g.seq, ruleset: g.ruleset, drivers, E, S, M };
        });
        if (!ask) return;
        if (ask.again) continue;
        this.hub.send(userId, 'game.wait', { game: gameId, seat: ask.seat, agent: ask.driver, name: this.nameOf(userId, ask.driver) });
        const intent = await this.agentMove(userId, ask);
        await this.lock(userId, async () => {
          const g = this.db.prepare('SELECT * FROM games WHERE id = ?').get(gameId);
          if (!g || g.status !== 'active' || g.seq !== ask.seq) return; // the game changed while the agent was busy
          const E = ask.E, S = JSON.parse(g.state), M = this.seatProfile(userId, ask.drivers);
          const r = intent && E.apply(S, M, ask.seat, intent);
          if (r && r.ok) { this.commit(userId, g, E, S, M, ask.seat, ask.driver, intent, r.fx); return; }
          // The agent gave no legal move in time. A stand-in makes this move.
          const S2 = JSON.parse(g.state), M2 = this.seatProfile(userId, ask.drivers);
          this.fallback(userId, g, E, S2, M2, ask.seat, ask.driver);
          this.hub.send(userId, 'notice', { text: `${this.nameOf(userId, ask.driver)} gave no legal move. A stand-in made the move.` });
        });
      }
    })().catch(err => console.error('[game] agent move failed:', err)).finally(() => this.thinking.delete(gameId));
  }

  // A move for an agent that gave no legal answer. In the seat "claude", the built-in opponent moves.
  // In the seat "you", the first legal move is made: a discard if one exists, else a pick-up or a draw.
  fallback(userId, g, E, S, M, seat, driver) {
    if (seat === 'claude') {
      const b = E.botStep(S, M);
      if (b) this.commit(userId, g, E, S, M, 'claude', BOT, { t: 'bot', fallbackFor: driver }, b.fx);
      return;
    }
    const L = E.legal(S, M, seat);
    const pick = L.find(i => i.t === 'discard' || i.t === 'give') || L.find(i => i.t === 'pickup') || L.find(i => i.t === 'draw') || L[0];
    const r = pick && E.apply(S, M, seat, pick);
    if (r && r.ok) this.commit(userId, g, E, S, M, seat, 'stand-in', { ...pick, fallbackFor: driver }, r.fx);
  }

  async agentMove(userId, { seat, driver, ruleset: rs, drivers, E, S, M }) {
    const moves = E.legal(S, M, seat);
    if (!moves.length) return null;
    if (moves.length === 1) return moves[0];
    const v = E.agentView(S, M, seat);
    const names = Object.fromEntries(v.hand.map(c => [c.id, c.name]));
    const list = moves.map((m, i) => ({ move: i, ...m, ...(m.id !== undefined ? { card: names[m.id] } : {}) }));
    const rules = this.rulesets.rules(rs);
    const foe = drivers[other(seat)];
    const prompt = `You are a player in the card game "Amendment". You are ${this.nameOf(userId, driver)}. You play the seat "${v.seat}" against ${foe === HUMAN ? 'a human' : foe === BOT ? 'the built-in opponent' : `another agent (${this.nameOf(userId, foe)})`}.\n`
      + 'The rule texts speak to the seat "you" as "you" and call the seat "claude" "Claude".\n\n'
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
