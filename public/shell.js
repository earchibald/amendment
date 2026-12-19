// The shell of Amendment. It is stable: sign-in, tabs, rules, settings, chat and the amendment procedure.
// The card table is not here. The shell loads it from the ruleset of the current game: /rulesets/<n>/view.js.
const API = '/api/v1';
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v === null || v === undefined) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  for (const kid of kids.flat()) if (kid !== null && kid !== undefined && kid !== false) el.append(kid);
  return el;
}

let csrf = '', me = null, boot = null;
let view = null, mounted = 0, gameId = 0, lastSeq = 0, game = null;
let amendment = null, resultBox = null, resultState = null;

async function call(method, path, body) {
  const res = await fetch(API + path, { method, credentials: 'same-origin', headers: body !== undefined || method !== 'GET' ? { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf } : {}, body: method === 'GET' ? undefined : JSON.stringify(body || {}) });
  let data = {};
  try { data = await res.json(); } catch { /* no body */ }
  if (res.status === 401 && me) { me = null; showGate('login'); }
  return { ok: res.ok, status: res.status, ...data };
}
const get = p => call('GET', p), post = (p, b) => call('POST', p, b), put = (p, b) => call('PUT', p, b);

function toast(text, action) {
  const t = h('div', { class: 'toast' }, h('span', {}, text));
  if (action) t.append(h('button', { class: 'btn', type: 'button', onclick: () => { action.run(); t.remove(); } }, action.label));
  $('toasts').append(t);
  setTimeout(() => t.remove(), action ? 15000 : 7000);
}

/* ---------- A small, safe Markdown reader for agent text and the evolution record ---------- */
function inline(s) {
  return esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|[\s(])\*([^*\s][^*]*)\*/g, '$1<i>$2</i>');
}
function markdown(src) {
  const lines = String(src).replace(/\r/g, '').split('\n');
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const ln = lines[i];
    if (/^```/.test(ln)) { const buf = []; i++; while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]); i++; out.push(`<pre>${esc(buf.join('\n'))}</pre>`); continue; }
    const hd = /^(#{1,4})\s+(.*)$/.exec(ln);
    if (hd) { out.push(`<h${hd[1].length + 1}>${inline(hd[2])}</h${hd[1].length + 1}>`); i++; continue; }
    if (/^\s*\|.*\|\s*$/.test(ln)) {
      const rows = [];
      while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) rows.push(lines[i++].trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim()));
      const body = rows.filter(r => !r.every(c => /^:?-+:?$/.test(c)));
      out.push('<div class="scroll"><table>' + body.map((r, k) => '<tr>' + r.map(c => (k === 0 ? `<th>${inline(c)}</th>` : `<td>${inline(c)}</td>`)).join('') + '</tr>').join('') + '</table></div>');
      continue;
    }
    if (/^\s*([-*]|\d+\.)\s+/.test(ln)) {
      const ord = /^\s*\d+\./.test(ln), items = [];
      while (i < lines.length && /^\s*([-*]|\d+\.)\s+/.test(lines[i])) { let t = lines[i++].replace(/^\s*([-*]|\d+\.)\s+/, ''); while (i < lines.length && /^\s{2,}\S/.test(lines[i]) && !/^\s*([-*]|\d+\.)\s+/.test(lines[i])) t += ' ' + lines[i++].trim(); items.push(`<li>${inline(t)}</li>`); }
      out.push(ord ? `<ol>${items.join('')}</ol>` : `<ul>${items.join('')}</ul>`);
      continue;
    }
    if (!ln.trim()) { i++; continue; }
    const para = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,4}\s|```|\s*\||\s*([-*]|\d+\.)\s+)/.test(lines[i])) para.push(lines[i++]);
    out.push(`<p>${inline(para.join(' '))}</p>`);
  }
  return out.join('');
}

/* ---------- Sign-in and the first password ---------- */
function showGate(which) {
  $('shell').hidden = true; $('gate').hidden = false;
  $('login-form').hidden = which !== 'login'; $('first-form').hidden = which !== 'first';
  if (which === 'login') $('login-user').focus(); else { $('first-user').value = me.user.username; $('first-current').focus(); }
}
$('login-form').addEventListener('submit', async e => {
  e.preventDefault();
  $('login-msg').textContent = '';
  const r = await post('/login', { username: $('login-user').value, password: $('login-pass').value });
  $('login-pass').value = '';
  if (!r.ok) { $('login-msg').textContent = r.error || 'The sign-in failed.'; return; }
  enter(r);
});
$('first-form').addEventListener('submit', async e => {
  e.preventDefault();
  const msg = $('first-msg');
  if ($('first-next').value !== $('first-again').value) { msg.textContent = 'The two entries of the new password are not the same.'; return; }
  const r = await post('/password', { current: $('first-current').value, next: $('first-next').value, again: $('first-again').value });
  if (!r.ok) { msg.textContent = r.error; return; }
  for (const id of ['first-current', 'first-next', 'first-again']) $(id).value = '';
  enter(r);
});
function enter(r) {
  me = r; csrf = r.csrf;
  $('first-rules').replaceChildren(...r.passwordRules.map(t => h('li', {}, t)));
  if (r.user.mustChange) return showGate('first');
  start();
}

/* ---------- Tabs ---------- */
const TABS = ['play', 'rules', 'settings', 'chat'];
let tab = 'play';
function selectTab(name, focus) {
  tab = name;
  for (const t of TABS) {
    const on = t === name;
    $('t-' + t).setAttribute('aria-selected', String(on));
    $('t-' + t).tabIndex = on ? 0 : -1;
    $('p-' + t).hidden = !on;
    if (on && t === 'play' && mounted) askFit();
  }
  if (focus) $('t-' + name).focus();
  if (name === 'rules') loadRules();
  if (name === 'settings') loadSettings();
  if (name === 'chat') { $('chat-badge').hidden = true; loadChat(); }
  history.replaceState(null, '', '#' + name);
}
for (const t of TABS) $('t-' + t).addEventListener('click', () => selectTab(t));
document.querySelector('.tabs').addEventListener('keydown', e => {
  const i = TABS.indexOf(tab);
  if (e.key === 'ArrowRight') selectTab(TABS[(i + 1) % TABS.length], true);
  else if (e.key === 'ArrowLeft') selectTab(TABS[(i + TABS.length - 1) % TABS.length], true);
  else if (e.key === 'Home') selectTab(TABS[0], true);
  else if (e.key === 'End') selectTab(TABS[TABS.length - 1], true);
  else return;
  e.preventDefault();
});

