import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dirs = fs.readdirSync(path.join(root, 'rulesets')).filter(d => /^\d+$/.test(d));
const meta = () => ({ gems: { you: { green: 20, blue: 2 }, claude: { green: 20, blue: 2 } }, record: { you: 0, claude: 0 }, streak: { who: 'you', n: 1 }, loser: 'you' });

// Plays one game. The seat "you" takes the first legal move of a fixed rotation, so the game depends only on the seed.
function play(E, seed, M = meta()) {
  const S = E.create(M, seed).state;
  const trace = [];
  for (let n = 0; n < 4000 && !S.over; n++) {
    if (E.waitsFor(S) === 'claude') { assert.ok(E.botStep(S, M), 'the built-in opponent must move'); trace.push('bot'); }
    else {
      const L = E.legal(S, M, 'you');
      assert.ok(L.length, 'the human seat must have a legal move');
      const i = L[(n * 7) % L.length];
      assert.equal(E.apply(S, M, 'you', i).ok, true, `apply refused a legal move: ${JSON.stringify(i)}`);
      trace.push(JSON.stringify(i));
    }
    assert.equal(E.audit(S), null);
  }
  return { S, M, trace };
}

for (const d of dirs) {
  const E = await import(pathToFileURL(path.join(root, 'rulesets', d, 'engine.js')).href);
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'rulesets', d, 'manifest.json'), 'utf8'));
  const rules = JSON.parse(fs.readFileSync(path.join(root, 'rulesets', d, 'rules.json'), 'utf8'));

  test(`ruleset ${d}: the manifest, the engine and the rule texts agree`, () => {
    assert.equal(manifest.ruleset, +d);
    assert.equal(E.RULESET, +d);
    assert.equal(rules.ruleset, +d);
    assert.equal(manifest.version, E.VERSION);
    assert.equal(rules.version, E.VERSION);
    assert.ok(rules.rules.length >= 29);
  });

  test(`ruleset ${d}: the same seed and the same moves give the same game`, () => {
    const a = play(E, 4242), b = play(E, 4242), c = play(E, 4243);
    assert.ok(a.S.over, 'the game must end');
    assert.deepEqual(a.trace, b.trace);
    assert.deepEqual(a.S.hands, b.S.hands);
    assert.equal(a.S.status, b.S.status);
    assert.notDeepEqual(a.S.hands, c.S.hands);
  });

  test(`ruleset ${d}: the view hides the hand of the opponent and the deck`, () => {
    const M = meta();
    const { state } = E.create(M, 99);
    const v = E.view(state, M);
    assert.equal(v.hands.claude.length, state.hands.claude.length);
    assert.ok(v.hands.claude.every(c => c === -1));
    assert.ok(v.aside.every(c => c === -1));
    for (const k of ['youKnown', 'memSeed', 'rng', 'seen', 'seed']) assert.equal(v[k], undefined, `the view must not hold ${k}`);
    assert.deepEqual(v.hands.you, state.hands.you);
    const a = E.agentView(state, M, 'claude');
    assert.equal(a.hand.length, state.hands.claude.length);
    assert.equal(JSON.stringify(a).includes(JSON.stringify(state.hands.you)), false);
  });

  test(`ruleset ${d}: an illegal intent changes nothing`, () => {
    const M = meta();
    const { state } = E.create(M, 7);
    const before = JSON.stringify(state);
    const other = E.waitsFor(state) === 'you' ? 'claude' : 'you';
    for (const i of [{ t: 'discard', id: state.hands[other][0] }, { t: 'pickup' }, { t: 'flush', suit: 9, rank: 1 }, { t: 'market', rank: 1.5 }, { t: 'nonsense' }, null, { t: 'discard', id: 'x' }]) {
      assert.equal(E.apply(state, M, other, i).ok, false);
    }
    assert.equal(E.apply(state, M, 'nobody', { t: 'draw' }).ok, false);
    assert.equal(JSON.stringify(state), before);
  });

  test(`ruleset ${d}: the end of a game updates the profile`, () => {
    const { S, M } = play(E, 31337);
    if (S.over === 'draw') return;
    assert.equal(M.record.you + M.record.claude, 1);
    assert.equal(M.loser, S.over === 'you' ? 'claude' : 'you');
    assert.ok(E.resultLine(S, M).includes(`ruleset ${d}`));
  });
}
