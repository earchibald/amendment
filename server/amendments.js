// The amendment procedure (§3 and §4). It is part of the server core, because it is the same for all rulesets.
// States: draft -> review -> accepted            (the user won; the rulesmaker agent holds the objection)
//         draft -> review -> objected -> accepted
//         awaiting -> proposed -> accepted       (Claude won; the user holds the objection)
//         awaiting -> proposed -> awaiting -> accepted
//         accepted -> implementing -> done | failed.   waived: no amendment.
import { roles } from './game.js';
import { audit } from './db.js';

const strip = html => String(html).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const clean = (s, n = 1500) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);

export class Amendments {
  constructor({ db, rulesets, agents, hub, chat, games }) {
    Object.assign(this, { db, rulesets, agents, hub, chat, games });
    games.onOver = (userId, gameId) => this.open(userId, gameId).catch(e => console.error('[amendment]', e));
  }

  get(id) { const r = this.db.prepare('SELECT * FROM amendments WHERE id = ?').get(id); return r ? this.shape(r) : null; }
  forGame(gameId) { const r = this.db.prepare('SELECT * FROM amendments WHERE game_id = ?').get(gameId); return r ? this.shape(r) : null; }
  list(userId) { return this.db.prepare('SELECT * FROM amendments WHERE user_id = ? ORDER BY id DESC LIMIT 100').all(userId).map(r => this.shape(r)); }
  shape(r) { const g = this.db.prepare('SELECT number, ruleset FROM games WHERE id = ?').get(r.game_id); return { id: r.id, game: r.game_id, number: g ? g.number : null, ruleset: g ? g.ruleset : null, winner: r.winner, state: r.state, ...JSON.parse(r.data), createdAt: r.created_at, updatedAt: r.updated_at }; }
  save(a, userId) {
    const { id, game, number, ruleset, winner, state, createdAt, updatedAt, ...data } = a;
    this.db.prepare('UPDATE amendments SET state = ?, data = ?, updated_at = ? WHERE id = ?').run(state, JSON.stringify(data), Date.now(), id);
    this.hub.send(userId, 'amendment', this.get(id));
  }

  context(rs, line) {
    const rules = this.rulesets.rules(rs);
    return `RULES IN FORCE (ruleset ${rs}):\n${rules.rules.map(r => `${r.id} ${strip(r.html)}`).join('\n')}\n\nTABLE DEFAULTS:\n${rules.defaults.map(r => `${r.id} ${strip(r.html)}`).join('\n')}\n\nRESULT OF THE GAME:\n${line}\n`;
  }