/* ---------- Start ---------- */
async function start() {
  boot = await get('/bootstrap');
  if (!boot.ok) return showGate('login');
  $('gate').hidden = true; $('shell').hidden = false;
  $('who').textContent = me.user.username;
  const isAdmin = me.user.roles.includes('admin');
  $('t-chat').hidden = !isAdmin;
  connect();
  loadPending();
  seats = boot.seats || null; drawSeatButton();
  $('btn-seats').onclick = openSeats;
  const want = location.hash.slice(1);
  selectTab(TABS.includes(want) && (want !== 'chat' || isAdmin) ? want : 'play');
}

/* ---------- Game: the view of the ruleset, and steps from the server ---------- */
const api = {
  get build() { return (boot && boot.system && boot.system.build) || ''; },
  get prefs() { return me.user.prefs; },
  setPref(k, v) { me.user.prefs[k] = v; put('/prefs', { [k]: v }); },
  async intent(intent) {
    const r = await post('/game/intent', { intent });
    if (r.ok) r.steps.forEach(feed); else await resync();
  },
  async newGame() { const r = await post('/game/new'); if (r.ok) { game = r.game; r.steps.forEach(feed); } },
  async log() { return (await get('/game/log')).log || []; },
  result(host, state, cb) { drawResult(host, state, cb); },
};
async function mountView(ruleset) {
  if (mounted === ruleset) return;
  if (mounted) { location.reload(); return new Promise(() => {}); } // another ruleset: load its view on a clean page
  const mod = await import(`/rulesets/${ruleset}/view.js`);
  view = await mod.mount($('play-root'), api);
  mounted = ruleset;
  watchFit();
}
// Fit: when the table is taller than the window, scale the Play tab down. Below 70 % the page scrolls instead.
const FIT_MIN = 0.7;
let fitFrame = 0, fitNow = '';
function fit() {
  fitFrame = 0;
  const root = $('play-root'), de = document.documentElement;
  if (!root.offsetParent) return; // another tab shows
  // Measure the table at its natural size.
  root.style.zoom = '1'; root.style.setProperty('--play-h', '0px');
  const top = root.getBoundingClientRect().top + window.scrollY;
  const need = root.offsetHeight;
  const avail = window.innerHeight - top;
  root.style.zoom = ''; root.style.removeProperty('--play-h');
  const phone = matchMedia('(max-width: 640px)').matches;
  const z = phone || need <= avail ? 1 : Math.max(FIT_MIN, Math.floor(avail / need * 100) / 100);
  const h = phone ? 0 : Math.floor(avail / z);
  const key = z + ':' + h;
  if (key === fitNow) return;
  fitNow = key;
  if (z === 1) de.style.removeProperty('--fit'); else de.style.setProperty('--fit', String(z));
  de.style.setProperty('--play-h', h + 'px');
}
function askFit() { if (!fitFrame) fitFrame = requestAnimationFrame(fit); }
function watchFit() {
  window.addEventListener('resize', askFit);
  const page = $('play-root').firstElementChild;
  if (window.ResizeObserver) { const ro = new ResizeObserver(askFit); if (page) ro.observe(page); ro.observe($('strip')); ro.observe($('p-play')); }
  askFit();
}
let syncing = null;
function resync() {
  if (!syncing) syncing = doSync().finally(() => { syncing = null; });
  return syncing;
}
async function doSync() {
  const s = await get('/game');
  if (!s.ok) return;
  game = s.game;
  await mountView(s.game.ruleset);
  gameId = s.game.id; lastSeq = s.seq;
  view.snapshot(s.view);
  loadAmendment();
  strip();
}
function feed(step) {
  if (!view) return; // the first snapshot is not here yet
  if (step.game === gameId && step.seq <= lastSeq) return;
  if (step.game !== gameId) {
    if (step.view.rs !== mounted) { resync(); return; }
    gameId = step.game; amendment = null; waiting = null;
  } else if (step.seq !== lastSeq + 1) { resync(); return; }
  lastSeq = step.seq;
  if (step.by === 'claude') waiting = null;
  view.step(step);
  strip();
}

/* The strip above the table shows what the agents do now. */
let waiting = null;
function strip() {
  const el = $('strip'), a = shown(), parts = [];
  if (game && game.watching && game.status === 'active') parts.push(h('span', {}, `You watch this game. ${game.names.you} plays seat 1, and the texts call that seat "You".`));
  if (waiting) parts.push(h('span', {}, h('i', { class: 'spin' }), `${agentLabel(waiting)} selects its move…`));
  if (a && !closed(a)) {
    const n = `Amendment of game ${a.number}: `;
    const line = a.busy ? a.busy
      : a.state === 'draft' ? 'you won. Write your proposal.'
      : a.state === 'review' ? 'Claude decides on its objection.'
      : a.state === 'proposed' ? 'Claude proposed a change. It waits for your decision.'
      : a.state === 'objected' ? 'Claude objected. Write your second proposal.'
      : a.state === 'awaiting' ? 'Claude must propose one change.'
      : a.state === 'accepted' ? 'accepted. It waits for the implementation.'
      : a.state === 'implementing' ? 'Claude Code implements it.'
      : a.state === 'failed' ? 'the implementation failed.' : a.state;
    parts.push(h('span', {}, a.busy ? h('i', { class: 'spin' }) : null, n + line));
    parts.push(h('button', { class: 'btn', type: 'button', onclick: openAmendment }, 'Details'));
    if (a.state === 'implementing' && !$('t-chat').hidden) parts.push(h('button', { class: 'btn', type: 'button', onclick: () => selectTab('chat') }, 'Watch in the chat'));
  }
  el.replaceChildren(...parts);
  el.hidden = !parts.length;
}
const agentLabel = id => ((boot.agents || []).find(a => a.id === id) || { label: id }).label;

