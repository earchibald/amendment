import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import http from 'node:http';
import path from 'node:path';
import { createApp } from '../server/index.js';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'amendment-test-'));
// A stand-in agent: it reads the prompt and prints the JSON that the test sets.
const fake = path.join(dir, 'fake-agent.js');
fs.writeFileSync(fake, `let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const fs=require('fs');const f=process.env.FAKE_REPLY_FILE;console.log(fs.existsSync(f)?fs.readFileSync(f,'utf8'):'{"move":0}')})`);
const replyFile = path.join(dir, 'reply.json');
process.env.FAKE_REPLY_FILE = replyFile;
const app = await createApp({ dataDir: path.join(dir, 'data'), port: 0, agents: { fake: { label: 'Fake', cmd: process.execPath, args: [fake], prompt: 'stdin', output: 'text', roles: ['player', 'rulesmaker', 'adjudicator'] } } });
await new Promise(r => app.server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${app.server.address().port}`;
test.after(() => { app.server.close(); app.server.closeAllConnections(); app.db.close(); fs.rmSync(dir, { recursive: true, force: true }); });

let cookie = '', csrf = '';
async function req(method, p, body, opts = {}) {
  const headers = { ...(cookie && !opts.noCookie ? { Cookie: cookie } : {}), ...(method !== 'GET' ? { 'Content-Type': 'application/json', 'X-CSRF-Token': opts.csrf ?? csrf } : {}), ...(opts.headers || {}) };
  const res = await fetch(base + p, { method, headers, body: method === 'GET' ? undefined : JSON.stringify(body || {}) });
  const set = res.headers.get('set-cookie');
  if (set && !opts.keep) cookie = set.split(';')[0];
  let data = {};
  try { data = await res.json(); } catch { /* not JSON */ }
  return { status: res.status, headers: res.headers, ...data };
}
const PW = 'Correct-horse-42!';

test('the API refuses a request with no session, and an unknown host name', async () => {
  assert.equal((await req('GET', '/api/v1/game')).status, 401);
  assert.equal((await req('GET', '/rulesets/33/view.js')).status, 401);
  // fetch() does not let a test set the Host header, so this request uses node:http.
  const status = await new Promise(done => http.get(base + '/api/v1/meta', { headers: { Host: 'evil.example' } }, res => { res.resume(); done(res.statusCode); }));
  assert.equal(status, 421);
  assert.equal((await req('GET', '/rulesets/33/engine.js')).status, 401);
});

test('the first sign-in forces a new password', async () => {
  assert.equal((await req('POST', '/api/v1/login', { username: 'earchibald', password: 'nope' })).status, 401);
  const r = await req('POST', '/api/v1/login', { username: 'earchibald', password: 'earchibald' });
  assert.equal(r.status, 200);
  assert.equal(r.user.mustChange, true);
  assert.match(r.headers.get('set-cookie'), /HttpOnly; SameSite=Strict/);
  csrf = r.csrf;
  const blocked = await req('GET', '/api/v1/game');
  assert.equal(blocked.status, 403);
  assert.equal(blocked.code, 'password_change_required');
  assert.equal((await req('POST', '/api/v1/password', { current: 'earchibald', next: 'earchibald99', again: 'earchibald99' })).status, 400);
  assert.equal((await req('POST', '/api/v1/password', { current: 'earchibald', next: PW, again: PW + 'x' })).status, 400);
  assert.equal((await req('POST', '/api/v1/password', { current: 'wrong', next: PW, again: PW })).status, 400);
  const old = cookie;
  const ok = await req('POST', '/api/v1/password', { current: 'earchibald', next: PW, again: PW });
  assert.equal(ok.status, 200);
  assert.equal(ok.user.mustChange, false);
  csrf = ok.csrf;
  assert.notEqual(cookie, old, 'a password change gives a new session');
  const stale = await fetch(base + '/api/v1/me', { headers: { Cookie: old } });
  assert.equal(stale.status, 401, 'the old session is ended');
  assert.equal((await req('POST', '/api/v1/login', { username: 'earchibald', password: 'earchibald' }, { keep: true })).status, 401);
});

test('a change needs the CSRF token and the same origin', async () => {
  assert.equal((await req('POST', '/api/v1/game/new', {}, { csrf: 'wrong' })).status, 403);
  assert.equal((await req('POST', '/api/v1/game/new', {}, { headers: { Origin: 'http://evil.example' } })).status, 403);
  const res = await fetch(base + '/api/v1/game/new', { method: 'POST', headers: { Cookie: cookie, 'X-CSRF-Token': csrf, 'Content-Type': 'text/plain' }, body: '{}' });
  assert.equal(res.status, 415);
});

test('the browser cannot read the engine, and a view holds no hidden card', async () => {
  assert.equal((await req('GET', '/rulesets/33/engine.js')).status, 404);
  assert.equal((await req('GET', '/rulesets/33/../../server/auth.js')).status, 404);
  const view = await fetch(base + '/rulesets/33/view.js', { headers: { Cookie: cookie } });
  assert.equal(view.status, 200);
  const g = await req('GET', '/api/v1/game');
  assert.equal(g.status, 200);
  assert.ok(g.view.hands.claude.every(c => c === -1));
  assert.ok(g.view.aside.every(c => c === -1));
  assert.equal(g.view.seed, undefined);
  const row = app.db.prepare('SELECT state FROM games WHERE id = ?').get(g.game.id);
  assert.ok(JSON.parse(row.state).hands.claude.some(c => c >= 0), 'the server holds the real hand');
});

// Plays the current game to its end over the API with simple moves.
async function playOut() {
  for (let n = 0; n < 3000; n++) {
    const g = await req('GET', '/api/v1/game');
    if (g.game.status !== 'active') return g;
    const E = await app.rulesets.engine(g.game.ruleset);
    const row = app.db.prepare('SELECT state FROM games WHERE id = ?').get(g.game.id);
    const S = JSON.parse(row.state);
    if (E.waitsFor(S) !== 'you') { await new Promise(r => setTimeout(r, 30)); continue; }
    const L = E.legal(S, app.games.seatProfile(1, g.game.drivers), 'you');
    const r = await req('POST', '/api/v1/game/intent', { intent: L[n % L.length] });
    assert.equal(r.status, 200, r.error);
    assert.ok(r.steps.length >= 1);
    for (const s of r.steps) assert.ok(s.view.hands.claude.every(c => c === -1));
  }
  assert.fail('the game did not end');
}

test('a game runs on the server, survives a new session, and opens an amendment', async () => {
  const bad = await req('POST', '/api/v1/game/intent', { intent: { t: 'discard', id: 99 } });
  assert.equal(bad.status, 409);
  await req('PUT', '/api/v1/admin/roles', { rulesmaker: 'fake', adjudicator: 'none', autoImplement: false });
  fs.writeFileSync(replyFile, '{"object": false, "reason": "It is fair.", "proposal": "Add a test rule that is long enough.", "kind": "rule"}');
  const end = await playOut();
  assert.equal(end.game.status, 'over');
  await new Promise(r => setTimeout(r, 400));
  let a = (await req('GET', `/api/v1/games/${end.game.id}/amendment`)).amendment;
  if (end.game.winner === 'draw') return;
  assert.ok(a, 'an amendment is open');
  if (a.winner === 'you') {
    assert.equal(a.state, 'draft');
    assert.equal((await req('POST', `/api/v1/amendments/${a.id}/propose`, { text: 'no' })).status, 409);
    assert.equal((await req('POST', `/api/v1/amendments/${a.id}/propose`, { text: 'Each player starts with one more green gem.' })).status, 200);
  } else {
    for (let n = 0; n < 50 && a.state !== 'proposed'; n++) { await new Promise(r => setTimeout(r, 100)); a = (await req('GET', `/api/v1/games/${end.game.id}/amendment`)).amendment; }
    assert.equal(a.state, 'proposed');
    assert.equal(a.proposals[0].text, 'Add a test rule that is long enough.');
    assert.equal((await req('POST', `/api/v1/amendments/${a.id}/decide`, { accept: true })).status, 200);
  }
  for (let n = 0; n < 50 && a.state !== 'accepted'; n++) { await new Promise(r => setTimeout(r, 100)); a = (await req('GET', `/api/v1/games/${end.game.id}/amendment`)).amendment; }
  assert.equal(a.state, 'accepted');
  const rules = await req('GET', '/api/v1/rules');
  assert.equal(rules.amendments.length, 1);
  assert.ok(rules.rules.rules.length >= 29);
});

test('an agent can play the opponent seat, and a bad answer falls back to the built-in opponent', async () => {
  assert.equal((await req('PUT', '/api/v1/admin/roles', { opponent: 'nobody' })).status, 400);
  assert.equal((await req('PUT', '/api/v1/admin/roles', { opponent: 'fake' })).status, 200);
  fs.writeFileSync(replyFile, 'I think {"move": 0, "why": "first"} is best.');
  const g = await req('POST', '/api/v1/game/new');
  assert.equal(g.game.drivers.claude, 'fake');
  const end = await playOut();
  assert.equal(end.game.status, 'over');
  const drivers = app.db.prepare('SELECT driver, COUNT(*) AS n FROM game_events WHERE game_id = ? GROUP BY driver').all(end.game.id);
  assert.ok(drivers.some(d => d.driver === 'fake' && d.n > 0), 'the agent made moves: ' + JSON.stringify(drivers));
  fs.writeFileSync(replyFile, 'I do not know.');
  await req('POST', '/api/v1/game/new');
  const end2 = await playOut();
  assert.equal(end2.game.status, 'over');
  await req('PUT', '/api/v1/admin/roles', { opponent: 'bot' });
});

test('each seat can take a player type, and each player type has its own tracking', async () => {
  const info = await req('GET', '/api/v1/seats');
  assert.deepEqual(info.selected.you, 'human');
  assert.ok(info.options.some(o => o.id === 'fake' && o.seats.includes('you')));
  assert.equal((await req('PUT', '/api/v1/seats', { you: 'human', claude: 'human' })).status, 400, 'only one human');
  assert.equal((await req('PUT', '/api/v1/seats', { you: 'fake', claude: 'fake' })).status, 400, 'two different players');
  assert.equal((await req('PUT', '/api/v1/seats', { you: 'bot', claude: 'fake' })).status, 400, 'the built-in opponent has seat 2 only');
  const st0 = (await req('GET', '/api/v1/seats')).standings;
  const before = st0.players.find(x => x.id === 'human'), fake0 = st0.players.find(x => x.id === 'fake');
  // An agent plays seat 1. The user watches.
  assert.equal((await req('PUT', '/api/v1/seats', { you: 'fake', claude: 'bot' })).status, 200);
  fs.writeFileSync(replyFile, '{"move": 0}');
  const g = await req('POST', '/api/v1/game/new');
  assert.equal(g.game.watching, true);
  assert.equal(g.game.names.you, 'Fake');
  assert.equal(g.steps[0].view.seats.names.claude, 'Claude');
  assert.equal((await req('POST', '/api/v1/game/intent', { intent: { t: 'pickup' } })).status, 409);
  let end;
  for (let n = 0; n < 1500; n++) { end = await req('GET', '/api/v1/game'); if (end.game.status !== 'active') break; await new Promise(r => setTimeout(r, 20)); }
  assert.equal(end.game.status, 'over');
  await new Promise(r => setTimeout(r, 50));
  assert.equal((await req('GET', `/api/v1/games/${end.game.id}/amendment`)).amendment || null, null, 'a watched game opens no amendment');
  const st = (await req('GET', '/api/v1/seats')).standings;
  const fake = st.players.find(x => x.id === 'fake'), human = st.players.find(x => x.id === 'human');
  assert.equal(fake.wins + fake.losses, fake0.wins + fake0.losses + (end.game.winner === 'draw' ? 0 : 1), 'the game counts for the agent');
  assert.deepEqual([human.wins, human.losses, human.gems], [before.wins, before.losses, before.gems], 'the human tracking did not change');
  // Player types: an administrator sets which are on. At least one stays on.
  assert.equal((await req('PUT', '/api/v1/admin/seat-types', { types: { human: false, fake: false } })).status, 400);
  assert.equal((await req('PUT', '/api/v1/admin/seat-types', { types: { fake: false } })).status, 200);
  assert.equal((await req('GET', '/api/v1/seats')).selected.you, 'human', 'a seat with a type that is off goes back to the default');
  assert.equal((await req('PUT', '/api/v1/seats', { you: 'human', claude: 'fake' })).status, 400);
  await req('PUT', '/api/v1/admin/seat-types', { types: { fake: true } });
  assert.equal((await req('PUT', '/api/v1/seats', { you: 'human', claude: 'bot' })).status, 200);
  await req('POST', '/api/v1/game/new');
});

test('the profile import and the backup work, and only for an administrator', async () => {
  const r = await req('PUT', '/api/v1/admin/profile', { gems: { you: { green: 7, blue: 2 } }, record: { you: 18, claude: 16 } });
  assert.equal(r.status, 200);
  assert.equal(r.profile.gems.you.green, 7);
  assert.equal((await req('PUT', '/api/v1/admin/profile', { gems: { you: { green: -5 } } })).profile.gems.you.green, 7);
  const b = await req('POST', '/api/v1/admin/backup');
  assert.match(b.file, /^amendment-.*-manual\.db$/);
  app.db.prepare("UPDATE users SET roles = 'user' WHERE id = 1").run();
  assert.equal((await req('GET', '/api/v1/admin')).status, 403);
  assert.equal((await req('POST', '/api/v1/chat', { text: 'hello' })).status, 403);
  app.db.prepare("UPDATE users SET roles = 'user,admin' WHERE id = 1").run();
});

test('sign-in attempts are limited', async () => {
  let last;
  for (let n = 0; n < 7; n++) last = await req('POST', '/api/v1/login', { username: 'earchibald', password: 'bad-' + n }, { keep: true, noCookie: true });
  assert.equal(last.status, 429);
  const locked = await req('POST', '/api/v1/login', { username: 'earchibald', password: PW }, { keep: true, noCookie: true });
  assert.equal(locked.status, 429, 'the right password is also refused during the lock');
});

test('sign-out ends the session', async () => {
  assert.equal((await req('POST', '/api/v1/logout')).status, 200);
  assert.equal((await req('GET', '/api/v1/me')).status, 401);
});
