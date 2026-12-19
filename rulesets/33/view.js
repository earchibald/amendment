// Ruleset 33 view. It runs in the browser. The server sends it steps: { by, fx, view }.
// The view draws the table and sends intents. It holds no hidden information.
import { VERSION, RULESET, LOSER_GEMS, PAY_COST, WALL_LOSSES, OUT_POINTS, PTS, FORCE_COST, FORCE_N, ASIDE, HANDICAP, DRAW_N, DRAW_AT, SUITS, JOKER, JOKER2, DEAL, THIEF, PLAYERS, THIEF_PTS, isJoker, HELD_PEN, MARKET_SVG, TOWER_SVG, BUILDER, BUILD_COST, isThief, MERCHANT, isBuilder, isMerchant, isSpecial, JOKER_OPEN, rk, st, RANKS, RANK_NAMES, PLAYER_NAME, suitOf, cardName, WHEEL, WHEEL_MS, bindRules } from './core.js';

export async function mount(root, api) {
  if (!document.getElementById('ruleset-css')) {
    const link = document.createElement('link');
    link.id = 'ruleset-css'; link.rel = 'stylesheet'; link.href = new URL('./view.css', import.meta.url).href;
    await new Promise(done => { link.onload = link.onerror = done; document.head.appendChild(link); });
  }
  root.innerHTML = await (await fetch(new URL('./view.html', import.meta.url))).text();
  // Tooltips: the shell shows the text in data-tip. The rule texts come from rules.json, so they stay correct.
  const RULE = {};
  try {
    const doc = await (await fetch(new URL('./rules.json', import.meta.url))).json();
    const plain = document.createElement('div');
    for (const r of doc.rules || []) { plain.innerHTML = r.html; RULE[r.id] = plain.textContent.replace(/\s+/g, ' ').trim(); }
  } catch { /* no rule texts: the tooltips show the short lines only */ }
  const rule = n => RULE['\u00a7' + n] ? `\u00a7${n}. ${RULE['\u00a7' + n]}` : '';
  const tip = (el, ...lines) => { if (!el) return; const t = lines.filter(Boolean).join('\n'); if (t) el.dataset.tip = t; else delete el.dataset.tip; el.removeAttribute('title'); };
  const ctx = { get state() { return state; }, get gems() { return gems; } };
  const { topCard, matches, isWild, flushSuits, isLegal, legalMoves, turnLine, pickCounts, pickWords, canForce, canBuild } = bindRules(ctx);

  const $ = id => root.querySelector('#' + id) || document.getElementById(id);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = matchMedia('(max-width: 640px)');

  let state = null;
  let focusIdx = 0;
  let wantFocus = false;
  let justPlayed = false;
  let timer = 0;
  let confirmNew = 0;
  let seen = new Set();
  let gems = null;
  let bumped = '';
  let spinCoin = false;
  let pileFlip = false;
  let handSwap = false;
  let deckArm = false, deckArmTimer = 0, deckShuffle = false;
  let flipAsk = false;
  let showFlush = null;
  let holdUntil = 0;
  let flushTimer = 0;
  const CROWN = '<svg class="crown" viewBox="0 0 26 20" aria-hidden="true"><path d="M1 19V4l6 7 6-11 6 11 6-7v15z"/></svg>';
  let flushAsk = null;
  let flushRank = null;

  // The server stores the preferences and the record. No game data is in the browser store.
  function store(key, value) {
    const k = key.replace('amendment.', '');
    if (value === undefined) return k === 'record' ? (state && state.record) : api.prefs[k];
    api.setPref(k, value);
  }
  /* ---------- Sound: all effects are synthesized in the page ---------- */
  let actx = null;
  let soundOn = store('amendment.sound') !== false;
  // On an iPhone, a change of the output (headphones in or out, Bluetooth) can leave the audio
  // context in the "interrupted" state, or running but silent. The page then resumes the context,
  // or makes a new one, on the next press.
  let audioStale = false, clockAt = 0, clockWall = 0;
  function freshAudio() {
    try { if (actx) actx.close().catch(() => {}); } catch (e) { /* ignore */ }
    actx = new (window.AudioContext || window.webkitAudioContext)();
    actx.addEventListener('statechange', () => { if (actx && actx.state !== 'running' && actx.state !== 'closed') audioStale = actx.state === 'interrupted' || audioStale; });
    audioStale = false; clockAt = 0; clockWall = 0;
  }
  function audio() {
    if (!soundOn) return null;
    try {
      if (!actx) freshAudio();
      if (actx.state !== 'running') actx.resume().catch(() => {});
      return actx.state === 'running' ? actx : null;
    } catch (e) { return null; }
  }
  function wakeAudio() {
    if (!soundOn) return;
    try {
      const now = Date.now();
      // A running context with a clock that does not move is dead.
      if (actx && actx.state === 'running' && clockWall && now - clockWall > 1500 && actx.currentTime === clockAt) audioStale = true;
      if (!actx || audioStale || actx.state === 'closed') freshAudio();
      if (actx.state !== 'running') actx.resume().catch(() => {});
      clockAt = actx.currentTime; clockWall = now;
    } catch (e) { /* no sound */ }
  }
  for (const ev of ['pointerdown', 'touchend', 'keydown']) document.addEventListener(ev, wakeAudio, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && actx && actx.state !== 'running') audioStale = true; });
  if (navigator.mediaDevices && navigator.mediaDevices.addEventListener) navigator.mediaDevices.addEventListener('devicechange', () => { audioStale = true; });
  function tone(freq, at, dur, type, vol) {
    const a = audio(); if (!a) return;
    const t = a.currentTime + at;
    const o = a.createOscillator(), g = a.createGain();
    o.type = type || 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol || 0.1, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(a.destination);
    o.start(t); o.stop(t + dur + 0.02);
  }
  function flick(at, pitch, vol) {
    const a = audio(); if (!a) return;
    const t = a.currentTime + at, len = 0.09;
    const buf = a.createBuffer(1, Math.ceil(a.sampleRate * len), a.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
    const src = a.createBufferSource(); src.buffer = buf;
    const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = pitch; f.Q.value = 0.9;
    const g = a.createGain(); g.gain.value = vol || 0.5;
    src.connect(f).connect(g).connect(a.destination);
    src.start(t);
  }
  const sfx = {
    discard(by) { flick(0, by === 'you' ? 2400 : 1500); tone(by === 'you' ? 196 : 147, 0.01, 0.09, 'sine', 0.12); },
    pickup(n) { for (let i = 0; i < n; i++) flick(i * 0.1, 800 + i * 150, 0.6); },
    sweep() { for (let i = 0; i < 5; i++) flick(0.34 + i * 0.04, 500 - i * 60, 0.5); },
    deal() { for (let i = 0; i < 6; i++) flick(i * 0.055, 1800 + (i % 2) * 500, 0.3); },
    deny() { tone(150, 0, 0.16, 'square', 0.05); },
    reverse() { [330, 440, 587, 440, 330].forEach((f, i) => tone(f, 0.12 + i * 0.07, 0.12, 'triangle', 0.08)); },
    flush() { [392, 494, 587, 784].forEach((f, i) => tone(f, i * 0.07, 0.35, 'triangle', 0.08)); },
    coin() { [0, 0.07, 0.14, 0.21].forEach((t, i) => tone(2093 + (i % 2) * 400, t, 0.06, 'triangle', 0.06)); tone(1568, 0.34, 0.3, 'sine', 0.07); },
    pay() { [1319, 1047, 784].forEach((f, i) => tone(f, i * 0.08, 0.16, 'sine', 0.07)); },
    gem(colour) { const f = colour === 'green' ? 1319 : 1760; tone(f, 0.3, 0.25, 'sine', 0.07); tone(f * 1.5, 0.36, 0.3, 'sine', 0.05); },
    extra() { tone(659, 0.08, 0.1, 'triangle', 0.09); tone(880, 0.17, 0.16, 'triangle', 0.09); },
    mustPick() { tone(330, 0.3, 0.12, 'triangle', 0.09); tone(247, 0.43, 0.2, 'triangle', 0.09); },
    win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.25 + i * 0.11, 0.3, 'triangle', 0.11)); },
    lose() { [392, 330, 262].forEach((f, i) => tone(f, 0.25 + i * 0.17, 0.36, 'sine', 0.11)); },
  };
  for (const type of ['pointerdown', 'keydown']) addEventListener(type, audio, true);

  function renderGems() {
    for (const p of ['you', 'claude']) {
      const el = $('gems-' + p);
      el.textContent = '';
      for (const colour of ['green', 'blue']) {
        const wrap = document.createElement('span');
        wrap.innerHTML = `<i class="gem ${colour}" aria-hidden="true"></i><span class="sr">${colour} gems:</span><b></b>`;
        const b = wrap.querySelector('b');
        b.textContent = gems[p][colour];
        if (bumped === p + colour) b.className = 'bump';
        const whose = p === 'you' ? 'You have' : 'Claude has';
        if (colour === 'green') tip(wrap, `Green gems: ${whose} ${gems[p].green}`, rule(9), 'Uses: 5 gems to skip a pick-up (\u00a710), 10 gems to make the opponent draw 2 cards (\u00a722), 3 gems to build a tower (\u00a726).');
        else tip(wrap, `Blue gems: ${whose} ${gems[p].blue}`, rule(9), rule(11));
        el.appendChild(wrap);
      }
    }
    bumped = '';
  }
  let wheelShow = null;
  // Cards move from one place to the player who takes them: coin flip, pick-up, 2 and jack. Returns the time in ms.
  const boxOf = who => $(who === 'you' ? 'hand' : who === 'claude' ? 'fan' : who === 'deck' ? 'deck' : 'pile').getBoundingClientRect();
  function flyCards(ids, target, fromBox, start = 550, quiet = false, back = false) {
    if (reduced.matches || !fromBox.width || !document.body.animate) return 0;
    const toBox = $(target === 'you' ? 'hand' : 'fan').getBoundingClientRect();
    const sx = fromBox.left + fromBox.width / 2, sy = fromBox.top + fromBox.height / 2;
    const ty = toBox.top + toBox.height / 2 - sy;
    const START = start, STEP = 130, RUN = 700;
    ids.slice().reverse().forEach((id, i) => {
      const el = back ? document.createElement('div') : cardEl(id, 'div');
      el.className = back ? 'cardback fly' : el.className + ' fly';
      el.setAttribute('aria-hidden', 'true');
      el.style.left = sx + 'px';
      el.style.top = sy + 'px';
      document.body.appendChild(el);
      const spread = (i - (ids.length - 1) / 2) * Math.min(46, toBox.width / (ids.length + 1));
      const tx = toBox.left + toBox.width / 2 - sx + spread;
      const rot = (i % 2 ? 9 : -9) + 'deg';
      const a = el.animate([
        { transform: `translate(-50%, -50%) rotate(${rot})`, opacity: 1 },
        { transform: `translate(calc(-50% + ${tx * 0.5}px), calc(-50% + ${ty * 0.5}px)) rotate(0deg) scale(1.18)`, opacity: 1, offset: 0.5 },
        { transform: `translate(calc(-50% + ${tx}px), calc(-50% + ${ty}px)) rotate(0deg) scale(${target === 'you' ? 1 : 0.55})`, opacity: 0.15 },
      ], { duration: RUN, delay: START + i * STEP, easing: 'cubic-bezier(.3,.7,.3,1)', fill: 'both' });
      a.onfinish = a.oncancel = () => el.remove();
      if (!quiet) setTimeout(() => sfx.pickup(1), START + i * STEP);
    });
    return START + (ids.length - 1) * STEP + RUN;
  }
  let wallMsg = '', wallHit = null;
  let forceArm = false;
  let buildAsk = false;
  let marketAsk = false, marketRank = null;
  /* ---------- Intents: the server applies each move ---------- */
  let resultClosed = false, busy = false;
  async function send(intent) {
    if (busy) return;
    busy = true;
    try { await api.intent(intent); } finally { busy = false; }
  }
  const discard = (p, id) => send({ t: 'discard', id });
  const giveCard = id => send({ t: 'give', id });
  const pickUp = () => send({ t: 'pickup' });
  const payGems = () => send({ t: 'pay' });
  const flipCoin = () => send({ t: 'flip' });
  const drawDeck = () => { deckArm = false; send({ t: 'draw' }); };
  const forceDraw = () => { forceArm = false; send({ t: 'force' }); };
  const buildTower = () => { buildAsk = false; send({ t: 'build' }); };
  const kingFlush = (p, suit, rank) => send({ t: 'flush', suit, rank });
  const openMarket = (p, rank) => { marketAsk = false; marketRank = null; send({ t: 'market', rank }); };
  function newGame() { resultClosed = false; api.newGame(); }
  /* ---------- Rendering ---------- */
  // The status shows the newest line, then the three lines before it in smaller text.
  function showStatus() {
    const el = $('status'), log = state.log || [];
    const end = log.length && log[log.length - 1].t === state.status ? log.length - 1 : log.length;
    const prev = log.slice(Math.max(0, end - 3), end).reverse();
    el.textContent = '';
    const main = document.createElement('span');
    main.className = 'status-main';
    main.textContent = state.status;
    el.appendChild(main);
    prev.forEach((e, i) => {
      const li = document.createElement('span');
      li.className = 'status-old';
      li.style.opacity = String(0.8 - i * 0.15);
      li.textContent = e.t;
      el.appendChild(li);
    });
    el.setAttribute('aria-label', `${state.status} Earlier: ${prev.map(e => e.t).join(' ') || 'none'} Show the play history.`);
  }
  function say(text) {
    $('live').textContent = text;
  }

  // Marks for cards with an effect: wild (§8, §13), queen (§14), 2 (§15), king (§16).
  const FX = {
    wild: { rule: 8, key: 'wild', glyph: '\u2605', word: 'wild', say: 'wild' },
    reverse: { rule: 14, key: 'reverse', glyph: '\u21C5', word: 'reverse', say: 'reverses the pile' },
    give: { rule: 15, key: 'give', glyph: '\u2193', word: 'give', say: 'gives the bottom card to the opponent' },
    thief: { rule: 25, key: 'thief', glyph: '\u263E\uFE0E', word: 'steal', say: 'matches any card and takes up to 3 points from the opponent' },
    builder: { rule: 26, key: 'builder', glyph: '\u265C\uFE0E', word: 'build', say: 'matches any card, or builds a tower for 3 green gems' },
    merchant: { rule: 29, key: 'merchant', glyph: '\u2696\uFE0E', word: 'market', say: 'opens a market for one rank' },
    market: { rule: 29, key: 'market', glyph: '+', word: '+1 pt', say: 'market card: 1 point, or 1 card from the deck on a rank match' },
    joker: { rule: 21, key: 'joker', glyph: '\u21BB', word: 'wheel', say: 'matches any card and spins the wheel' },
    pass: { rule: 17, key: 'pass', glyph: '\u21C4', word: 'pass', say: 'the player with more cards gives one card' },
    skip: { rule: 16, key: 'skip', glyph: '\u00D7', word: 'skip', say: 'the opponent misses a turn' },
  };
  function effectsOf(id) {
    const r = rk(id), out = [];
    if (isWild(id)) out.push(FX.wild);
    if (r === 11) out.push(FX.reverse);
    if (r === 1) out.push(FX.give);
    if (isJoker(id)) out.push(FX.joker);
    if (isThief(id)) out.push(FX.thief);
    if (isBuilder(id)) out.push(FX.builder);
    if (isMerchant(id)) out.push(FX.merchant);
    if (id < JOKER && state.markets && state.hands.you.includes(id) && state.markets.you.includes(rk(id))) out.push(FX.market);
    if (r === 10) out.push(FX.pass);
    if (r === 12) out.push(FX.skip);
    return out;
  }

  function cardEl(id, tag) {
    const s = suitOf(id);
    const el = document.createElement(tag);
    el.className = `card s-${s.key}${state && isWild(id) ? ' wild' : ''}`;
    const fx = state ? effectsOf(id) : [];
    if (fx.length) el.dataset.tag = fx.map(f => f.word).join(' \u00b7 ');
    const idx = `<b>${RANKS[rk(id)]}</b><i>${s.glyph}</i>`;
    el.innerHTML = `<span class="idx" aria-hidden="true">${idx}</span><span class="pip" aria-hidden="true">${s.glyph}</span><span class="idx br" aria-hidden="true">${idx}</span>`;
    if (fx.length) el.insertAdjacentHTML('beforeend', `<span class="fx" aria-hidden="true">${fx.map(f => `<i class="f-${f.key}">${f.glyph}</i>`).join('')}</span>`);
    if (state) {
      const lines = fx.map(f => f.key === 'wild' && rk(id) !== 0 ? rule(13) : rule(f.rule));
      if (isThief(id)) lines.push(rule(28));
      if (isSpecial(id)) lines.push(rule(27));
      tip(el, cardName(id), ...(lines.length ? [...new Set(lines)] : ['No special effect. ' + rule(5).split('. ').slice(1, 2).join('') + '.', rule(6)]));
    }
    return el;
  }

  function tips() {
    const { hands, pile } = state;
    for (const p of ['you', 'claude']) {
      const who = p === 'you' ? 'You hold' : 'Claude holds';
      tip($('count-' + p), `${who} ${hands[p].length} ${hands[p].length === 1 ? 'card' : 'cards'}`, rule(1));
      tip($('pill-' + p), state.over ? 'The game is over.' : state.turn === p ? (p === 'you' ? 'It is your turn.' : 'It is the turn of Claude.') : (p === 'you' ? 'You wait for Claude.' : 'Claude waits for you.'), 'Discard a card that matches, pick up, or draw from the deck.');
      tip($('pts-' + p), $('pts-' + p).getAttribute('aria-label'), rule(24));
      tip($('wins-' + p), `Games that ${p === 'you' ? 'you' : 'Claude'} won, all time`, rule(3), rule(4));
    }
    tip($('fan'), `The hand of Claude: ${hands.claude.length} ${hands.claude.length === 1 ? 'card' : 'cards'}, face down`);
    const lbl = id => { const e = $(id); return e ? (e.getAttribute('aria-label') || e.textContent.trim()) : ''; };
    tip($('deck'), lbl('deck'), rule(19));
    tip($('pile'), pile.length ? `Discard pile: ${pile.length} ${pile.length === 1 ? 'card' : 'cards'}` : 'Discard pile: empty', rule(5), rule(6));
    tip($('bottom-card'), 'The bottom card of the discard pile', rule(14), rule(15));
    tip($('pile-count'), 'The counts of the piles, and the wild cards. Click to show the play history.', rule(8));
    tip($('status'), 'The last play, and the 3 plays before it. Click to show the full play history.');
    tip($('btn-pickup'), lbl('btn-pickup'), rule(5), rule(7));
    tip($('btn-pay'), lbl('btn-pay'), rule(10));
    tip($('btn-flip'), 'Coin flip: costs 1 blue gem', rule(11), 'You confirm before the gem is spent.');
    tip($('coin'), 'The result of the last coin flip', rule(11));
    tip($('btn-build'), lbl('btn-build'), rule(26));
    tip($('btn-force'), lbl('btn-force'), rule(22));
    for (const b of $('flush-row').querySelectorAll('button')) tip(b, b.textContent.replace('\u2026', ''), rule(13), 'You confirm and choose the number first.');
    tip($('grave'), lbl('grave'));
    for (const w of ['you', 'claude']) tip($('wall-' + w), lbl('wall-' + w), rule(23));
    for (const e of root.querySelectorAll('.courts [title]')) tip(e, e.getAttribute('title'), e.classList.contains('tower') ? (e.querySelector('.site-card.m') ? rule(29) : rule(26)) : rule(13));
    tip($('btn-sound'), 'Sound: ' + ($('btn-sound').getAttribute('aria-pressed') === 'true' ? 'on' : 'off'), 'Click to change.');
    tip($('btn-four'), 'Four-colour suits: ' + ($('btn-four').getAttribute('aria-pressed') === 'true' ? 'on' : 'off'), 'Diamonds show in blue and clubs in green, so the four suits are easier to tell apart.');
    tip($('btn-new'), 'Start a new game', state.over ? '' : 'When a game is in progress, you confirm first. The game in progress then ends with no winner.');
    tip($('record'), 'Games won, all time', rule(3));
    tip($('meta-ver'), 'The version of the game, the build commit in brackets, and the number of the ruleset', 'Each change raises the version. Each amendment gives a new ruleset.');
  }

  function render() {
    const { hands, pile, turn, over } = state;

    // Seats
    $('count-you').textContent = `${hands.you.length} cards`;
    $('count-claude').textContent = `${hands.claude.length} cards`;
    for (const p of ['you', 'claude']) {
      const pill = $('pill-' + p);
      const on = !over && turn === p;
      pill.className = 'turn-pill ' + (on ? 'on' : 'off');
      pill.textContent = over ? (over === p ? 'Winner' : 'Game over') : (on ? (p === 'you' ? 'Your turn' : 'Claude\u2019s turn') : 'Waits');
      if (over === p) pill.className = 'turn-pill on';
      if (!over && state.give) { pill.className = 'turn-pill ' + (p === 'you' ? 'on' : 'off'); pill.textContent = p === 'you' ? 'Give a card' : 'Waits'; }
    }

    // Opponent fan
    const fan = $('fan');
    fan.textContent = '';
    const n = hands.claude.length;
    fan.style.setProperty('--ov', n > 26 ? (1 - 6.5 / (n - 1)).toFixed(3) : '0.74');
    for (let i = 0; i < n; i++) {
      const b = document.createElement('div');
      b.className = 'cardback';
      b.style.setProperty('--o', ((i - (n - 1) / 2) * Math.min(1, 26 / n)).toFixed(2));
      fan.appendChild(b);
    }

    // Pile
    const pileEl = $('pile');
    pileEl.textContent = '';
    if (!pile.length) {
      const slot = document.createElement('div');
      slot.className = 'slot';
      slot.textContent = 'Discard pile';
      pileEl.appendChild(slot);
    }
    const shown = pile.slice(-9);
    shown.forEach((c, i) => {
      const el = cardEl(c.id, 'div');
      el.style.setProperty('--dx', c.dx + 'px');
      el.style.setProperty('--dy', c.dy + 'px');
      el.style.setProperty('--rot', c.rot + 'deg');
      if (justPlayed && i === shown.length - 1) {
        el.style.setProperty('--from', c.by === 'you' ? '230px' : '-230px');
        el.classList.add('enter');
      }
      pileEl.appendChild(el);
    });
    justPlayed = false;
    pileEl.classList.remove('flip');
    if (pileFlip) { void pileEl.offsetWidth; pileEl.classList.add('flip'); pileFlip = false; }
    const bc = $('bottom-card');
    bc.hidden = pile.length < 2;
    bc.textContent = '';
    if (pile.length >= 2) { bc.appendChild(cardEl(pile[0].id, 'div')); bc.appendChild(document.createTextNode('bottom')); }
    const top = pile[pile.length - 1];
    $('pile-count').textContent = pile.length
      ? `Discard pile: ${pile.length} cards. Top card: ${cardName(top.id)}${isWild(top.id) ? ' (wild)' : ''}.${pile.length >= 2 ? ` Bottom card: ${cardName(pile[0].id)}.` : ''}`
      : 'Discard pile: 0 cards.';
    const asideNote = document.createElement('span');
    asideNote.className = 'wide';
    asideNote.textContent = ` Draw deck: ${state.aside.length} cards.`;
    $('pile-count').append(asideNote, ` Wild: aces${state.wild.map(r => ', ' + RANKS[r] + 's').join('')}.`);
    if (state.removed) $('pile-count').append(` Out of the game: ${state.removed} cards.`);
    showStatus();

    // Hand
    const handEl = $('hand');
    for (const el of [handEl, $('fan')]) { el.classList.remove('swap'); if (handSwap) { void el.offsetWidth; el.classList.add('swap'); } }
    handSwap = false;
    renderWheel();
    const hadFocus = wantFocus || handEl.contains(document.activeElement);
    wantFocus = false;
    handEl.textContent = '';
    const count = hands.you.length;
    handEl.style.setProperty('--cols', Math.max(1, Math.min(count, narrow.matches ? Math.max(12, Math.ceil(count / 2)) : 26)));
    handEl.setAttribute('aria-label', `Your hand, ${count} cards`);
    focusIdx = Math.max(0, Math.min(focusIdx, count - 1));
    const giving = !!state.give && !over;
    const watching = !!(state.seats && state.seats.watching); // an agent plays seat 1, and the user watches
    const locked = !!over || turn !== 'you' || giving || watching;
    handEl.classList.toggle('giving', giving);
    const flushNow = flushSuits('you');
    hands.you.forEach((id, i) => {
      const cell = document.createElement('div');
      cell.className = 'cell';
      const el = cardEl(id, 'button');
      el.type = 'button';
      el.dataset.id = id;
      el.dataset.i = i;
      el.tabIndex = i === focusIdx ? 0 : -1;
      const playable = giving || (!locked && isLegal(id));
      const inFlush = rk(id) >= 10 && flushNow.includes(st(id));
      if (inFlush) el.classList.add('in-flush');
      el.setAttribute('aria-label', cardName(id) + (inFlush ? ', part of a Jack-Queen-King flush' : '') + effectsOf(id).map(f => ', ' + f.say).join('') + (giving ? ', give to Claude' : !locked && !playable ? ', no match' : ''));
      if (!playable) el.setAttribute('aria-disabled', 'true');
      cell.appendChild(el);
      handEl.appendChild(cell);
    });
    if (!count) {
      const p = document.createElement('p');
      p.className = 'hand-empty';
      p.textContent = 'Your hand is empty.';
      handEl.appendChild(p);
    }
    const pickBtn = $('btn-pickup');
    const mustPick = !locked && legalMoves('you').length === 0;
    const pickHadFocus = document.activeElement === pickBtn;
    pickBtn.hidden = !mustPick;
    { const { p, d } = pickCounts(); pickBtn.textContent = d ? `Pick up ${p} pile + 1 deck` : `Pick up the top ${p}`; pickBtn.setAttribute('aria-label', pickWords()); }
    // Jack-Queen-King flush (§13)
    const fRow = $('flush-row'), fPanel = $('flush-panel');
    const fs = locked ? [] : flushSuits('you');
    if (flushAsk !== null && !fs.includes(flushAsk)) { flushAsk = null; flushRank = null; }
    const fFocus = fRow.contains(document.activeElement) ? document.activeElement.dataset.suit : null;
    fRow.hidden = !fs.length;
    fRow.textContent = '';
    for (const su of fs) {
      const bt = document.createElement('button');
      bt.type = 'button'; bt.className = 'btn'; bt.dataset.suit = su;
      bt.textContent = `Set aside J, Q, K of ${SUITS[su].name}\u2026`;
      bt.setAttribute('aria-expanded', String(flushAsk === su));
      fRow.appendChild(bt);
      if (fFocus === String(su)) bt.focus();
    }
    fPanel.hidden = flushAsk === null;
    if (flushAsk !== null) {
      $('flush-title').textContent = `Set aside the Jack, Queen and King of ${SUITS[flushAsk].name}?`;
      const rr = $('flush-ranks');
      const rFocus = rr.contains(document.activeElement) ? document.activeElement.dataset.rank : null;
      rr.textContent = '';
      for (let r = 1; r <= 9; r++) {
        if (state.wild.includes(r)) continue;
        const held = hands.you.filter(c => rk(c) === r).length;
        const bt = document.createElement('button');
        bt.type = 'button'; bt.className = 'btn'; bt.dataset.rank = r;
        bt.setAttribute('aria-pressed', String(flushRank === r));
        bt.setAttribute('aria-label', `${RANKS[r]}. You hold ${held}.`);
        bt.innerHTML = `${RANKS[r]}<small>hold ${held}</small>`;
        rr.appendChild(bt);
        if (rFocus === String(r)) bt.focus();
      }
      const ok = $('btn-flush-ok');
      ok.disabled = flushRank === null;
      ok.textContent = flushRank === null ? 'Choose a number first' : `Set aside and make ${RANKS[flushRank]}s wild`;
    }
    // Blind draw deck (§19)
    const deckEl = $('deck');
    const dn = state.aside.length, dk = Math.min(DRAW_N, dn);
    const canDraw = !locked && dn > 0;
    if (!canDraw) deckArm = false;
    deckEl.setAttribute('aria-disabled', String(!canDraw));
    deckEl.classList.toggle('armed', deckArm);
    deckEl.classList.toggle('empty', !dn);
    $('aside-n').textContent = deckArm ? `Press again to draw ${dk}` : canDraw ? `Draw ${dk} of ${dn}` : `Draw deck: ${dn}`;
    deckEl.setAttribute('aria-label', `Blind draw deck, ${dn} ${dn === 1 ? 'card' : 'cards'}.${canDraw ? (deckArm ? ` Press again to draw ${dk} and end your turn.` : ` Draw ${dk} in place of a discard or a pick-up.`) : ''}`);
    deckEl.classList.remove('shuffle');
    if (deckShuffle) { void deckEl.offsetWidth; deckEl.classList.add('shuffle'); deckShuffle = false; }
    const flipBtn = $('btn-flip');
    const flipHadFocus = document.activeElement === flipBtn;
    const canFlip = !locked && gems.you.blue >= 1 && pile.length > 0;
    if (!canFlip) flipAsk = false;
    flipBtn.hidden = !canFlip;
    flipBtn.setAttribute('aria-expanded', String(flipAsk));
    const ask = $('flip-confirm');
    ask.hidden = !flipAsk;
    if (flipAsk) {
      const h = Math.min(5, pile.length), t = Math.min(2, pile.length);
      const cards = k => `${k} ${k === 1 ? 'card' : 'cards'}`;
      $('flip-heads').textContent = `Claude takes the top ${cards(h)} of the pile.`;
      $('flip-tails').textContent = `you take the top ${cards(t)} of the pile.`;
      $('flip-after').textContent = `Your turn continues after the flip. You then hold ${gems.you.blue - 1} blue ${gems.you.blue - 1 === 1 ? 'gem' : 'gems'}. You cannot undo the flip.`;
    }
    const coin = $('coin');
    coin.hidden = !state.lastFlip;
    coin.textContent = state.lastFlip === 'heads' ? 'Heads' : 'Tails';
    coin.classList.remove('spin');
    if (spinCoin) { void coin.offsetWidth; coin.classList.add('spin'); spinCoin = false; }
    const payBtn = $('btn-pay');
    const payHadFocus = document.activeElement === payBtn;
    const canPay = gems.you.green >= PAY_COST;
    payBtn.hidden = !mustPick;
    payBtn.disabled = !canPay;
    payBtn.classList.toggle('locked', !canPay);
    payBtn.textContent = canPay ? `Pay ${PAY_COST} green gems` : `Not enough gems: ${gems.you.green} of ${PAY_COST}`;
    payBtn.setAttribute('aria-label', canPay ? `Pay ${PAY_COST} green gems` : `Pay ${PAY_COST} green gems, not available. You have ${gems.you.green} green ${gems.you.green === 1 ? 'gem' : 'gems'}.`);
    { const has = !locked && hands.you.some(isBuilder), ok = canBuild('you'), g = gems.you.green, bb = $('btn-build');
      if (!ok) buildAsk = false;
      $('build-row').hidden = !has;
      bb.setAttribute('aria-disabled', String(!ok));
      bb.classList.toggle('locked', !ok);
      bb.setAttribute('aria-expanded', String(buildAsk));
      $('build-confirm').hidden = !buildAsk;
      const why = g < BUILD_COST ? `costs ${BUILD_COST} green gems, you have ${g}` : `uses the builder card and ${BUILD_COST} of your ${g} green gems`;
      bb.innerHTML = `Build a tower<span>${why}</span>`;
      bb.setAttribute('aria-label', `Build a tower, ${why}.${ok ? ' Your turn ends.' : ' Not available.'}`);
      $('build-pay').textContent = `${BUILD_COST} green gems. You then hold ${g - BUILD_COST}.`; }
    { const gv = $('grave'), gone = state.gone || [];
      gv.hidden = !gone.length;
      gv.innerHTML = gone.length ? `<b>Graveyard: ${gone.length}</b>` + gone.map(c => `<i>${RANKS[rk(c)]}${isSpecial(c) ? '' : suitOf(c).glyph}</i>`).join('') : '';
      gv.setAttribute('aria-label', `Graveyard, cards out of the game: ${gone.map(cardName).join(', ')}.`); }
    { if (locked || !hands.you.some(isMerchant)) { marketAsk = false; marketRank = null; }
      $('market-panel').hidden = !marketAsk;
      if (marketAsk) {
        const rr = $('market-ranks');
        rr.textContent = '';
        for (let r = 0; r <= 12; r++) {
          const n = hands.you.filter(c => c < JOKER && rk(c) === r).length;
          const bt = document.createElement('button');
          bt.type = 'button'; bt.className = 'btn'; bt.dataset.rank = r;
          bt.setAttribute('aria-pressed', String(marketRank === r));
          bt.setAttribute('aria-label', `${RANK_NAMES[r]}, you hold ${n}`);
          bt.innerHTML = `${RANKS[r]}<small>${n} held</small>`;
          rr.appendChild(bt);
        }
        const ok = $('btn-market-ok');
        ok.disabled = marketRank === null;
        ok.textContent = marketRank === null ? 'Choose a rank first' : `Open a market for ${RANK_NAMES[marketRank].toLowerCase()}s`;
      } }
    const forceBtn = $('btn-force');
    const forceOk = canForce('you');
    if (!forceOk) forceArm = false;
    $('force-row').hidden = locked;
    forceBtn.setAttribute('aria-disabled', String(!forceOk));
    forceBtn.classList.toggle('locked', !forceOk);
    forceBtn.setAttribute('aria-expanded', String(forceArm));
    $('force-confirm').hidden = !forceArm;
    { const k = Math.min(FORCE_N, state.aside.length) || FORCE_N, g = gems.you.green;
      const cards = `${k} extra ${k === 1 ? 'card' : 'cards'}`;
      const why = !state.aside.length ? 'the draw deck is empty' : g < FORCE_COST ? `costs ${FORCE_COST} green gems, you have ${g}` : `costs ${FORCE_COST} of your ${g} green gems`;
      forceBtn.innerHTML = `Give Claude ${cards}<span>${why}</span>`;
      forceBtn.setAttribute('aria-label', `Give Claude ${cards} from the draw deck, ${why}.${forceOk ? ' Your turn continues.' : ' Not available.'}`);
      $('force-pay').textContent = `${FORCE_COST} green gems. You then hold ${g - FORCE_COST}.`;
      $('force-take').textContent = `${k} ${k === 1 ? 'card' : 'cards'} from the blind draw deck. Claude then holds ${state.hands.claude.length + k} cards.`; }
    if (mustPick && (hadFocus || pickHadFocus || payHadFocus || flipHadFocus)) pickBtn.focus();
    else if ((hadFocus || pickHadFocus || payHadFocus || flipHadFocus) && count && !over) handEl.querySelector(`[data-i="${focusIdx}"]`).focus();

    for (const w of ['you', 'claude']) {
      const el = $('wall-' + w);
      el.hidden = state.wall !== w;
      if (state.wall !== w) continue;
      el.firstElementChild.innerHTML = '<b>Wall: rejects 1 card in 2</b>';
      el.setAttribute('aria-label', `A wall stands in front of ${w === 'you' ? 'your hand' : 'the hand of Claude'}. Each card that would enter the hand has 1 chance in 2 to go to the draw deck. Cards rejected in this game: ${state.walled || 0}.`);
      el.classList.remove('hit');
      if (wallHit === w) { void el.offsetWidth; el.classList.add('hit'); }
    }
    wallHit = null;
    renderCourts();
    renderGems();
    renderResult();
    renderRecord();
    tips();
    names();
  }

  // The engine calls the two seats "You" and "Claude". The server gives the names of the players.
  // This puts the name of the player in seat 2 in place of "Claude" in each text on the table.
  const named = new WeakMap();
  function names() {
    const seats = state.seats || { names: { you: 'You', claude: 'Claude' }, watching: false };
    const foe = seats.names.claude || 'Claude';
    const swap = t => t.replace(/\bClaude\b/g, foe);
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const cur = n.nodeValue, rec = named.get(n);
      const src = rec && rec.out === cur ? rec.src : cur;
      if (!src.includes('Claude')) continue;
      const out = swap(src);
      if (out !== cur) n.nodeValue = out;
      named.set(n, { src, out });
    }
    for (const el of root.querySelectorAll('[data-tip*="Claude"], [aria-label*="Claude"]')) {
      for (const a of ['data-tip', 'aria-label']) { const v = el.getAttribute(a); if (v && foe !== 'Claude' && !v.includes(foe)) el.setAttribute(a, swap(v)); }
    }
    const me = root.querySelectorAll('.seat .name')[1];
    if (me) me.textContent = seats.watching ? `${seats.names.you} (you watch)` : 'You';
    if (seats.watching) $('record').textContent = $('record').textContent.replace('You ', seats.names.you + ' ');
  }

  function trio(suit) {
    const t = document.createElement('div');
    t.className = 'trio';
    for (const r of [10, 11, 12]) t.appendChild(cardEl(suit * 13 + r, 'div'));
    return t;
  }
  function renderCourts() {
    const log = state.flushLog || [];
    for (const p of ['you', 'claude']) {
      const host = $('courts-' + p);
      const mine = log.filter(f => f.by === p);
      const tw = (state.towers && state.towers[p]) || 0;
      const mk = (state.markets && state.markets[p]) || [];
      host.hidden = !mine.length && !tw && !mk.length;
      // A plain text mark in the seat line, so a structure always shows, also when the drawing does not.
      let chips = $('chips-' + p);
      if (!chips) { chips = document.createElement('span'); chips.id = 'chips-' + p; chips.className = 'chips'; $('wins-' + p).after(chips); }
      chips.textContent = '';
      chips.hidden = !tw && !mk.length;
      const whose = p === 'you' ? 'you' : 'Claude';
      if (tw) { const c = document.createElement('span'); c.className = 'chip'; c.textContent = `\u265C\uFE0E ${tw === 1 ? 'Tower' : tw + ' towers'} +${tw}`; tip(c, `${tw === 1 ? 'A tower stands' : tw + ' towers stand'} on the side of ${whose}`, `Each award of points to ${whose} is ${tw} ${tw === 1 ? 'point' : 'points'} higher.`, rule(26), rule(28)); chips.appendChild(c); }
      for (const r of mk) { const c = document.createElement('span'); c.className = 'chip'; c.textContent = `\u2696\uFE0E Market ${RANKS[r]}`; tip(c, `A market for ${RANK_NAMES[r].toLowerCase()}s stands on the side of ${whose}`, rule(29)); chips.appendChild(c); }
      host.textContent = '';
      mk.forEach(r => {
        const t = document.createElement('div');
        t.className = 'court tower';
        t.setAttribute('role', 'listitem');
        t.title = `Market for ${RANK_NAMES[r].toLowerCase()}s: ${p === 'you' ? 'you receive' : 'Claude receives'} 1 extra point for each ${RANK_NAMES[r].toLowerCase()} that is not a rank match. On a rank match, ${p === 'you' ? 'you draw' : 'Claude draws'} 1 card from the deck.`;
        t.setAttribute('aria-label', t.title);
        t.innerHTML = `<span class="site" aria-hidden="true"><span class="site-card m"><i>ME</i><i>\u2696\uFE0E</i></span>${MARKET_SVG}<b class="site-rank">${RANKS[r]}</b></span><b aria-hidden="true">${RANKS[r]}: +1 pt</b>`;
        host.appendChild(t);
      });
      if (tw) {
        const t = document.createElement('div');
        t.className = 'court tower';
        t.setAttribute('role', 'listitem');
        t.title = `${tw === 1 ? 'Tower' : tw + ' towers'}: each award of points to ${p === 'you' ? 'you' : 'Claude'} is ${tw} ${tw === 1 ? 'point' : 'points'} higher.`;
        t.setAttribute('aria-label', t.title);
        t.innerHTML = `<span class="site" aria-hidden="true"><span class="site-card"><i>BU</i><i>\u265C\uFE0E</i></span>${TOWER_SVG}</span>`.repeat(tw) + `<b aria-hidden="true">+${tw} pt</b>`;
        host.appendChild(t);
      }
      mine.forEach(f => {
        const c = document.createElement('div');
        c.className = 'court' + (showFlush && f === log[log.length - 1] ? ' new' : '');
        c.setAttribute('role', 'listitem');
        // Badge: the royalty of one suit (crown on the suit) and the number that is wild.
        c.setAttribute('aria-label', `${p === 'you' ? 'You' : 'Claude'} set aside the Jack-Queen-King flush in ${SUITS[f.suit].name}. ${RANKS[f.rank]}s are wild.`);
        c.title = c.getAttribute('aria-label');
        c.innerHTML = `<span class="court-suit s-${SUITS[f.suit].key}" aria-hidden="true">${CROWN}<i>${SUITS[f.suit].glyph}</i></span><span class="court-rank" aria-hidden="true">${RANKS[f.rank]}</span>`;
        host.appendChild(c);
      });
    }
    if (!showFlush) return;
    const f = showFlush; showFlush = null;
    const show = $('flush-show');
    show.textContent = '';
    show.innerHTML = '<div class="veil"></div>';
    for (let i = 0; i < 12; i++) {
      const sp = document.createElement('i');
      sp.className = 'spark';
      sp.style.setProperty('--a', i * 30 + 'deg');
      sp.style.setProperty('--d', 120 + (i % 3) * 50 + 'px');
      show.appendChild(sp);
    }
    const stage = document.createElement('div');
    stage.className = 'stage';
    stage.style.setProperty('--exit', f.by === 'you' ? '45%' : '-45%');
    stage.innerHTML = CROWN;
    const big = trio(f.suit); big.className = 'big';
    stage.appendChild(big);
    const words = document.createElement('div');
    words.className = 'words';
    words.innerHTML = `<b>Jack-Queen-King flush</b><span>${f.by === 'you' ? 'You make' : 'Claude makes'} the ${RANKS[f.rank]}s wild</span>`;
    stage.appendChild(words);
    show.appendChild(stage);
    show.hidden = false;
    clearTimeout(flushTimer);
    flushTimer = setTimeout(() => { show.hidden = true; show.textContent = ''; }, 2450);
  }

  function renderRecord() {
    const rec = store('amendment.record');
    $('record').textContent = rec && (rec.you || rec.claude)
      ? `Games won: You ${rec.you}, Claude ${rec.claude}`
      : 'No games completed';
    for (const p of ['you', 'claude']) {
      const pt = (state && state.points && state.points[p]) || 0;
      $('pts-' + p).innerHTML = `<b>${pt}</b> ${pt === 1 ? 'pt' : 'pts'}`;
      $('pts-' + p).setAttribute('aria-label', `${pt} ${pt === 1 ? 'point' : 'points'} in this game`);
      const n = (rec && rec[p]) || 0;
      $('wins-' + p).innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 1h8v2h3v2a3 3 0 0 1-3 3h-.4A4 4 0 0 1 9 9.9V12h2.5v2h-7v-2H7V9.9A4 4 0 0 1 4.400 8H4a3 3 0 0 1-3-3V3h3zm0 3.500H2.500V5A1.500 1.500 0 0 0 4 6.500zm8 0v2A1.500 1.500 0 0 0 13.500 5v-.500z"/></svg><b>${n}</b><span class="sr"> ${n === 1 ? 'game' : 'games'} won, all time</span><span aria-hidden="true">${n === 1 ? 'win' : 'wins'}</span>`;
    }
  }

  // The result panel belongs to the shell, because the amendment procedure (§3, §4) is the same for all rulesets.
  function renderResult() {
    const host = $('result-host');
    $('over-row').hidden = !(state.over && resultClosed);
    if (!state.over || resultClosed) { host.textContent = ''; return; }
    if (host.firstChild) return;
    api.result(host, state, {
      again: () => { newGame(); wantFocus = true; },
      close: () => { resultClosed = true; render(); $('btn-again2').focus(); },
    });
  }
  $('btn-again2').addEventListener('click', () => { newGame(); wantFocus = true; render(); });
  $('btn-reopen').addEventListener('click', () => { resultClosed = false; render(); });

  /* ---------- Input ---------- */
  $('hand').addEventListener('click', e => {
    const btn = e.target.closest('button.card');
    if (!btn) return;
    focusIdx = +btn.dataset.i;
    if (state.over) return;
    if (state.give) { wantFocus = true; giveCard(+btn.dataset.id); return; }
    if (state.turn !== 'you') {
      sfx.deny();
      state.status = 'Wait. It is Claude\u2019s turn.';
      state.logged = state.status;
      showStatus();
      say(state.status);
      return;
    }
    if (isMerchant(+btn.dataset.id)) { marketAsk = true; marketRank = null; render(); say($('market-panel').innerText.replace(/\s+/g, ' ')); $('market-ranks').querySelector('button').focus(); return; }
    if (!isLegal(+btn.dataset.id)) {
      sfx.deny();
      const need = legalMoves('you').length ? 'Discard a card of the same suit or the same rank, or an ace.' : 'You have no match. Use the pick-up button.';
      state.status = `The ${cardName(+btn.dataset.id)} does not match the ${cardName(topCard())}. ${need}`;
      state.logged = state.status;
      showStatus();
      say(state.status);
      return;
    }
    wantFocus = true;
    discard('you', +btn.dataset.id);
  });
  $('hand').addEventListener('focusin', e => {
    const btn = e.target.closest('button.card');
    if (!btn) return;
    focusIdx = +btn.dataset.i;
    for (const b of $('hand').querySelectorAll('button.card')) b.tabIndex = b === btn ? 0 : -1;
  });
  $('hand').addEventListener('keydown', e => {
    const count = state.hands.you.length;
    if (!count) return;
    let next = focusIdx;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (focusIdx + 1) % count;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (focusIdx - 1 + count) % count;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = count - 1;
    else return;
    e.preventDefault();
    $('hand').querySelector(`[data-i="${next}"]`).focus();
  });

  $('btn-pickup').addEventListener('click', () => { wantFocus = true; pickUp('you'); });
  $('btn-pay').addEventListener('click', () => { wantFocus = true; payGems('you'); });
  $('market-ranks').addEventListener('click', e => {
    const bt = e.target.closest('button'); if (!bt) return;
    marketRank = +bt.dataset.rank; render();
    $('market-ranks').querySelector(`[data-rank="${marketRank}"]`).focus();
  });
  function closeMarket() { marketAsk = false; marketRank = null; wantFocus = true; render(); }
  $('btn-market-cancel').addEventListener('click', closeMarket);
  $('market-panel').addEventListener('keydown', e => { if (e.key === 'Escape') closeMarket(); });
  $('btn-market-ok').addEventListener('click', () => { if (marketRank === null) return; wantFocus = true; openMarket('you', marketRank); });
  $('btn-build').addEventListener('click', () => {
    if (!canBuild('you')) { sfx.deny(); say($('btn-build').getAttribute('aria-label')); return; }
    buildAsk = !buildAsk;
    render();
    if (buildAsk) { say($('build-confirm').innerText.replace(/\s+/g, ' ')); $('btn-build-cancel').focus(); }
  });
  function closeBuild() { buildAsk = false; render(); if (!$('build-row').hidden) $('btn-build').focus(); }
  $('btn-build-cancel').addEventListener('click', closeBuild);
  $('build-confirm').addEventListener('keydown', e => { if (e.key === 'Escape') closeBuild(); });
  $('btn-build-ok').addEventListener('click', () => { wantFocus = true; buildTower('you'); });
  $('btn-force').addEventListener('click', () => {
    if (!canForce('you')) { sfx.deny(); say($('btn-force').getAttribute('aria-label')); return; }
    forceArm = !forceArm;
    render();
    if (forceArm) { say($('force-confirm').innerText.replace(/\s+/g, ' ')); $('btn-force-cancel').focus(); }
  });
  function closeForce() { forceArm = false; render(); if (!$('force-row').hidden) $('btn-force').focus(); }
  $('btn-force-cancel').addEventListener('click', closeForce);
  $('force-confirm').addEventListener('keydown', e => { if (e.key === 'Escape') closeForce(); });
  $('btn-force-ok').addEventListener('click', () => { forceDraw('you'); $('btn-force').focus(); });
  $('btn-flip').addEventListener('click', () => {
    flipAsk = !flipAsk;
    render();
    if (flipAsk) { say($('flip-confirm').innerText.replace(/\s+/g, ' ')); $('btn-flip-cancel').focus(); }
  });
  $('flush-row').addEventListener('click', e => {
    const bt = e.target.closest('button'); if (!bt) return;
    const su = +bt.dataset.suit;
    flushAsk = flushAsk === su ? null : su; flushRank = null;
    render();
    if (flushAsk !== null) { say($('flush-panel').innerText.replace(/\s+/g, ' ')); $('flush-ranks').querySelector('button').focus(); }
  });
  $('flush-ranks').addEventListener('click', e => {
    const bt = e.target.closest('button'); if (!bt) return;
    flushRank = +bt.dataset.rank; render();
  });
  function closeFlush() { flushAsk = null; flushRank = null; render(); const b = $('flush-row').querySelector('button'); if (b) b.focus(); }
  $('btn-flush-cancel').addEventListener('click', closeFlush);
  $('flush-panel').addEventListener('keydown', e => { if (e.key === 'Escape') closeFlush(); });
  $('btn-flush-ok').addEventListener('click', () => {
    if (flushAsk === null || flushRank === null) return;
    const su = flushAsk, r = flushRank; flushAsk = null; flushRank = null; wantFocus = true;
    kingFlush('you', su, r);
  });
  function closeFlip() { flipAsk = false; render(); if (!$('btn-flip').hidden) $('btn-flip').focus(); }
  $('btn-flip-cancel').addEventListener('click', closeFlip);
  $('flip-confirm').addEventListener('keydown', e => { if (e.key === 'Escape') closeFlip(); });
  $('btn-flip-ok').addEventListener('click', () => { flipAsk = false; wantFocus = true; flipCoin('you'); });

  const btnNew = $('btn-new');
  btnNew.addEventListener('click', () => {
    const inProgress = state && !state.over && state.moves > 0;
    if (inProgress && !confirmNew) {
      btnNew.textContent = 'Confirm: end this game';
      confirmNew = setTimeout(() => { confirmNew = 0; btnNew.textContent = 'New game'; }, 4000);
      return;
    }
    clearTimeout(confirmNew); confirmNew = 0;
    btnNew.textContent = 'New game';
    newGame();
    render();
  });

  const btnSound = $('btn-sound');
  btnSound.setAttribute('aria-pressed', String(soundOn));
  btnSound.addEventListener('click', () => {
    soundOn = !soundOn;
    btnSound.setAttribute('aria-pressed', String(soundOn));
    store('amendment.sound', soundOn);
    if (soundOn) { audio(); sfx.discard('you'); }
  });

  const btnFour = $('btn-four');
  function setFour(on) {
    $('page').classList.toggle('four', on);
    btnFour.setAttribute('aria-pressed', String(on));
  }
  btnFour.addEventListener('click', () => {
    const on = btnFour.getAttribute('aria-pressed') !== 'true';
    setFour(on);
    store('amendment.four', on);
  });
  narrow.addEventListener('change', () => state && render());

  $('deck').addEventListener('click', () => {
    if ($('deck').getAttribute('aria-disabled') === 'true') return;
    clearTimeout(deckArmTimer);
    if (deckArm) { wantFocus = true; drawDeck('you'); return; }
    deckArm = true;
    deckArmTimer = setTimeout(() => { deckArm = false; if (state) render(); }, 4000);
    render();
    $('deck').focus();
    say($('deck').getAttribute('aria-label'));
  });

  /* ---------- Joker wheel ---------- */
  let wheelTimer = 0;
  function renderWheel() {
    if (!wheelShow) return;
    const { k, by } = wheelShow; wheelShow = null;
    const host = $('wheel-show');
    const n = WHEEL.length, step = 360 / n;
    const col = { good: '#1c7439', neutral: '#1b5aa3', bad: '#8a1620' };
    const stops = WHEEL.map((w, i) => `${col[w.kind]} ${i * step}deg ${(i + 1) * step - 1.2}deg, #f6f1e4 ${(i + 1) * step - 1.2}deg ${(i + 1) * step}deg`).join(', ');
    const labels = WHEEL.map((w, i) => `<span style="transform: rotate(${i * step + step / 2}deg)"><b>${w.short}</b></span>`).join('');
    const end = 360 * 4 + (360 - (k * step + step / 2));
    host.innerHTML = `<div class="veil"></div><div class="wheel-stage"><p class="wheel-who">${by === 'you' ? 'You play the joker' : 'Claude plays the joker'}</p><div class="wheel-box"><i class="wheel-pin"></i><div class="wheel" style="--end: ${end}deg; background: conic-gradient(${stops})">${labels}</div></div><p class="wheel-res ${WHEEL[k].kind}"><b>${WHEEL[k].name}</b><span>${WHEEL[k].kind === 'good' ? 'Good for the player of the joker' : WHEEL[k].kind === 'bad' ? 'Bad for the player of the joker' : 'Neutral'}</span></p></div>`;
    host.hidden = false;
    clearTimeout(wheelTimer);
    wheelTimer = setTimeout(() => { host.hidden = true; host.textContent = ''; }, reduced.matches ? 1800 : WHEEL_MS + 300);
    setTimeout(() => { const kind = WHEEL[k].kind; if (kind === 'good') sfx.extra(); else if (kind === 'bad') sfx.deny(); else sfx.reverse(); }, reduced.matches ? 0 : 1900);
  }

  /* ---------- Play history ---------- */
  async function openLog() {
    const list = $('log-list');
    list.textContent = '';
    const log = (await api.log()).slice().reverse();
    $('log-sub').textContent = log.length ? `${log.length} ${log.length === 1 ? 'entry' : 'entries'} in this game. The newest entry is first.` : 'No entries yet.';
    log.forEach((e, i) => {
      const li = document.createElement('li');
      if (i === 0) li.className = 'now';
      const b = document.createElement('b'); b.textContent = log.length - i;
      const sp = document.createElement('span'); sp.textContent = e.t;
      const sm = document.createElement('small');
      sm.textContent = `${e.n ? `Pile: ${e.n}. Top card: ${e.top}.` : 'Pile: 0.'} You: ${e.y} cards. Claude: ${e.c} cards.`;
      li.append(b, sp, sm);
      list.appendChild(li);
    });
    const d = $('log');
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
    d.scrollTop = 0;
  }
  $('status').addEventListener('click', openLog);
  $('pile-count').addEventListener('click', openLog);
  $('log-close').addEventListener('click', () => $('log').close());
  $('log').addEventListener('click', e => { if (e.target === $('log')) $('log').close(); });
  $('meta-ver').textContent = `Version ${VERSION}${api.build ? ` (${api.build})` : ''} \u00b7 Ruleset ${RULESET}`;
  /* ---------- Steps from the server ---------- */
  const setFlag = {
    justPlayed: v => { justPlayed = v; }, pileFlip: v => { pileFlip = v; }, handSwap: v => { handSwap = v; },
    spinCoin: v => { spinCoin = v; }, deckShuffle: v => { deckShuffle = v; }, showFlush: v => { showFlush = v; },
    wheelShow: v => { wheelShow = v; }, wallHit: v => { wallHit = v; }, bumped: v => { bumped = v; },
  };
  function show(step, quiet) {
    if (!quiet && state) for (const f of step.fx || []) {
      if (f.t === 'sfx') { if (sfx[f.n]) sfx[f.n](...(f.a || [])); }
      else if (f.t === 'flags') { for (const k in f.v) if (setFlag[k]) setFlag[k](f.v[k]); }
      else if (f.t === 'hold') holdUntil = Math.max(holdUntil, Date.now() + (f.wheel ? (reduced.matches ? 1800 : WHEEL_MS + 400) : f.ms));
      else if (f.t === 'fly') holdUntil = Math.max(holdUntil, Date.now() + flyCards(f.ids, f.to, boxOf(f.from), f.wheel ? (reduced.matches ? 0 : WHEEL_MS - 300) : f.start, f.quiet, f.back));
    }
    const fresh = !state || state.id !== step.view.id;
    state = step.view;
    gems = state.gems;
    if (fresh) { focusIdx = 0; resultClosed = false; deckArm = false; flipAsk = false; flushAsk = null; deckShuffle = true; }
    say(state.status);
    render();
  }
  // A step of another seat waits for the animations of the step before it, as on a real table.
  const queue = [];
  let pumping = false;
  async function pump() {
    if (pumping) return;
    pumping = true;
    while (queue.length) {
      const s = queue.shift();
      if (s.by !== 'you' && state) await new Promise(r => setTimeout(r, Math.max(reduced.matches ? 350 : 750, holdUntil - Date.now())));
      show(s, false);
    }
    pumping = false;
  }
  setFour(api.prefs.four === true);
  return {
    snapshot(view) { queue.length = 0; show({ view, fx: [] }, true); },
    step(s) { queue.push(s); pump(); },
    prefs(p) {
      soundOn = p.sound !== false;
      btnSound.setAttribute('aria-pressed', String(soundOn));
      setFour(p.four === true);
    },
  };
}