/* ---------- The result panel and the amendment procedure (§3, §4) ---------- */
async function loadAmendment() {
  const r = await get(`/games/${gameId}/amendment`);
  amendment = r.amendment || null;
  drawAmendment(); strip();
}
function drawResult(host, state, cb) {
  resultState = state;
  const w = state.over;
  const title = w === 'draw' ? 'Draw. No player holds the amendment.' : w === 'you' ? 'You win. The amendment is yours.' : 'Claude wins. Claude holds the amendment.';
  resultBox = h('div', { class: 'amend' });
  const box = h('div', { class: 'result', role: 'group', 'aria-labelledby': 'result-title' },
    h('h2', { id: 'result-title', tabindex: '-1' }, title),
    w === 'draw' ? h('p', {}, 'The game reached the limit of discards. A draw gives no amendment.') : resultBox,
    state.line ? h('p', {}, h('code', {}, state.line)) : null,
    h('div', { class: 'row' },
      h('button', { class: 'btn primary', type: 'button', id: 'btn-again', onclick: cb.again }, 'Play again'),
      h('button', { class: 'btn', type: 'button', id: 'btn-close', onclick: cb.close }, 'Close and view the table')));
  host.append(box);
  $('result-title').focus();
  if (!amendment || amendment.game !== gameId) loadAmendment(); else drawAmendment();
}
function drawAmendment() {
  drawAmendInto(resultBox, amendment);
  if (dlgBox && $('amend-dialog').open) drawAmendInto(dlgBox, shown());
}
// The amendment that needs attention: the one of this game, or else the newest one that is not closed.
const closed = a => !a || a.state === 'done' || a.state === 'waived';
const shown = () => (amendment && !closed(amendment)) || !pending ? amendment || pending : pending;
let pending = null, dlgBox = null;
async function loadPending() {
  const r = await get('/amendments');
  pending = (r.amendments || []).find(a => !closed(a)) || null;
  strip();
}
function openAmendment() {
  let d = $('amend-dialog');
  if (!d) {
    dlgBox = h('div', { class: 'amend' });
    d = h('dialog', { id: 'amend-dialog', class: 'amend-dialog', 'aria-labelledby': 'amend-dialog-title' },
      h('h2', { id: 'amend-dialog-title' }, 'Amendment'), dlgBox,
      h('div', { class: 'row' }, h('button', { class: 'btn', type: 'button', onclick: () => d.close() }, 'Close')));
    document.body.append(d);
  }
  const a = shown();
  $('amend-dialog-title').textContent = a ? `Amendment of game ${a.number}` : 'Amendment';
  if (!d.open) d.showModal();
  drawAmendInto(dlgBox, a);
}
function drawAmendInto(box, a) {
  if (!box || !box.isConnected) return;
  const keep = box.querySelector('textarea');
  const draft = keep ? keep.value : '';
  const hadFocus = keep && document.activeElement === keep;
  const quote = p => h('blockquote', {}, p.text, p.reason ? h('small', {}, `Reason: ${p.reason}`) : null);
  const send = async (path, body) => { const r = await post(`/amendments/${a.id}/${path}`, body); if (!r.ok) toast(r.error || 'The request failed.'); };
  const kids = [];
  if (!a) kids.push(h('p', { class: 'note' }, h('i', { class: 'spin' }), 'The server opens the amendment…'));
  else {
    const last = a.proposals[a.proposals.length - 1];
    if (a.state === 'draft' || a.state === 'objected') {
      if (a.state === 'objected') kids.push(h('h3', {}, 'Claude used its objection'), h('blockquote', {}, a.objection.reason || 'No reason given.', h('small', {}, `Your first proposal: ${a.proposals[0].text}`)));
      kids.push(h('p', {}, a.state === 'draft'
        ? 'Write one change: a new rule, a technical or design input, or a change to or removal of an existing rule. Claude has one objection.'
        : 'Write your second proposal. It stands, and Claude cannot object again.'));
      const ta = h('textarea', { id: 'amend-text', maxlength: '4000', 'aria-label': 'Your amendment' });
      ta.value = draft;
      kids.push(ta, h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', onclick: () => { if (ta.value.trim().length < 8) { toast('Write your amendment first.'); ta.focus(); return; } send('propose', { text: ta.value }); } }, a.state === 'draft' ? 'Propose this amendment' : 'Adopt this amendment'),
        h('button', { class: 'btn', type: 'button', onclick: () => send('waive') }, 'Waive this amendment')));
      if (hadFocus) setTimeout(() => ta.focus());
    } else if (a.state === 'review') {
      kids.push(h('h3', {}, 'Your proposal'), quote(last), h('p', { class: 'note' }, h('i', { class: 'spin' }), a.busy || 'Claude decides on its objection.'));
    } else if (a.state === 'awaiting') {
      if (a.objection) kids.push(h('h3', {}, 'You objected'), h('blockquote', {}, a.proposals[0].text, h('small', {}, a.objection.reason ? `Your reason: ${a.objection.reason}` : 'No reason given.')));
      if (a.busy) kids.push(h('p', { class: 'note' }, h('i', { class: 'spin' }), a.busy));
      else kids.push(h('p', { class: 'note' }, a.notes[a.notes.length - 1] || 'Claude must propose one change.'), h('div', { class: 'row' },
        h('button', { class: 'btn', type: 'button', onclick: () => send('retry') }, 'Ask Claude again'),
        h('button', { class: 'btn', type: 'button', onclick: () => send('waive') }, 'Waive this amendment')));
    } else if (a.state === 'proposed') {
      const why = h('input', { type: 'text', maxlength: '600', placeholder: 'Reason for an objection (optional)', 'aria-label': 'Reason for an objection' });
      kids.push(h('h3', {}, 'Claude proposes'), quote(last), h('p', {}, 'You have one objection. If you object, the second proposal from Claude stands.'), why, h('div', { class: 'row' },
        h('button', { class: 'btn primary', type: 'button', onclick: () => send('decide', { accept: true }) }, 'Accept'),
        h('button', { class: 'btn', type: 'button', onclick: () => send('decide', { accept: false, reason: why.value }) }, 'Object')));
    } else {
      kids.push(h('h3', {}, a.state === 'waived' ? 'Waived proposal' : `Accepted amendment${a.proposals.length > 1 ? ' (second proposal)' : ''}`));
      if (last) kids.push(quote(last));
      if (a.review && (a.review.note || a.review.reason)) kids.push(h('p', { class: 'note' }, `Claude did not object. ${a.review.note || a.review.reason}`));
      if (a.rulings && a.rulings.list.length) kids.push(h('p', { class: 'note' }, `Rulings of the adjudicator (${agentLabel(a.rulings.agent)}):`), h('ul', { class: 'steps' }, a.rulings.list.map(x => h('li', {}, x))));
      if (a.busy) kids.push(h('p', { class: 'note' }, h('i', { class: 'spin' }), a.busy));
      if (a.state === 'accepted' && !a.busy) kids.push(h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', onclick: () => send('implement') }, 'Implement now with Claude Code')));
      if (a.state === 'done') kids.push(h('p', {}, h('b', {}, a.result && a.result.gate ? `Done. Ruleset ${a.result.ruleset} is active. The next game uses it.` : 'Done. The change is in place.'), a.result && a.result.summary && !a.result.gate ? ` ${a.result.summary}` : '', a.result && a.result.gate ? ` The gate played ${a.result.gate.games} games: Claude won ${a.result.gate.wins.claude}, the test player ${a.result.gate.wins.you}.` : ''));
      if (a.state === 'failed') kids.push(h('p', { class: 'note' }, a.notes[a.notes.length - 1] || 'The implementation failed.'), h('div', { class: 'row' }, h('button', { class: 'btn', type: 'button', onclick: () => send('retry') }, 'Try again'), me.user.roles.includes('admin') ? h('button', { class: 'btn', type: 'button', 'data-tip': 'Use this when the change was made by another way, for example in a Claude Code session.', onclick: () => send('resolve') }, 'Mark as done') : null, h('button', { class: 'btn', type: 'button', onclick: () => send('waive') }, 'Waive this amendment')));
      if (a.state === 'waived') kids.push(h('p', { class: 'note' }, 'This amendment was waived. The rules did not change.'));
    }
  }
  box.replaceChildren(...kids);
}

