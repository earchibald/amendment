// Amendment server. Start: npm start. The service listens on 127.0.0.1:8787 by default.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { loadConfig, ROOT, SERVER_VERSION, API_VERSION } from './config.js';
import { openDb, schemaVersion, backup, getSetting, setSetting, audit } from './db.js';
import { Auth, PASSWORD_RULES } from './auth.js';
import { Hub } from './sse.js';
import { Rulesets } from './rulesets.js';
import { Agents } from './agents.js';
import { Games, roles, DEFAULT_ROLES } from './game.js';
import { HUMAN, BOT, standings } from './players.js';
import { Chat } from './chat.js';
import { Amendments } from './amendments.js';

export async function createApp(overrides = {}) {
  const cfg = { ...loadConfig(), ...overrides };
  const db = await openDb(cfg.dataDir);
  const auth = new Auth(db, cfg);
  await auth.seed();
  const hub = new Hub();
  const rulesets = new Rulesets(db);
  const agents = new Agents(cfg);
  const games = new Games({ db, rulesets, agents, hub });
  const chat = new Chat({ db, cfg, hub });
  const amendments = new Amendments({ db, rulesets, agents, hub, chat, games });
  rulesets.active();

  const PUBLIC = path.join(ROOT, 'public');
  const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.ico': 'image/x-icon' };
  const HEADERS = {
    'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer', 'Cross-Origin-Opener-Policy': 'same-origin',
  };
  const hostsOk = new Set(['localhost', '127.0.0.1', '[::1]', os.hostname().toLowerCase(), ...cfg.allowedHosts.map(h => h.toLowerCase())]);

  const json = (res, code, body, extra = {}) => { res.writeHead(code, { ...HEADERS, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra }); res.end(JSON.stringify(body)); };
  const cookieOf = req => { const m = /(?:^|;\s*)amendment_sid=([\w-]+)/.exec(req.headers.cookie || ''); return m ? m[1] : null; };
  const setCookie = t => `amendment_sid=${t}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${t ? cfg.sessionMaxDays * 86400 : 0}${cfg.secureCookie ? '; Secure' : ''}`;
  const body = req => new Promise((ok, no) => {
    let s = '';
    req.on('data', d => { s += d; if (s.length > 65536) { no(Object.assign(new Error('The request is too large.'), { code: 413 })); req.destroy(); } });
    req.on('end', () => { if (!s) return ok({}); try { const j = JSON.parse(s); ok(j && typeof j === 'object' ? j : {}); } catch { no(Object.assign(new Error('The request is not valid JSON.'), { code: 400 })); } });
    req.on('error', no);
  });
  const me = s => ({ user: { username: s.user.username, roles: s.user.roles, mustChange: s.user.mustChange, prefs: { sound: true, four: false, ...s.user.prefs } }, csrf: s.csrf, passwordRules: PASSWORD_RULES });
  const sendFile = (res, file, cache) => {
    fs.readFile(file, (err, data) => {
      if (err) return json(res, 404, { error: 'Not found.' });
      res.writeHead(200, { ...HEADERS, 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': cache });
      res.end(data);
    });
  };
  // The short id of the commit that the server directory is at. Read again after 5 s, so a pull shows without a restart.
  let buildAt = 0, buildId = '';
  const build = () => {
    if (Date.now() - buildAt > 5000) {
      buildAt = Date.now();
      try { buildId = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT, encoding: 'utf8', timeout: 2000, stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { buildId = ''; }
    }
    return buildId;
  };
  const systemInfo = () => ({ server: SERVER_VERSION, build: build(), api: API_VERSION, node: process.version, schema: schemaVersion(db), host: cfg.host, port: cfg.port, dataDir: cfg.dataDir, startedAt: started });
  const started = Date.now();

  const routes = [];
  const on = (method, pattern, opts, fn) => routes.push({ method, re: new RegExp('^' + pattern.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), opts, fn });
  const admin = { admin: true };

  /* ---------- Account ---------- */
  on('GET', '/api/v1/meta', { open: true }, () => ({ name: 'amendment', api: API_VERSION, server: SERVER_VERSION }));
  on('POST', '/api/v1/login', { open: true }, async (c) => {
    const r = await auth.login(c.body.username, c.body.password, c.ip, c.req.headers['user-agent']);
    if (r.error === 'locked') return { code: 429, error: `Too many attempts. Wait ${r.wait} seconds.` };
    if (r.error) return { code: 401, error: 'The user name or the password is not correct.' };
    c.headers['Set-Cookie'] = setCookie(r.token);
    return me(auth.session(r.token));
  });
  on('GET', '/api/v1/me', { anyState: true }, c => me(c.s));
  on('POST', '/api/v1/logout', { anyState: true }, c => { auth.logout(c.s.sid); c.headers['Set-Cookie'] = setCookie(''); return { ok: true }; });
  on('POST', '/api/v1/password', { anyState: true }, async c => {
    const r = await auth.changePassword(c.s.user.id, c.body.current, c.body.next, c.body.again, c.ip, c.req.headers['user-agent']);
    if (!r.ok) return { code: 400, error: r.problems.join(' '), problems: r.problems };
    hub.closeUser(c.s.user.id);
    c.headers['Set-Cookie'] = setCookie(r.token);
    return me(auth.session(r.token));
  });
  on('POST', '/api/v1/sessions/revoke-others', {}, c => ({ ok: true, ended: auth.logoutOthers(c.s.user.id, c.s.sid) }));
  on('PUT', '/api/v1/prefs', {}, c => {
    const p = { ...c.s.user.prefs };
    for (const k of ['sound', 'four']) if (typeof c.body[k] === 'boolean') p[k] = c.body[k];
    db.prepare('UPDATE users SET prefs = ? WHERE id = ?').run(JSON.stringify(p), c.s.user.id);
    hub.send(c.s.user.id, 'prefs', { sound: true, four: false, ...p });
    return { ok: true, prefs: p };
  });

  /* ---------- Start data and events ---------- */
  on('GET', '/api/v1/bootstrap', {}, c => ({ ...me(c.s), active: rulesets.active(), roles: roles(db), agents: agents.list(), chat: chat.status(c.s.user.id), seats: games.seatInfo(c.s.user.id), system: { server: SERVER_VERSION, api: API_VERSION, build: build() } }));
  on('GET', '/api/v1/events', { raw: true }, c => {
    c.res.writeHead(200, { ...HEADERS, 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' });
    c.res.write(`retry: 2000\nevent: hello\ndata: ${JSON.stringify({ api: API_VERSION, server: SERVER_VERSION, build: build(), active: rulesets.active() })}\n\n`);
    hub.add(c.s.user.id, c.res);
  });

  /* ---------- Players and seats ---------- */
  on('GET', '/api/v1/seats', {}, c => ({ ...games.seatInfo(c.s.user.id), standings: standings(games.profile(c.s.user.id), games.seatInfo(c.s.user.id).options.map(o => o.id)) }));
  on('PUT', '/api/v1/seats', {}, c => {
    const r = games.setSeats(c.s.user.id, { you: c.body.you, claude: c.body.claude });
    if (!r.ok) return { code: 400, error: r.error };
    audit(db, c.s.user.id, 'seats.set', JSON.stringify(r.seats), c.ip);
    return { ok: true, ...games.seatInfo(c.s.user.id) };
  });

  /* ---------- Game ---------- */
  on('GET', '/api/v1/game', {}, c => games.snapshot(c.s.user.id));
  on('POST', '/api/v1/game/new', {}, c => games.newGame(c.s.user.id));
  on('POST', '/api/v1/game/intent', {}, async c => { const r = await games.intent(c.s.user.id, c.body.intent); return r.error ? { code: r.code, error: r.error, seq: r.seq } : r; });
  on('GET', '/api/v1/game/log', {}, c => ({ log: games.log(c.s.user.id) }));

  /* ---------- Amendments ---------- */
  const mine = c => { const a = amendments.get(+c.params.id); return a && db.prepare('SELECT user_id FROM amendments WHERE id = ?').get(a.id).user_id === c.s.user.id ? a : null; };
  const act = r => (r.error ? { code: 409, error: r.error } : r);
  on('GET', '/api/v1/amendments', {}, c => ({ amendments: amendments.list(c.s.user.id) }));
  on('GET', '/api/v1/games/:id/amendment', {}, c => { const a = amendments.forGame(+c.params.id); return { amendment: a && db.prepare('SELECT user_id FROM amendments WHERE id = ?').get(a.id).user_id === c.s.user.id ? a : null }; });
  on('POST', '/api/v1/amendments/:id/propose', {}, c => (mine(c) ? amendments.propose(c.s.user.id, +c.params.id, c.body.text).then(act) : { code: 404, error: 'Not found.' }));
  on('POST', '/api/v1/amendments/:id/decide', {}, c => (mine(c) ? act(amendments.decide(c.s.user.id, +c.params.id, c.body.accept === true, c.body.reason)) : { code: 404, error: 'Not found.' }));
  on('POST', '/api/v1/amendments/:id/retry', {}, c => (mine(c) ? act(amendments.retry(c.s.user.id, +c.params.id)) : { code: 404, error: 'Not found.' }));
  on('POST', '/api/v1/amendments/:id/waive', {}, c => (mine(c) ? act(amendments.waive(c.s.user.id, +c.params.id)) : { code: 404, error: 'Not found.' }));
  on('POST', '/api/v1/amendments/:id/resolve', admin, c => (mine(c) ? act(amendments.resolve(c.s.user.id, +c.params.id, c.body.note)) : { code: 404, error: 'Not found.' }));
  on('POST', '/api/v1/amendments/:id/implement', admin, c => { if (!mine(c)) return { code: 404, error: 'Not found.' }; amendments.implement(c.s.user.id, +c.params.id); return { ok: true }; });

  /* ---------- Rules ---------- */
  on('GET', '/api/v1/rules', {}, c => {
    const a = rulesets.active();
    const evo = path.join(ROOT, 'docs', 'EVOLUTION.md');
    return { active: a, rules: rulesets.rules(a.ruleset), rulesets: rulesets.list(), evolution: fs.existsSync(evo) ? fs.readFileSync(evo, 'utf8') : '', amendments: amendments.list(c.s.user.id) };
  });

  /* ---------- Chat with Claude Code (administrator only: it can read and change the code) ---------- */
  on('GET', '/api/v1/chat', admin, c => ({ messages: chat.history(c.s.user.id), status: chat.status(c.s.user.id) }));
  on('POST', '/api/v1/chat', admin, c => {
    const text = String(c.body.text || '').trim().slice(0, 8000);
    if (!text) return { code: 400, error: 'Write a message first.' };
    chat.run(c.s.user.id, { kind: 'chat', text, write: c.body.write === true });
    return { ok: true, status: chat.status(c.s.user.id) };
  });
  on('POST', '/api/v1/chat/stop', admin, c => ({ ok: chat.stop(c.s.user.id) }));
  on('POST', '/api/v1/chat/new', admin, c => { chat.newConversation(c.s.user.id); return { ok: true }; });

  /* ---------- Administration ---------- */
  on('GET', '/api/v1/admin', admin, c => ({
    roles: roles(db), agents: agents.list(), rulesets: rulesets.list(), active: rulesets.active().ruleset, previous: getSetting(db, 'previous_ruleset'),
    profile: games.seatProfile(c.s.user.id, { you: HUMAN, claude: BOT }), system: systemInfo(),
    audit: db.prepare('SELECT a.at, a.action, a.detail, a.ip, u.username FROM audit a LEFT JOIN users u ON u.id = a.user_id ORDER BY a.id DESC LIMIT 60').all(),
    jobs: db.prepare('SELECT id, kind, state, amendment_id, error, created_at, ended_at FROM jobs ORDER BY id DESC LIMIT 20').all(),
  }));
  on('PUT', '/api/v1/admin/roles', admin, c => {
    const r = roles(db), b = c.body;
    if (b.opponent !== undefined) { if (b.opponent !== 'bot' && !agents.has(b.opponent, 'player')) return { code: 400, error: 'Unknown agent for the opponent.' }; r.opponent = b.opponent; }
    for (const k of ['rulesmaker', 'adjudicator']) if (b[k] !== undefined) { if (b[k] !== 'none' && !agents.has(b[k], k)) return { code: 400, error: `Unknown agent for the ${k}.` }; r[k] = b[k]; }
    if (typeof b.autoImplement === 'boolean') r.autoImplement = b.autoImplement;
    setSetting(db, 'roles', r);
    audit(db, c.s.user.id, 'roles.set', JSON.stringify(r), c.ip);
    return { ok: true, roles: r };
  });
  on('PUT', '/api/v1/admin/seat-types', admin, c => {
    const r = games.setSeatTypes(c.body.types || {});
    if (!r.ok) return { code: 400, error: r.error };
    audit(db, c.s.user.id, 'seat-types.set', JSON.stringify(r.seatTypes), c.ip);
    return { ok: true, ...games.seatInfo(c.s.user.id) };
  });
  on('POST', '/api/v1/admin/agents/:id/test', admin, async c => {
    const r = await agents.ask(c.params.id, 'This is a connection test. Reply with the one word: ok', { timeoutSec: 90 });
    audit(db, c.s.user.id, 'agent.test', `${c.params.id}: ${r.ok ? 'ok' : r.error}`, c.ip);
    return { ok: r.ok, text: r.text.slice(0, 300), error: r.error, ms: r.ms };
  });
  on('POST', '/api/v1/admin/rulesets/:n/activate', admin, async c => {
    const r = await rulesets.activate(+c.params.n, c.s.user.id, c.ip);
    if (r.ok) hub.all('ruleset', { active: +c.params.n, reload: false });
    return r.ok ? r : { code: 409, error: r.error, gate: r.gate };
  });
  on('PUT', '/api/v1/admin/profile', admin, c => {
    // Import of the record and the gems from the artifact, or a correction.
    // The old record belongs to the pair of the human and the built-in opponent.
    const first = { you: HUMAN, claude: BOT };
    const p = games.seatProfile(c.s.user.id, first), b = c.body, n = x => Number.isInteger(x) && x >= 0 && x < 100000;
    for (const s of ['you', 'claude']) {
      if (b.record && n(b.record[s])) p.record[s] = b.record[s];
      for (const g of ['green', 'blue']) if (b.gems && b.gems[s] && n(b.gems[s][g])) p.gems[s][g] = b.gems[s][g];
    }
    if (b.loser === 'you' || b.loser === 'claude' || b.loser === null) p.loser = b.loser;
    if (b.streak && (b.streak.who === 'you' || b.streak.who === 'claude') && n(b.streak.n)) p.streak = { who: b.streak.who, n: b.streak.n };
    games.saveSeats(c.s.user.id, first, p);
    audit(db, c.s.user.id, 'profile.set', JSON.stringify({ record: p.record, gems: p.gems, loser: p.loser, streak: p.streak }), c.ip);
    return { ok: true, profile: p };
  });
  on('POST', '/api/v1/admin/backup', admin, c => { const f = backup(db, cfg.dataDir, 'manual'); audit(db, c.s.user.id, 'backup', path.basename(f), c.ip); return { ok: true, file: path.basename(f) }; });

  const server = http.createServer(async (req, res) => {
    const ip = req.socket.remoteAddress || '';
    try {
      // A request for another host name is refused. This stops DNS rebinding from a web page.
      const host = String(req.headers.host || '').toLowerCase().replace(/:\d+$/, '');
      if (!hostsOk.has(host)) return json(res, 421, { error: 'This host name is not allowed. Add it to AMENDMENT_ALLOWED_HOSTS.' });
      const url = new URL(req.url, 'http://x');
      const p = url.pathname;
      if (!p.startsWith('/api/')) {
        if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, 405, { error: 'Method not allowed.' });
        const rs = /^\/rulesets\/(\d+)\/(.+)$/.exec(p);
        if (rs) {
          const s = auth.session(cookieOf(req));
          if (!s || s.user.mustChange) return json(res, 401, { error: 'Sign in first.' });
          const file = rulesets.publicFile(rs[1], rs[2]);
          return file ? sendFile(res, file, url.search ? 'private, max-age=31536000, immutable' : 'no-cache') : json(res, 404, { error: 'Not found.' });
        }
        const rel = p === '/' ? 'index.html' : p.slice(1);
        if (!/^[\w.-]+$/.test(rel)) return json(res, 404, { error: 'Not found.' });
        return sendFile(res, path.join(PUBLIC, rel), 'no-cache');
      }
      const route = routes.find(r => r.method === req.method && r.re.test(p));
      if (!route) return json(res, 404, { error: 'Not found.' });
      const c = { req, res, ip, url, params: route.re.exec(p).groups || {}, headers: {}, body: {}, s: null };
      const mutates = req.method !== 'GET';
      if (mutates) {
        // The browser sends Origin on each request that changes data. It must be this service.
        const origin = req.headers.origin;
        if (origin && new URL(origin).host.toLowerCase() !== String(req.headers.host).toLowerCase()) return json(res, 403, { error: 'Cross-site request refused.' });
        if (!/^application\/json/.test(req.headers['content-type'] || '')) return json(res, 415, { error: 'Send JSON.' });
        c.body = await body(req);
      }
      if (!route.opts.open) {
        c.s = auth.session(cookieOf(req));
        if (!c.s) return json(res, 401, { error: 'Sign in first.' });
        if (mutates && req.headers['x-csrf-token'] !== c.s.csrf) return json(res, 403, { error: 'The session token is not valid. Load the page again.' });
        if (c.s.user.mustChange && !route.opts.anyState) return json(res, 403, { error: 'Change your password first.', code: 'password_change_required' });
        if (route.opts.admin && !c.s.user.roles.includes('admin')) return json(res, 403, { error: 'Only an administrator can do this.' });
      }
      const out = await route.fn(c);
      if (route.opts.raw) return;
      const code = out && out.error && out.code ? out.code : 200;
      if (out && out.code && out.error) delete out.code;
      json(res, code, out ?? { ok: true }, c.headers);
    } catch (err) {
      if (err.code === 413 || err.code === 400) return json(res, err.code, { error: err.message });
      console.error('[http]', req.method, req.url, err);
      if (!res.headersSent) json(res, 500, { error: 'The server has an internal error. See the server log.' });
    }
  });
  server.headersTimeout = 15e3;
  return { server, cfg, db, auth, games, rulesets, agents, chat, amendments, hub };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const app = await createApp();
  const { cfg } = app;
  app.server.listen(cfg.port, cfg.host, () => {
    console.log(`Amendment ${SERVER_VERSION} listens on http://${cfg.host === '0.0.0.0' ? 'localhost' : cfg.host}:${cfg.port}  (ruleset ${app.rulesets.active().ruleset}, data in ${cfg.dataDir})`);
    if (cfg.host !== '127.0.0.1' && cfg.host !== 'localhost') console.log('WARNING: the service is open to the network and uses plain HTTP. Use a private network or an HTTPS proxy, and set AMENDMENT_SECURE_COOKIE=1 behind HTTPS.');
  });
  const stop = () => { app.server.close(); app.server.closeAllConnections(); try { app.db.close(); } catch { /* closed */ } process.exit(0); };
  process.on('SIGINT', stop); process.on('SIGTERM', stop);
}