  async open(userId, gameId) {
    const g = this.db.prepare('SELECT * FROM games WHERE id = ?').get(gameId);
    if (!g || g.status !== 'over' || g.winner === 'draw' || this.forGame(gameId)) return;
    if (JSON.parse(g.drivers).you !== 'human') return; // a game that the user only watched gives no amendment
    const S = JSON.parse(g.state);
    const E = await this.rulesets.engine(g.ruleset);
    const line = E.resultLine ? E.resultLine(S, this.games.seatProfile(userId, JSON.parse(g.drivers))) : '';
    const now = Date.now();
    const id = Number(this.db.prepare('INSERT INTO amendments (user_id, game_id, winner, state, data, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(userId, gameId, g.winner, g.winner === 'you' ? 'draft' : 'awaiting', JSON.stringify({ line, proposals: [], objection: null, notes: [] }), now, now).lastInsertRowid);
    this.hub.send(userId, 'amendment', this.get(id));
    if (g.winner === 'claude') this.agentProposal(userId, id);
  }

  // Claude won: the rulesmaker agent writes the proposal.
  async agentProposal(userId, id) {
    const a = this.get(id);
    if (!a || a.state !== 'awaiting' || a.busy) return;
    const who = roles(this.db).rulesmaker;
    if (!this.agents.has(who, 'rulesmaker')) { a.notes.push('No rulesmaker agent is set. Select one in Settings, or waive this amendment.'); return this.save(a, userId); }
    a.busy = `The rulesmaker (${who}) writes its proposal.`; this.save(a, userId);
    const first = a.proposals[0];
    const prompt = `You are the rulesmaker for the winner of a card game named "Amendment". The seat "Claude" won the game against a human player.\n`
      + `Under §3, the winner makes exactly one change: a new rule, OR a technical or design input for the game, OR a change to or the removal of an existing rule.\n\n`
      + this.context(a.ruleset, a.line)
      + (first ? `\nYour first proposal was: "${first.text}"\nThe human used their one objection (§4) and rejected it${a.objection && a.objection.reason ? ` with this reason: "${a.objection.reason}"` : ''}. Write a DIFFERENT proposal. This second proposal stands.\n` : '')
      + `\nWrite one proposal that makes the game more interesting and that a programmer can implement without more questions. Keep the game fair for the two players. Use short sentences.\n`
      + 'Reply with one JSON object and no other text: {"proposal": "<the full text of the change>", "kind": "rule" | "technical" | "change" | "removal", "reason": "<one or two sentences>"}';
    const r = await this.agents.askJson(who, prompt, { timeoutSec: 240 });
    const b = this.get(id);
    delete b.busy;
    if (!r.ok || !clean(r.json.proposal)) { b.notes.push(`The rulesmaker (${who}) gave no proposal: ${r.error || 'the answer was empty'}`); return this.save(b, userId); }
    b.proposals.push({ by: 'claude', agent: who, text: clean(r.json.proposal), kind: clean(r.json.kind, 20), reason: clean(r.json.reason, 600), at: Date.now() });
    b.state = b.proposals.length >= 2 ? 'accepted' : 'proposed';
    this.save(b, userId);
    if (b.state === 'accepted') this.accepted(userId, id);
  }

  // The user won and proposes. The first proposal goes to the rulesmaker, who holds one objection.
  async propose(userId, id, text) {
    const a = this.get(id);
    text = clean(text, 4000);
    if (!a || a.winner !== 'you' || !['draft', 'objected'].includes(a.state) || a.busy) return { error: 'This amendment does not accept a proposal now.' };
    if (text.length < 8) return { error: 'Write your amendment first.' };
    a.proposals.push({ by: 'you', text, at: Date.now() });
    if (a.state === 'objected') { a.state = 'accepted'; this.save(a, userId); this.accepted(userId, id); return { ok: true }; }
    const who = roles(this.db).rulesmaker;
    if (!this.agents.has(who, 'rulesmaker')) { a.state = 'accepted'; a.notes.push('No rulesmaker agent is set, so no objection was possible.'); this.save(a, userId); this.accepted(userId, id); return { ok: true }; }
    a.state = 'review'; a.busy = `The loser (${who}) decides on its one objection.`; this.save(a, userId);
    (async () => {
      const prompt = `You are the rulesmaker for the loser of a card game named "Amendment". The human player won against the seat "Claude".\n`
        + `Under §3 the winner proposes one change. Under §4 the loser has ONE objection. An objection rejects this proposal, and the second proposal of the winner then stands with no review.\n`
        + `Object only for a strong reason: the change makes the game unfair to one seat, it cannot be implemented, or it is not clear and a wrong reading is likely. If you only have a question about a detail, do not object: put the question in "note".\n\n`
        + this.context(a.ruleset, a.line) + `\nPROPOSAL OF THE WINNER:\n"${text}"\n\n`
        + 'Reply with one JSON object and no other text: {"object": true | false, "reason": "<one or two sentences>", "note": "<optional: how you read an unclear detail>"}';
      const r = await this.agents.askJson(who, prompt, { timeoutSec: 240 });
      const b = this.get(id);
      delete b.busy;
      if (r.ok && r.json.object === true) { b.state = 'objected'; b.objection = { by: 'claude', agent: who, reason: clean(r.json.reason, 600), at: Date.now() }; }
      else {
        b.state = 'accepted';
        if (!r.ok) b.notes.push(`The rulesmaker (${who}) gave no decision (${r.error}), so the proposal stands.`);
        else b.review = { agent: who, reason: clean(r.json.reason, 600), note: clean(r.json.note, 600) };
      }
      this.save(b, userId);
      if (b.state === 'accepted') this.accepted(userId, id);
    })().catch(e => console.error('[amendment] review failed', e));
    return { ok: true };
  }

  // Claude won and proposed. The user accepts, or uses the one objection.
  decide(userId, id, accept, reason) {
    const a = this.get(id);
    if (!a || a.winner !== 'claude' || a.state !== 'proposed') return { error: 'This amendment does not wait for your decision.' };
    if (accept) { a.state = 'accepted'; this.save(a, userId); this.accepted(userId, id); return { ok: true }; }
    a.objection = { by: 'you', reason: clean(reason, 600), at: Date.now() };
    a.state = 'awaiting'; this.save(a, userId);
    this.agentProposal(userId, id);
    return { ok: true };
  }

  retry(userId, id) {
    const a = this.get(id);
    if (!a) return { error: 'Not found.' };
    if (a.state === 'awaiting') { this.agentProposal(userId, id); return { ok: true }; }
    if (a.state === 'failed' || a.state === 'accepted') { this.implement(userId, id); return { ok: true }; }
    return { error: 'There is nothing to try again.' };
  }
  waive(userId, id) {
    const a = this.get(id);
    if (!a || ['done', 'implementing'].includes(a.state)) return { error: 'This amendment cannot be waived now.' };
    a.state = 'waived'; delete a.busy; this.save(a, userId);
    audit(this.db, userId, 'amendment.waive', `amendment ${id}`);
    return { ok: true };
  }

  // An administrator made the change by another way, for example in a Claude Code session.
  resolve(userId, id, note) {
    const a = this.get(id);
    if (!a || !['failed', 'accepted'].includes(a.state) || a.busy) return { error: 'This amendment cannot be marked as done now.' };
    a.state = 'done'; a.result = { ruleset: this.rulesets.active().ruleset, summary: clean(note, 600) || 'Marked as done by an administrator. The change was made outside the implementation job.' };
    this.save(a, userId);
    audit(this.db, userId, 'amendment.resolve', `amendment ${id}`);
    return { ok: true };
  }

  final(a) { return a.proposals[a.proposals.length - 1]; }

  async accepted(userId, id) {
    const a = this.get(id);
    audit(this.db, userId, 'amendment.accept', `amendment ${id}: ${this.final(a).text}`);
    const r = roles(this.db);
    // The adjudicator reads the accepted text and lists what is not clear. It cannot reject the amendment.
    if (this.agents.has(r.adjudicator, 'adjudicator')) {
      a.busy = `The adjudicator (${r.adjudicator}) reads the amendment.`; this.save(a, userId);
      const prompt = `You are the adjudicator of a card game named "Amendment". An amendment was accepted. You cannot reject it.\n`
        + `Give a ruling on each point that the text leaves open, so that a programmer can implement it. Prefer the reading that is the smallest change to the rules in force.\n\n`
        + this.context(a.ruleset, a.line) + `\nACCEPTED AMENDMENT (proposed by ${a.winner === 'you' ? 'the human player' : 'the seat Claude'}):\n"${this.final(a).text}"\n\n`
        + 'Reply with one JSON object and no other text: {"rulings": ["<short ruling>", ...]}. Give at most 6 rulings. Give an empty list when the text is clear.';
      const j = await this.agents.askJson(r.adjudicator, prompt, { timeoutSec: 240 });
      const b = this.get(id);
      delete b.busy;
      if (j.ok && Array.isArray(j.json.rulings)) b.rulings = { agent: r.adjudicator, list: j.json.rulings.slice(0, 6).map(x => clean(x, 400)) };
      else b.notes.push(`The adjudicator (${r.adjudicator}) gave no ruling.`);
      this.save(b, userId);
    }
    if (r.autoImplement) this.implement(userId, id);
  }

  // Claude Code implements the accepted amendment. Then the simulation gate decides if the new ruleset becomes active.
  async implement(userId, id) {
    const a = this.get(id);
    if (!a || !['accepted', 'failed'].includes(a.state)) return;
    const user = this.db.prepare('SELECT roles FROM users WHERE id = ?').get(userId);
    if (!user.roles.split(',').includes('admin')) { a.notes.push('Only an administrator can start the implementation.'); return this.save(a, userId); }
    const before = this.rulesets.active().ruleset;
    const known = new Set(this.rulesets.list().map(r => r.ruleset));
    a.state = 'implementing'; a.busy = 'Claude Code implements the amendment. See the Chat tab.'; this.save(a, userId);
    const f = this.final(a);
    const text = `IMPLEMENT AMENDMENT ${a.id} (game ${a.number}, ruleset ${before} is active).\n\n`
      + `The winner of game ${a.number} was ${a.winner === 'you' ? 'the user' : 'Claude'}. This amendment was accepted under §3 and §4:\n"""\n${f.text}\n"""\n`
      + (a.objection ? `The first proposal was rejected by an objection${a.objection.reason ? ` ("${a.objection.reason}")` : ''}: """${a.proposals[0].text}"""\n` : '')
      + (a.review && a.review.note ? `Note of the loser: ${a.review.note}\n` : '')
      + (a.rulings && a.rulings.list.length ? `Rulings of the adjudicator:\n${a.rulings.list.map(x => '- ' + x).join('\n')}\n` : '')
      + `\nResult line of the game: ${a.line}\n\n`
      + 'Follow the section "How to implement an amendment" in CLAUDE.md exactly. Do all its steps, then give a short summary: what changed, the new ruleset number (if one exists), the simulation result, and each point where you had to interpret the text.';
    const result = await this.chat.run(userId, { kind: 'implement', text, write: true, amendmentId: id, show: `Implement amendment ${a.id} of game ${a.number}: "${f.text}"` });
    const b = this.get(id);
    delete b.busy;
    b.job = { state: result.state, cost: result.cost };
    if (result.state !== 'done') { b.state = 'failed'; b.notes.push(`The implementation did not finish: ${result.error || result.state}.`); return this.save(b, userId); }
    const fresh = this.rulesets.list().filter(r => !known.has(r.ruleset)).map(r => r.ruleset).sort((x, y) => y - x)[0];
    if (!fresh) {
      // A technical or design input changes no rule, so no new ruleset exists.
      b.state = 'done'; b.result = { ruleset: before, summary: 'No new ruleset. The change is a technical or design input, or it changed the active ruleset in place.' };
      this.save(b, userId); this.hub.send(userId, 'ruleset', { active: before, reload: true });
      return;
    }
    const act = await this.rulesets.activate(fresh, userId, '');
    if (!act.ok) { b.state = 'failed'; b.notes.push(`Ruleset ${fresh} exists, but it is not active: ${act.error} ${act.gate && act.gate.error ? act.gate.error : JSON.stringify((act.gate || {}).report || {})}`); return this.save(b, userId); }
    b.state = 'done'; b.result = { ruleset: fresh, gate: act.gate.report };
    this.save(b, userId);
    this.hub.all('ruleset', { active: fresh, reload: false });
  }
}