/* ---------- Players and seats ---------- */
let seats = null;
const seatName = id => ((seats && seats.options.find(o => o.id === id)) || { name: id }).name;
function drawSeatButton() {
  if (!seats) return;
  const b = $('btn-seats');
  b.hidden = false;
  b.textContent = `${seatName(seats.selected.you)} vs ${seatName(seats.selected.claude)}`;
  b.dataset.tip = `Players of the next game: ${seatName(seats.selected.you)} (seat 1) against ${seatName(seats.selected.claude)} (seat 2)\nClick to select the players.`;
}
async function loadSeats() {
  const r = await get('/seats');
  if (r.ok) { seats = r; drawSeatButton(); }
  return r;
}
// The seat selector. It is in the Players panel and in Settings.
function seatPicker(after) {
  const mk = seat => {
    const sel = h('select', {}, seats.options.filter(o => o.seats.includes(seat)).map(o => { const op = h('option', { value: o.id }, o.label + (o.on ? '' : ' (off in Settings)')); op.disabled = !o.on; return op; }));
    sel.value = seats.selected[seat];
    return sel;
  };
  const s1 = mk('you'), s2 = mk('claude'), m = h('p', { class: 'form-msg', role: 'status' }), hint = h('p', { class: 'muted' });
  const kind = id => (seats.options.find(o => o.id === id) || {}).kind;
  const tell = () => {
    const lines = [];
    if (kind(s1.value) !== 'human') lines.push(`${seatName(s1.value)} plays seat 1, and you watch the game. You cannot play cards in it.`);
    if (kind(s1.value) === 'agent' || kind(s2.value) === 'agent') lines.push('An agent is slow: each move is one call to its command line. If an agent gives no legal answer, a stand-in makes the move.');
    if (s1.value === s2.value) lines.push('The two seats need two different players.');
    hint.textContent = lines.join(' ');
  };
  s1.onchange = s2.onchange = tell; tell();
  const save = async start => {
    const r = await put('/seats', { you: s1.value, claude: s2.value });
    m.className = 'form-msg' + (r.ok ? ' ok' : '');
    if (!r.ok) { m.textContent = r.error; return; }
    seats = { ...seats, ...r }; drawSeatButton();
    m.textContent = start ? 'Saved. The new game starts.' : 'Saved. The next game uses these players.';
    if (start) { await api.newGame(); selectTab('play'); }
    if (after) after(start);
  };
  return h('div', { class: 'seat-picker' },
    h('div', { class: 'grid2' },
      h('label', { class: 'field' }, 'Seat 1 (the hand at the bottom)', s1),
      h('label', { class: 'field' }, 'Seat 2 (the hand at the top)', s2)),
    h('p', { class: 'muted' }, 'Only one player can be human, and the human has seat 1. Each player has its own gems, and each pair of players has its own record. The name of a player comes from its agent, or from your account.'),
    hint, m,
    h('div', { class: 'row' },
      h('button', { class: 'btn primary', type: 'button', onclick: () => save(false) }, 'Save for the next game'),
      h('button', { class: 'btn', type: 'button', onclick: () => save(true), 'data-tip': 'The game in progress ends with no winner.' }, 'Save and start a new game')));
}
async function openSeats() {
  await loadSeats();
  if (!seats) return;
  let d = $('seats-dialog');
  if (d) d.remove();
  d = h('dialog', { id: 'seats-dialog', class: 'amend-dialog', 'aria-labelledby': 'seats-title' },
    h('h2', { id: 'seats-title' }, 'Players'),
    seatPicker(start => { if (start) d.close(); }),
    h('div', { class: 'row' },
      h('button', { class: 'btn', type: 'button', onclick: () => { d.close(); selectTab('settings'); } }, 'Player types and records'),
      h('button', { class: 'btn', type: 'button', onclick: () => d.close() }, 'Close')));
  document.body.append(d);
  d.showModal();
}

/* ---------- Events from the server ---------- */
let es = null;
function connect() {
  if (es) es.close();
  es = new EventSource(API + '/events');
  const on = (type, fn) => es.addEventListener(type, e => fn(JSON.parse(e.data)));
  on('hello', d => {
    if (d.api !== boot.system.api || d.server !== boot.system.server || (d.build || '') !== (boot.system.build || '')) return toast('The server changed. Load the page again.', { label: 'Reload', run: () => location.reload() });
    resync(); // at each connection, get the current state. Steps then arrive on this stream.
  });
  on('game.step', feed);
  on('game.wait', d => { if (d.game === gameId) { waiting = d.agent; strip(); } });
  on('amendment', a => {
    const old = a.game === gameId ? amendment : pending && pending.id === a.id ? pending : null;
    const before = old && old.state;
    if (a.game === gameId) amendment = a;
    if (!closed(a)) { if (!pending || a.id >= pending.id) pending = a; } else if (pending && pending.id === a.id) pending = null;
    drawAmendment(); strip();
    if (before !== a.state) {
      const words = { review: 'Claude decides on its objection.', objected: 'Claude objected. Write your second proposal.', proposed: 'Claude proposed a change.', accepted: 'the amendment is accepted.', implementing: 'Claude Code implements it now.', done: a.result && a.result.gate ? `done. Ruleset ${a.result.ruleset} is active.` : 'done. The change is in place.', failed: 'the implementation failed.', waived: 'waived.' }[a.state];
      if (words) toast(`Amendment of game ${a.number}: ${words}`, { label: 'Details', run: () => { if (closed(a)) selectTab('rules'); else openAmendment(); } });
    }
    if (tab === 'rules') loadRules();
  });
  on('notice', d => toast(d.text));
  on('prefs', p => { me.user.prefs = p; if (view) view.prefs(p); });
  on('ruleset', d => {
    boot.active = { ...boot.active, ruleset: d.active };
    if (d.reload) toast('The game files changed. Load the page again to use them.', { label: 'Reload', run: () => location.reload() });
    else toast(`Ruleset ${d.active} is active. The next game uses it.`);
  });
  on('chat.message', m => { chatAdd(m); if (tab !== 'chat' && m.role === 'agent') { $('chat-badge').hidden = false; toast('Claude Code answered in the chat.', { label: 'Open', run: () => selectTab('chat') }); } });
  on('chat.delta', d => chatLive(d.text));
  on('chat.tool', d => chatTool(d.note));
  on('chat.status', chatStatus);
  es.onerror = async () => { if (es.readyState === EventSource.CLOSED) { const r = await get('/me'); if (r.ok) setTimeout(connect, 2000); } };
}

/* ---------- Rules tab ---------- */
let rulesBusy = false;
async function loadRules() {
  if (rulesBusy) return; rulesBusy = true;
  const r = await get('/rules');
  rulesBusy = false;
  if (!r.ok) return;
  const R = r.rules, host = $('p-rules');
  const list = items => h('ol', { class: 'rules' }, items.map(x => h('li', {}, h('b', {}, x.id), h('span', { html: x.html }))));
  const stateTag = s => h('span', { class: 'tag ' + (s === 'done' ? 'ok' : s === 'failed' || s === 'waived' ? 'bad' : 'wait') }, s);
  host.replaceChildren(h('div', { class: 'doc' },
    h('article', { class: 'sheet' },
      h('h2', {}, 'Rules in force'),
      h('p', { class: 'sub' }, `Version ${R.version}, ruleset ${R.ruleset}. The winner of each game may amend this page.${game && game.ruleset !== R.ruleset ? ` The game in progress uses ruleset ${game.ruleset}.` : ''}`),
      list(R.rules)),
    h('article', { class: 'sheet' },
      h('h2', {}, 'Table defaults'),
      h('p', { class: 'sub' }, 'The defaults fill gaps in the rules. They are not rules, and a winner can replace them.'),
      list(R.defaults), h('p', { class: 'muted', html: R.note })),
    h('article', { class: 'sheet' },
      h('h2', {}, 'Card marks and controls'),
      h('p', { class: 'sub' }, 'Keyboard, mouse and touch.'),
      h('dl', { class: 'controls' }, R.controls.flatMap(c => [h('dt', { html: c.term }), h('dd', { html: c.html })]))),
    h('article', { class: 'sheet' },
      h('h2', {}, 'Amendments on this server'),
      h('p', { class: 'sub' }, 'The record of games 1 to 34 is in the evolution record below.'),
      r.amendments.length ? h('div', { class: 'scroll' }, h('table', {}, h('tr', {}, h('th', {}, 'Game'), h('th', {}, 'Winner'), h('th', {}, 'State'), h('th', {}, 'Amendment')),
        r.amendments.map(a => h('tr', {}, h('td', {}, String(a.number)), h('td', {}, a.winner === 'you' ? 'You' : 'Claude'), h('td', {}, stateTag(a.state)), h('td', {}, a.proposals.length ? a.proposals[a.proposals.length - 1].text : '')))))
        : h('p', { class: 'muted' }, 'No game is complete on this server yet.'),
      h('h3', {}, 'Installed rulesets'),
      h('p', {}, r.rulesets.map(x => `${x.ruleset} (version ${x.version})${x.ruleset === r.active.ruleset ? ', active' : ''}`).join('; ') + '.')),
    h('article', { class: 'sheet wide' }, h('h2', {}, 'Evolution record'), h('div', { html: markdown(r.evolution.replace(/^# .*\n/, '')) }))));
}

/* ---------- Settings tab ---------- */
async function loadSettings() {
  const host = $('p-settings');
  const isAdmin = me.user.roles.includes('admin');
  const A = isAdmin ? await get('/admin') : null;
  const msg = () => h('p', { class: 'form-msg', role: 'status' });
  const field = (label, input) => h('label', { class: 'field' }, label, input);
  const sheets = [];

  // Account
  const cur = h('input', { type: 'password', autocomplete: 'current-password', required: true });
  const nxt = h('input', { type: 'password', autocomplete: 'new-password', required: true, minlength: '12' });
  const agn = h('input', { type: 'password', autocomplete: 'new-password', required: true, minlength: '12' });
  const pm = msg();
  sheets.push(h('article', { class: 'sheet' },
    h('h2', {}, 'Account'), h('p', { class: 'sub' }, `Signed in as ${me.user.username} (${me.user.roles.join(', ')}).`),
    h('form', { onsubmit: async e => {
      e.preventDefault(); pm.className = 'form-msg';
      if (nxt.value !== agn.value) { pm.textContent = 'The two entries of the new password are not the same.'; return; }
      const r = await post('/password', { current: cur.value, next: nxt.value, again: agn.value });
      if (!r.ok) { pm.textContent = r.error; return; }
      me = r; csrf = r.csrf; cur.value = nxt.value = agn.value = '';
      pm.className = 'form-msg ok'; pm.textContent = 'The password is changed. All other sessions are signed out.';
      connect();
    } },
      h('h3', {}, 'Change the password'),
      h('input', { type: 'text', autocomplete: 'username', value: me.user.username, hidden: true }),
      h('div', { class: 'grid2' }, field('Current password', cur), field('New password', nxt), field('New password, again', agn)),
      h('ul', { class: 'pw-rules' }, me.passwordRules.map(t => h('li', {}, t))), pm,
      h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'submit' }, 'Change the password'))),
    h('h3', {}, 'Sessions'),
    h('div', { class: 'row' },
      h('button', { class: 'btn', type: 'button', onclick: async () => { const r = await post('/sessions/revoke-others'); toast(r.ok ? `Signed out ${r.ended} other ${r.ended === 1 ? 'session' : 'sessions'}.` : r.error); } }, 'Sign out all other devices'),
      h('button', { class: 'btn', type: 'button', onclick: async () => { await post('/logout'); location.reload(); } }, 'Sign out'))));

  // Preferences
  const pref = (key, label) => { const b = h('button', { class: 'btn', type: 'button', 'aria-pressed': String(key === 'sound' ? me.user.prefs.sound !== false : me.user.prefs[key] === true), onclick: () => { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); api.setPref(key, on); if (view) view.prefs(me.user.prefs); } }, label); return b; };
  sheets.push(h('article', { class: 'sheet' }, h('h2', {}, 'Preferences'), h('p', { class: 'sub' }, 'The server stores these for your account. They apply on each device.'),
    h('div', { class: 'row' }, pref('sound', 'Sound'), pref('four', 'Four-colour suits')),
    h('p', { class: 'muted' }, 'Motion follows the "reduce motion" setting of your device.')));

  // Players: the types, the seats, and the tracking of each player
  await loadSeats();
  if (seats) {
    const pm = msg(), st = seats.standings || { players: [], pairs: [] };
    const row = o => {
      const t = st.players.find(x => x.id === o.id) || { wins: 0, losses: 0, gems: { green: 0, blue: 0 } };
      const result = h('span', { class: 'muted' });
      const toggle = o.kind === 'bot' ? h('span', { class: 'muted', 'data-tip': 'The built-in opponent is always available. It also makes the move when an agent gives no legal answer.' }, 'always')
        : h('button', { class: 'btn', type: 'button', 'aria-pressed': String(o.on), disabled: isAdmin ? null : '', 'data-tip': isAdmin ? `Allow or refuse ${o.name} as a player. At least one player type stays on.` : 'Only an administrator changes this.',
          onclick: async e => { const r = await put('/admin/seat-types', { types: { [o.id]: e.target.getAttribute('aria-pressed') !== 'true' } }); pm.className = 'form-msg' + (r.ok ? ' ok' : ''); pm.textContent = r.ok ? 'Saved.' : r.error; if (r.ok) loadSettings(); } }, o.on ? 'On' : 'Off');
      const test = o.kind === 'agent' && isAdmin ? h('button', { class: 'btn', type: 'button', 'data-tip': `Send one short prompt to ${o.label} and show the answer and the time.`, onclick: async e => {
        e.target.disabled = true; result.replaceChildren(h('i', { class: 'spin' }), ' the test runs…');
        const r = await post(`/admin/agents/${o.id}/test`); e.target.disabled = false;
        result.replaceChildren(h('span', { class: 'tag ' + (r.ok ? 'ok' : 'bad') }, r.ok ? 'ok' : 'failed'), r.ok ? ` "${r.text}" in ${(r.ms / 1000).toFixed(1)} s` : ` ${r.error}`);
      } }, 'Test agent') : null;
      return h('tr', {}, h('td', {}, h('b', {}, o.name), o.label !== o.name ? h('div', { class: 'muted' }, o.label) : null), h('td', {}, o.kind === 'human' ? 'Human' : o.kind === 'bot' ? 'Built-in' : 'Agent'),
        h('td', {}, toggle), h('td', {}, String(t.wins)), h('td', {}, String(t.losses)), h('td', {}, String(t.gems.green)), h('td', {}, String(t.gems.blue)), h('td', {}, test, ' ', result));
    };
    sheets.push(h('article', { class: 'sheet' }, h('h2', {}, 'Players'), h('p', { class: 'sub' }, 'Each seat takes a player: you, an agent, or the built-in opponent. Each player has its own gems and its own record.'),
      h('div', { class: 'scroll' }, h('table', {}, h('tr', {}, ['Player', 'Type', 'Allowed', 'Wins', 'Losses', 'Green gems', 'Blue gems', isAdmin ? 'Test' : ''].map(x => h('th', {}, x))), seats.options.map(row))),
      pm,
      h('h3', {}, 'Seats'), seatPicker(() => loadSettings()),
      st.pairs.length ? h('h3', {}, 'Records of the pairs') : null,
      st.pairs.length ? h('div', { class: 'scroll' }, h('table', {}, h('tr', {}, ['Pair', 'Wins', 'Last loser', 'Losses in a row'].map(x => h('th', {}, x))),
        st.pairs.map(p => h('tr', {}, h('td', {}, `${seatName(p.a)} and ${seatName(p.b)}`), h('td', {}, `${seatName(p.a)} ${p.wins[p.a]}, ${seatName(p.b)} ${p.wins[p.b]}`), h('td', {}, p.loser ? seatName(p.loser) : 'none'), h('td', {}, p.streak ? `${seatName(p.streak.who)}: ${p.streak.n}` : 'none'))))) : null));
  }

  if (A && A.ok) {
    // Agents
    const sel = (key, none) => { const s = h('select', {}, none ? h('option', { value: 'none' }, 'None') : null, A.agents.filter(a => a.roles.includes(key === 'opponent' ? 'player' : key)).map(a => h('option', { value: a.id }, a.label))); s.value = A.roles[key]; return s; };
    const sr = sel('rulesmaker', true), sa = sel('adjudicator', true);
    const auto = h('input', { type: 'checkbox' }); auto.checked = A.roles.autoImplement;
    const am = msg(), tests = h('div', {});
    sheets.push(h('article', { class: 'sheet' }, h('h2', {}, 'Agents'), h('p', { class: 'sub' }, 'Each agent is a command line on this computer. Claude Code is the only agent that changes code.'),
      h('div', { class: 'grid2' },
        field('Rulesmaker (proposes and objects for Claude)', sr),
        field('Adjudicator (rules on unclear text)', sa)),
      h('label', { class: 'check', style: 'margin-top:10px' }, auto, 'Start the implementation by Claude Code when an amendment is accepted'),
      h('p', { class: 'muted' }, 'The players of a game are in the section "Players". The rulesmaker and the adjudicator work on amendments only.'),
      am,
      h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', onclick: async () => { const r = await put('/admin/roles', { rulesmaker: sr.value, adjudicator: sa.value, autoImplement: auto.checked }); am.className = 'form-msg' + (r.ok ? ' ok' : ''); am.textContent = r.ok ? 'Saved.' : r.error; if (r.ok) boot.roles = r.roles; } }, 'Save the roles')),
      tests));

    // Rulesets
    const rm = msg();
    sheets.push(h('article', { class: 'sheet' }, h('h2', {}, 'Rulesets'), h('p', { class: 'sub' }, 'A ruleset becomes active only after 300 simulated games end with no fault.'),
      h('div', { class: 'scroll' }, h('table', {}, h('tr', {}, h('th', {}, 'Ruleset'), h('th', {}, 'Version'), h('th', {}, 'Title'), h('th', {}, '')),
        A.rulesets.slice().reverse().map(x => h('tr', {}, h('td', {}, String(x.ruleset)), h('td', {}, x.version), h('td', {}, x.title),
          h('td', {}, x.ruleset === A.active ? h('span', { class: 'tag ok' }, 'active') : h('button', { class: 'btn', type: 'button', onclick: async e => { e.target.disabled = true; rm.className = 'form-msg'; rm.textContent = 'The simulation gate runs…'; const r = await post(`/admin/rulesets/${x.ruleset}/activate`); rm.className = 'form-msg' + (r.ok ? ' ok' : ''); rm.textContent = r.ok ? `Ruleset ${x.ruleset} is active.` : `${r.error} ${r.gate && r.gate.error ? r.gate.error : ''}`; if (r.ok) loadSettings(); else e.target.disabled = false; } }, x.ruleset === A.previous ? 'Go back to this one' : 'Activate')))))),
      rm));

    // Profile import
    const num = v => { const i = h('input', { type: 'number', min: '0', max: '99999', step: '1', inputmode: 'numeric' }); i.value = v; return i; };
    const P = A.profile, f = { wy: num(P.record.you), wc: num(P.record.claude), gy: num(P.gems.you.green), by: num(P.gems.you.blue), gc: num(P.gems.claude.green), bc: num(P.gems.claude.blue) };
    const im = msg();
    sheets.push(h('article', { class: 'sheet' }, h('h2', {}, 'Record and gems'), h('p', { class: 'sub' }, 'Copy the gem counts from the old artifact page one time. The server then keeps them.'),
      h('div', { class: 'grid2' }, field('Your wins', f.wy), field('Wins of Claude', f.wc), field('Your green gems', f.gy), field('Your blue gems', f.by), field('Green gems of Claude', f.gc), field('Blue gems of Claude', f.bc)),
      h('p', { class: 'muted' }, `Loser of the last game: ${P.loser === 'you' ? 'you' : P.loser === 'claude' ? 'Claude' : 'none'}. Losses in a row: ${P.streak ? `${P.streak.who === 'you' ? 'you' : 'Claude'} ${P.streak.n}` : 'none'}.`),
      im,
      h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', onclick: async () => { const r = await put('/admin/profile', { record: { you: +f.wy.value, claude: +f.wc.value }, gems: { you: { green: +f.gy.value, blue: +f.by.value }, claude: { green: +f.gc.value, blue: +f.bc.value } } }); im.className = 'form-msg' + (r.ok ? ' ok' : ''); im.textContent = r.ok ? 'Saved. The table shows the new numbers after the next move.' : r.error; if (r.ok) resync(); } }, 'Save'))));

    // System
    const S = A.system;
    sheets.push(h('article', { class: 'sheet' }, h('h2', {}, 'System'), h('p', { class: 'sub' }, `Server ${S.server}, API version ${S.api}, database schema ${S.schema}, Node ${S.node}.`),
      h('p', {}, `The service listens on ${S.host}:${S.port}. Data folder: `, h('code', {}, S.dataDir), '.'),
      h('p', { class: 'muted' }, 'The server copies the database before each schema migration. It keeps the 20 newest copies in the folder "backups".'),
      h('div', { class: 'row' }, h('button', { class: 'btn', type: 'button', onclick: async () => { const r = await post('/admin/backup'); toast(r.ok ? `Backup made: ${r.file}` : r.error); } }, 'Make a backup now')),
      h('h3', {}, 'Jobs of Claude Code'),
      A.jobs.length ? h('div', { class: 'scroll' }, h('table', {}, A.jobs.map(j => h('tr', {}, h('td', {}, `#${j.id}`), h('td', {}, j.kind), h('td', {}, h('span', { class: 'tag ' + (j.state === 'done' ? 'ok' : j.state === 'running' || j.state === 'queued' ? 'wait' : 'bad') }, j.state)), h('td', {}, new Date(j.created_at).toLocaleString()), h('td', {}, j.error || ''))))) : h('p', { class: 'muted' }, 'No jobs yet.')));

    sheets.push(h('article', { class: 'sheet wide' }, h('h2', {}, 'Activity log'), h('p', { class: 'sub' }, 'The 60 newest security and administration events.'),
      h('div', { class: 'scroll' }, h('table', {}, h('tr', {}, h('th', {}, 'Time'), h('th', {}, 'User'), h('th', {}, 'Event'), h('th', {}, 'Detail')),
        A.audit.map(x => h('tr', {}, h('td', {}, new Date(x.at).toLocaleString()), h('td', {}, x.username || ''), h('td', {}, x.action), h('td', {}, x.detail)))))));
  }
  host.replaceChildren(h('div', { class: 'doc' }, sheets));
}

/* ---------- Chat tab ---------- */
let chatLoaded = false, liveEl = null, liveText = '', liveTools = [];
const bottom = () => { const l = $('chat-list'); l.scrollTop = l.scrollHeight; };
function chatItem(m) {
  const li = h('li', { class: m.role });
  li.append(h('span', { class: 'by' }, m.role === 'user' ? 'You' : m.role === 'agent' ? 'Claude Code' : 'System'));
  li.append(h('div', { html: m.role === 'agent' ? markdown(m.text) : `<p>${esc(m.text).replace(/\n/g, '<br>')}</p>` }));
  if (m.meta && m.meta.tools && m.meta.tools.length) li.append(h('ul', { class: 'tools' }, m.meta.tools.slice(-12).map(t => h('li', {}, t))));
  return li;
}
function chatAdd(m) {
  if (!chatLoaded) return;
  if (m.role === 'agent' && liveEl) { liveEl.remove(); liveEl = null; liveText = ''; liveTools = []; }
  $('chat-list').append(chatItem(m)); bottom();
}
function liveDraw() {
  if (!chatLoaded) return;
  if (!liveEl) { liveEl = h('li', { class: 'agent' }); $('chat-list').append(liveEl); }
  liveEl.replaceChildren(h('span', { class: 'by' }, 'Claude Code, in progress'), h('div', { html: markdown(liveText) }), liveTools.length ? h('ul', { class: 'tools' }, liveTools.slice(-6).map(t => h('li', {}, t))) : '');
  bottom();
}
function chatLive(text) { liveText += text; liveDraw(); }
function chatTool(note) { liveTools.push(note); liveDraw(); }
function chatStatus(s) {
  $('chat-stop').hidden = !(s.busy && s.job && s.job.mine);
  $('chat-state').replaceChildren(...(s.busy ? [h('i', { class: 'spin' }), `Claude Code works${s.job.kind === 'implement' ? ' on an amendment' : ''}${s.job.write ? ' and can change files' : ' (read only)'}.${s.queued ? ` ${s.queued} more in the queue.` : ''}`] : []));
  if (!s.busy && liveEl) { liveEl.remove(); liveEl = null; liveText = ''; liveTools = []; }
}
async function loadChat() {
  const r = await get('/chat');
  if (!r.ok) return;
  chatLoaded = true;
  liveEl = null;
  $('chat-list').replaceChildren(...r.messages.map(chatItem));
  if (!r.messages.length) $('chat-list').append(h('li', { class: 'system' }, 'No messages yet. Ask a question about the rules or the code, or request a change.'));
  chatStatus(r.status);
  if (r.status.busy && (liveText || liveTools.length)) liveDraw();
  bottom();
}
$('chat-form').addEventListener('submit', async e => {
  e.preventDefault();
  const text = $('chat-text').value.trim();
  if (!text) return;
  $('chat-text').value = '';
  const r = await post('/chat', { text, write: $('chat-write').checked });
  if (!r.ok) { toast(r.error); $('chat-text').value = text; } else $('chat-write').checked = false; // the permission is for one message
});
$('chat-text').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('chat-form').requestSubmit(); } });
$('chat-stop').addEventListener('click', () => post('/chat/stop'));
$('chat-new').addEventListener('click', () => post('/chat/new'));

/* ---------- Boot ---------- */
(async () => {
  const r = await get('/me');
  if (r.ok) enter(r); else showGate('login');
})();

// Tooltips. An element shows one when it has data-tip, a title, or (for a control) an aria-label.
// Mouse: hover. Keyboard: focus. Touch: press and hold. The first line is the heading.
(() => {
  const box = document.createElement('div');
  box.id = 'tip'; box.setAttribute('role', 'tooltip'); box.hidden = true;
  document.body.appendChild(box);
  let cur = null, timer = 0, touchAt = 0;
  const textOf = el => {
    if (el.dataset.tip) return el.dataset.tip;
    const t = el.getAttribute('title');
    if (t) { el.dataset.tip = t; el.removeAttribute('title'); return t; } // no second, native tooltip
    if (el.matches('button, a, [role=img], [role=tab], input, select') ) {
      const a = el.getAttribute('aria-label');
      if (a && a.trim() !== el.textContent.trim()) return a;
    }
    return '';
  };
  const find = node => {
    for (let el = node instanceof Element ? node : null; el && el !== document.body; el = el.parentElement) {
      if (el.id === 'tip') return null;
      if (textOf(el)) return el;
    }
    return null;
  };
  function place() {
    if (!cur || !cur.isConnected) return hide();
    const r = cur.getBoundingClientRect(), b = box.getBoundingClientRect(), gap = 8;
    let top = r.top - b.height - gap;
    if (top < 6) top = r.bottom + gap;
    if (top + b.height > innerHeight - 6) top = Math.max(6, innerHeight - b.height - 6);
    const left = Math.min(Math.max(6, r.left + r.width / 2 - b.width / 2), innerWidth - b.width - 6);
    box.style.left = Math.round(left) + 'px'; box.style.top = Math.round(top) + 'px';
  }
  function show(el) {
    const [head, ...rest] = textOf(el).split('\n');
    box.textContent = '';
    const h = document.createElement('b'); h.textContent = head; box.appendChild(h);
    for (const line of rest) { const p = document.createElement('p'); p.textContent = line; box.appendChild(p); }
    box.hidden = false; cur = el; place();
  }
  function hide() { clearTimeout(timer); timer = 0; cur = null; box.hidden = true; }
  function plan(el, ms) {
    if (el === cur) return;
    hide();
    if (el) timer = setTimeout(() => { if (el.isConnected) show(el); }, ms);
  }
  document.addEventListener('pointerover', e => { if (e.pointerType !== 'touch' && Date.now() - touchAt > 800) plan(find(e.target), 450); });
  document.addEventListener('pointerout', e => { if (e.pointerType !== 'touch' && !find(e.relatedTarget)) hide(); });
  document.addEventListener('focusin', e => { if (e.target.matches && e.target.matches(':focus-visible')) plan(find(e.target), 600); });
  document.addEventListener('focusout', hide);
  document.addEventListener('pointerdown', e => {
    hide();
    if (e.pointerType === 'touch') { touchAt = Date.now(); plan(find(e.target), 550); }
  }, true);
  let quiet = 0; // after a press-and-hold that showed a tooltip, the release is not a click
  for (const type of ['pointerup', 'pointercancel']) document.addEventListener(type, e => { if (e.pointerType === 'touch') { if (cur) { quiet = Date.now() + 500; setTimeout(hide, 3500); } else hide(); } }, true);
  document.addEventListener('click', e => { if (Date.now() < quiet) { e.preventDefault(); e.stopPropagation(); quiet = 0; } }, true);
  document.addEventListener('contextmenu', e => { if (cur && Date.now() - touchAt < 5000) e.preventDefault(); }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' || !e.key.startsWith('Arrow') && e.key !== 'Tab' && e.key !== 'Shift') hide(); }, true);
  addEventListener('scroll', hide, true);
  addEventListener('resize', hide);
})();
