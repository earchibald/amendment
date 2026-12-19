// Ruleset 33 engine. It runs on the server only. It holds the full game state: both hands and the deck order.
// The server calls create(), apply(), botStep(), legal(), view(), agentView() and resultLine().
// Each call that changes the game returns "fx": a list of effects (sounds, card flights, marks) for the view.
import { VERSION, RULESET, LOSER_GEMS, PAY_COST, WALL_LOSSES, OUT_POINTS, PTS, FORCE_COST, FORCE_N, ASIDE, HANDICAP, DRAW_N, DRAW_AT, SUITS, JOKER, JOKER2, DEAL, THIEF, PLAYERS, THIEF_PTS, isJoker, HELD_PEN, MARKET_SVG, TOWER_SVG, BUILDER, BUILD_COST, isThief, MERCHANT, isBuilder, isMerchant, isSpecial, JOKER_OPEN, rk, st, RANKS, RANK_NAMES, PLAYER_NAME, suitOf, cardName, WHEEL, WHEEL_MS, bindRules } from './core.js';

let fx = [];
let meta = null; // the profile of the user: gems, record, streak, loser
let rngS = 1;
let changed = 0;
// Seeded random numbers (mulberry32). The seed and the list of intents give the same game again.
function rnd() {
  rngS = (rngS + 0x6D2B79F5) | 0;
  let t = Math.imul(rngS ^ (rngS >>> 15), 1 | rngS);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const sfx = new Proxy({}, { get: (_, n) => (...a) => { fx.push({ t: 'sfx', n, a }); } });
const reduced = { matches: false };
const boxOf = who => who;
function flyCards(ids, target, from, start = 550, quiet = false, back = false) {
  if (!ids.length) return 0;
  const wheel = start === WHEEL_MS - 300;
  // A card that moves face down does not show its identity to the view.
  fx.push({ t: 'fly', ids: back ? ids.map(() => -1) : ids.slice(), to: target, from, start: wheel ? 0 : start, wheel, quiet, back });
  return 0;
}
function store(key, value) {
  const k = key.replace('amendment.', '');
  if (value === undefined) {
    if (k === 'loser') return meta.loser === null ? 'none' : meta.loser;
    return meta[k] === undefined ? null : meta[k];
  }
  if (k === 'gems') return; // "gems" is meta.gems, changed in place
  meta[k] = value;
}
function say(text) {
  const add = wallMsg + ptsMsg; wallMsg = ''; ptsMsg = '';
  if (add && text === state.status) state.status += add;
  changed++;
}
function render() {}
const ctx = { get state() { return state; }, get gems() { return gems; } };
const { topCard, matches, isWild, flushSuits, isLegal, legalMoves, turnLine, pickCounts, pickWords, canForce, canBuild } = bindRules(ctx);

let ptsMsg = '';
function addPts(player, n, why) {
  if (!state.points) state.points = { you: 0, claude: 0 };
  n += (state.towers && state.towers[player]) || 0; // §26: each tower adds 1 point to each award
  state.points[player] += n;
  ptsMsg += ` ${player === 'you' ? 'You receive' : 'Claude receives'} ${n} ${n === 1 ? 'point' : 'points'} for ${why}.`;
}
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
let flushAsk = null;
let flushRank = null;

function award(player, colour) {
  gems[player][colour]++;
  store('amendment.gems', gems);
  bumped = player + colour;
  sfx.gem(colour);
}
/* ---------- Game logic ---------- */
function newGame() {
  const deck = Array.from({ length: MERCHANT + PLAYERS }, (_, i) => i); // §2: 52 cards, two jokers, and one thief, one builder and one merchant for each player
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  const sort = a => a.sort((x, y) => x - y);
  const first = rnd() < 0.5 ? 'you' : 'claude';
  // §18: the loser of the last game starts with 3 cards fewer. The user lost game 18, the game before this rule.
  const stored = store('amendment.loser');
  const short = stored === 'none' ? null : stored === 'claude' ? 'claude' : 'you';
  const size = { you: short === 'you' ? DEAL - HANDICAP : DEAL, claude: short === 'claude' ? DEAL - HANDICAP : DEAL };
  const cut = deck.length - size.you - size.claude;
  const streak = store('amendment.streak');
  const wall = streak && streak.n >= WALL_LOSSES ? streak.who : null;
  const wallNote = wall === 'you' ? `You lost ${WALL_LOSSES} games in a row, so a wall stands in front of your hand in this game. ` : wall === 'claude' ? `Claude lost ${WALL_LOSSES} games in a row, so a wall stands in front of its hand in this game. ` : '';
  const shortNote = wallNote + (short === 'you' ? `You lost the last game, so you start with ${size.you} cards. ` : short === 'claude' ? `Claude lost the last game, so it starts with ${size.claude} cards. ` : '');
  state = {
    v: 2,
    rs: RULESET,
    aside: deck.slice(0, cut),
    hands: { you: sort(deck.slice(cut, cut + size.you)), claude: sort(deck.slice(cut + size.you)) },
    short: short,
    easy: short === 'you', // T34: after a Claude win, Claude plays with less skill
    gone: [],
    youKnown: [],
    pile: [],
    turn: first,
    first,
    over: null,
    moves: 0,
    pickups: 0,
    pays: 0,
    forces: 0,
    flips: 0,
    flushes: 0,
    wild: [],
    flushLog: [],
    reversals: 0,
    gifts: 0,
    skips: 0,
    jacks: 0,
    draws: 0,
    jokerIn: true,
    wall, walled: 0,
    points: { you: 0, claude: 0 },
    towers: { you: 0, claude: 0 }, builds: 0,
    markets: { you: [], claude: [] },
    jokerPlayed: false,
    give: false,
    memSeed: Math.floor(rnd() * 1e9),
    lastFlip: null,
    removed: 0,
    counted: false,
    draft: '',
    sent: false,
    status: first === 'you'
      ? `${shortNote}The coin flip selects you. Discard any card to start.`
      : `${shortNote}The coin flip selects Claude. Claude discards first.`,
  };
  focusIdx = 0;
  seen = new Set();
  deckShuffle = true;
  deckArm = false;
  say(state.status);
  sfx.deal();
}
let wheelShow = null;
function deckTo(player, n) {
  const t = wallFilter(player, state.aside.splice(0, n));
  if (!t.length) return t;
  state.hands[player].push(...t);
  state.hands[player].sort((x, y) => x - y);
  holdUntil = Math.max(holdUntil, Date.now() + flyCards(t, player, boxOf('deck'), reduced.matches ? 0 : WHEEL_MS - 300, false, player === 'claude'));
  return t;
}
function spinWheel(player, k) {
  const other = player === 'you' ? 'claude' : 'you';
  const P = player === 'you' ? 'You' : 'Claude', O = other === 'you' ? 'You' : 'Claude';
  const cards = n => `${n} ${n === 1 ? 'card' : 'cards'}`;
  const drew = (who, t) => !t.length ? `The deck is empty, so ${who === 'you' ? 'you draw' : 'Claude draws'} no card.` : who === 'you' ? `You draw ${cards(t.length)} from the deck: ${t.map(cardName).join(', ')}.` : `Claude draws ${cards(t.length)} from the deck.`;
  let text = '', skip = false;
  if (k === 0) text = drew(other, deckTo(other, 3));
  else if (k === 1) {
    const mine = state.hands.you; state.hands.you = state.hands.claude; state.hands.claude = mine;
    state.youKnown = state.hands.you.slice(); // Claude held these cards, so it knows them
    handSwap = true;
    text = `The players swap hands. You now hold ${cards(state.hands.you.length)}, and Claude holds ${state.hands.claude.length}.`;
  } else if (k === 2) {
    const h = state.hands[player], n = Math.min(2, h.length - 1), given = [];
    for (let i = 0; i < n; i++) { const c = h[Math.floor(rnd() * h.length)]; moveCard(player, other, c); given.push(c); }
    if (given.length) holdUntil = Math.max(holdUntil, Date.now() + flyCards(given, other, boxOf(player), reduced.matches ? 0 : WHEEL_MS - 300, true));
    text = given.length ? `${O} ${other === 'you' ? 'take' : 'takes'} ${cards(given.length)} at random from ${player === 'you' ? 'your hand' : 'the hand of Claude'}: ${given.map(cardName).join(', ')}.` : `${P} ${player === 'you' ? 'hold' : 'holds'} one card only, so no card moves.`;
  } else if (k === 3) { addPts(player, PTS.wheelEach, 'the wheel'); addPts(other, PTS.wheelEach, 'the wheel');
  } else if (k === 4) skip = true;
  else if (k === 5) text = drew(player, deckTo(player, 3));
  else if (k === 6) addPts(player, PTS.wheel, 'the wheel');
  else { const a = deckTo(player, 1), b = deckTo(other, 1); text = `${drew(player, a)} ${drew(other, b)}`; }
  state.wheels = (state.wheels || 0) + 1;
  wheelShow = { k, by: player };
  fx.push({ t: 'hold', wheel: true });
  sfx.coin();
  return { text, skip };
}
function pickUp(player) {
  if (state.over || state.give || state.turn !== player || legalMoves(player).length) return;
  const cnt = pickCounts();
  const taken = wallFilter(player, cnt.p ? state.pile.splice(-cnt.p).map(c => c.id) : []);
  const blind = wallFilter(player, cnt.d ? state.aside.splice(0, 1) : []);
  const gone = state.pile.length;
  state.returned = (state.returned || 0) + gone;
  if (gone) addToDeck(state.pile.map(c => c.id)); // §7: the rest of the pile goes to the draw deck
  state.pile.length = 0;
  if (player === 'you') state.youKnown.push(...taken);
  state.hands[player].push(...taken, ...blind);
  state.hands[player].sort((x, y) => x - y);
  state.pickups++;
  sfx.pickup(taken.length + blind.length);
  holdUntil = Math.max(holdUntil, Date.now() + flyCards(taken, player, boxOf('pile'), 0, true));
  if (blind.length) holdUntil = Math.max(holdUntil, Date.now() + flyCards(blind, player, boxOf('deck'), 260, true, player === 'claude'));
  if (gone) sfx.sweep();
  state.turn = player === 'you' ? 'claude' : 'you';
  const who = player === 'you' ? 'You pick up' : 'Claude has no match. Claude picks up';
  const pileWords = taken.length ? `${taken.length} ${taken.length === 1 ? 'card' : 'cards'} from the pile: ${taken.map(cardName).join(', ')}` : 'no card from the pile';
  const deckWords = blind.length ? (player === 'you' ? `, and 1 card from the deck: ${cardName(blind[0])}` : ', and 1 card from the deck') : '';
  state.status = `${who} ${pileWords}${deckWords}. ${gone ? `The other ${gone} ${gone === 1 ? 'card goes' : 'cards go'} to the draw deck. ` : ''}${turnLine()}`;
  say(state.status);
  render();
}

function payGems(player) {
  if (state.over || state.give || state.turn !== player || legalMoves(player).length || gems[player].green < PAY_COST) return;
  gems[player].green -= PAY_COST;
  store('amendment.gems', gems);
  bumped = player + 'green';
  state.pays++;
  sfx.pay();
  state.turn = player === 'you' ? 'claude' : 'you';
  const who = player === 'you' ? 'You pay' : 'Claude has no match. Claude pays';
  state.status = `${who} ${PAY_COST} green gems and ${player === 'you' ? 'take' : 'takes'} no cards. ${turnLine()}`;
  if (state.turn === 'you' && !legalMoves('you').length) sfx.mustPick();
  say(state.status);
  render();
}

function flipCoin(player) {
  if (state.over || state.give || state.turn !== player || gems[player].blue < 1 || !state.pile.length) return;
  gems[player].blue--;
  store('amendment.gems', gems);
  bumped = player + 'blue';
  const heads = rnd() < 0.5;
  const other = player === 'you' ? 'claude' : 'you';
  const target = heads ? other : player;
  const fromBox = 'pile';
  const taken = wallFilter(target, state.pile.splice(-(heads ? 5 : 2)).map(c => c.id));
  if (heads) addPts(player, PTS.heads, 'heads'); else addPts(other, PTS.tails, 'tails');
  state.hands[target].push(...taken);
  state.hands[target].sort((x, y) => x - y);
  if (target === 'you') state.youKnown.push(...taken);
  state.flips++;
  state.lastFlip = heads ? 'heads' : 'tails';
  spinCoin = true;
  sfx.coin();
  const who = player === 'you' ? 'You spend a blue gem.' : 'Claude spends a blue gem.';
  const gets = `${target === 'you' ? 'You take' : 'Claude takes'} ${taken.length} ${taken.length === 1 ? 'card' : 'cards'} from the pile: ${taken.map(cardName).join(', ')}.`;
  state.status = `${who} The coin shows ${state.lastFlip}. ${gets} ${turnLine()}`;
  say(state.status);
  holdUntil = Math.max(holdUntil, Date.now() + flyCards(taken, target, fromBox));
  render();
}
// §19: the blind draw deck. A player may draw 4 cards in place of a discard or a pick-up.
// §23: the wall rejects each incoming card with 1 chance in 2. A rejected card goes to the draw deck.
let wallMsg = '', wallHit = null;
function wallFilter(player, ids) {
  if (!state.wall || state.wall !== player || !ids.length) return ids;
  const kept = [], out = [];
  for (const c of ids) (rnd() < 0.5 ? out : kept).push(c);
  if (out.length) {
    addToDeck(out);
    state.walled = (state.walled || 0) + out.length;
    wallHit = player;
    wallMsg += ` ${player === 'you' ? 'Your wall' : 'The wall of Claude'} rejects ${out.length} ${out.length === 1 ? 'card' : 'cards'} on the way. ${out.length === 1 ? 'It goes' : 'They go'} to the draw deck.`;
  }
  return kept;
}
function addToDeck(ids) {
  state.aside.push(...ids);
  for (let i = state.aside.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [state.aside[i], state.aside[j]] = [state.aside[j], state.aside[i]]; }
  deckShuffle = true;
}
// §22: pay 10 green gems, the opponent draws 2 cards from the deck, the turn continues.
let forceArm = false;
function forceDraw(player) {
  if (!canForce(player)) return;
  const other = player === 'you' ? 'claude' : 'you';
  gems[player].green -= FORCE_COST;
  store('amendment.gems', gems);
  bumped = player + 'green';
  const taken = wallFilter(other, state.aside.splice(0, FORCE_N));
  holdUntil = Math.max(holdUntil, Date.now() + flyCards(taken, other, boxOf('deck'), 0, true, other === 'claude'));
  state.hands[other].push(...taken);
  state.hands[other].sort((x, y) => x - y);
  state.forces = (state.forces || 0) + 1;
  forceArm = false;
  sfx.pay();
  const n = `${taken.length} ${taken.length === 1 ? 'card' : 'cards'}`;
  state.status = `${player === 'you' ? `You pay ${FORCE_COST} green gems. Claude draws ${n} from the draw deck.` : `Claude pays ${FORCE_COST} green gems. You draw ${n} from the draw deck: ${taken.map(cardName).join(', ')}.`} ${turnLine()}`;
  say(state.status);
  render();
}
// §26: pay 3 green gems and consume a builder to build a tower. The builder goes to the graveyard.
let buildAsk = false;
function buildTower(player) {
  if (!canBuild(player)) return;
  const id = state.hands[player].find(isBuilder);
  state.hands[player] = state.hands[player].filter(c => c !== id);
  if (player === 'you') state.youKnown = state.youKnown.filter(c => c !== id);
  gems[player].green -= BUILD_COST;
  store('amendment.gems', gems);
  bumped = player + 'green';
  state.gone.push(id);
  state.removed++;
  if (!state.towers) state.towers = { you: 0, claude: 0 };
  state.towers[player]++;
  state.builds = (state.builds || 0) + 1;
  buildAsk = false;
  sfx.flush();
  const lead = `${player === 'you' ? 'You pay' : 'Claude pays'} ${BUILD_COST} green gems and ${player === 'you' ? 'build' : 'builds'} a tower. The builder goes to the graveyard. Each award of points to ${player === 'you' ? 'you' : 'Claude'} is now ${state.towers[player]} ${state.towers[player] === 1 ? 'point' : 'points'} higher.`;
  if (!state.hands[player].length) finish(player, lead);
  else {
    state.turn = player === 'you' ? 'claude' : 'you';
    state.status = `${lead} ${turnLine()}`;
    if (state.turn === 'you' && !legalMoves('you').length) sfx.mustPick();
  }
  say(state.status);
  render();
}
function drawDeck(player) {
  if (state.over || state.give || state.turn !== player || !state.aside.length) return;
  const taken = wallFilter(player, state.aside.splice(0, DRAW_N));
  holdUntil = Math.max(holdUntil, Date.now() + flyCards(taken, player, boxOf('deck'), 0, true, player === 'claude'));
  state.hands[player].push(...taken);
  state.hands[player].sort((x, y) => x - y);
  state.draws++;
  deckArm = false;
  sfx.pickup(taken.length);
  state.turn = player === 'you' ? 'claude' : 'you';
  const n = `${taken.length} ${taken.length === 1 ? 'card' : 'cards'}`;
  state.status = `${player === 'you' ? `You draw ${n} from the draw deck: ${taken.map(cardName).join(', ')}.` : `Claude draws ${n} from the draw deck.`} ${turnLine()}`;
  if (state.turn === 'you' && !legalMoves('you').length) sfx.mustPick();
  say(state.status);
  render();
}

function finish(out, lead) {
  // §24: points decide the winner. The only award now is for the first player with no cards.
  if (!state.points) state.points = { you: 0, claude: 0 };
  let penNote = '';
  if (!state.counted) {
    state.points[out] += OUT_POINTS;
    // §27: the player who still holds cards loses 2 points for each joker, thief or builder in hand.
    const held = out === 'you' ? 'claude' : 'you';
    const k = state.hands[held].filter(c => isSpecial(c) && !isMerchant(c)).length;
    const pen = Math.min(HELD_PEN * k, state.points[held]);
    state.points[held] -= pen;
    state.heldPen = pen;
    if (k) penNote = ` ${held === 'you' ? 'You still hold' : 'Claude still holds'} ${k} special ${k === 1 ? 'card' : 'cards'} and ${held === 'you' ? 'lose' : 'loses'} ${pen} ${pen === 1 ? 'point' : 'points'}.`;
  }
  const pts = state.points;
  const player = pts.you === pts.claude ? out : pts.you > pts.claude ? 'you' : 'claude';
  state.over = player;
  state.out = out;
  if (player === 'you') sfx.win(); else sfx.lose();
  const score = `Points: You ${pts.you}, Claude ${pts.claude}.`;
  state.status = `${lead} ${out === 'you' ? 'You have no cards and receive' : 'Claude has no cards and receives'} ${OUT_POINTS} points.${penNote} ${score} ${player === 'you' ? 'You win and receive a blue gem.' : 'Claude wins and receives a blue gem.'}`;
  if (!state.counted) {
    state.counted = true;
    const rec = store('amendment.record') || { you: 0, claude: 0 };
    rec[player]++;
    store('amendment.record', rec);
    award(player, 'blue');
    const loser = player === 'you' ? 'claude' : 'you';
    const prior = store('amendment.streak') || { who: store('amendment.loser') === 'claude' ? 'claude' : 'you', n: 1 };
    store('amendment.streak', state.wall ? { who: loser, n: loser === state.wall ? 0 : 1 } : { who: loser, n: prior.who === loser ? prior.n + 1 : 1 });
    store('amendment.loser', loser);
    gems[loser].green += LOSER_GEMS;
    store('amendment.gems', gems);
    state.status += loser === 'you' ? ` You receive ${LOSER_GEMS} green gems as the loser.` : ` Claude receives ${LOSER_GEMS} green gems as the loser.`;
  }
}

function kingFlush(player, suit, rank) {
  if (state.over || state.give || state.turn !== player || !flushSuits(player).includes(suit)) return;
  if (!(rank >= 1 && rank <= 9) || state.wild.includes(rank)) return;
  const ids = [10, 11, 12].map(r => suit * 13 + r);
  state.hands[player] = state.hands[player].filter(c => !ids.includes(c));
  if (player === 'you') state.youKnown = state.youKnown.filter(c => !ids.includes(c));
  state.gone.push(...ids);
  state.removed += 3;
  state.wild.push(rank);
  state.flushes++;
  state.flushLog.push({ by: player, suit, rank });
  showFlush = { by: player, suit, rank };
  fx.push({ t: 'hold', ms: 2500 });
  sfx.flush();
  addPts(player, PTS.flush, 'the flush');
  const lead = `${player === 'you' ? 'You set' : 'Claude sets'} aside a Jack-Queen-King flush in ${SUITS[suit].name}. The ${RANKS[rank]}s are now wild.`;
  if (!state.hands[player].length) finish(player, lead);
  else {
    state.turn = player === 'you' ? 'claude' : 'you';
    state.status = `${lead} ${turnLine()}`;
    if (state.turn === 'you' && !legalMoves('you').length) sfx.mustPick();
  }
  say(state.status);
  render();
}

// §17: a jack makes the player with more cards give one card to the other player.
function moveCard(from, to, id) {
  const h = state.hands[from];
  h.splice(h.indexOf(id), 1);
  if (from === 'you') state.youKnown = state.youKnown.filter(c => c !== id);
  if (!wallFilter(to, [id]).length) return;
  state.hands[to].push(id);
  state.hands[to].sort((x, y) => x - y);
  if (to === 'you') state.youKnown.push(id); else state.youKnown = state.youKnown.filter(c => c !== id);
}
function claudeGift() {
  // Claude gives the card that is least useful to it: not wild, no effect, few partners in its hand.
  const h = state.hands.claude;
  let best = h[0], low = Infinity;
  for (const c of h) {
    const v = (isWild(c) ? 100 : 0) + ([1, 11, 12].includes(rk(c)) ? 6 : 0) + h.filter(o => o !== c && matches(o, c)).length + rnd();
    if (v < low) { low = v; best = c; }
  }
  return best;
}
function giveCard(id) {
  if (!state.give || state.over || !state.hands.you.includes(id)) return;
  holdUntil = Math.max(holdUntil, Date.now() + flyCards([id], 'claude', boxOf('you'), 0, true));
  moveCard('you', 'claude', id);
  state.give = false;
  state.jacks++;
  sfx.pickup(1);
  state.status = `You give the ${cardName(id)} to Claude. ${turnLine()}`;
  if (state.turn === 'you' && !legalMoves('you').length) sfx.mustPick();
  say(state.status);
  render();
}

// §29: the merchant opens a market for one rank. The card goes to the graveyard and the market stands on it.
let marketAsk = false, marketRank = null;
function openMarket(player, rank) {
  if (state.over || state.give || state.turn !== player || !(rank >= 0 && rank <= 12)) return;
  const id = state.hands[player].find(isMerchant);
  if (id === undefined) return;
  state.hands[player] = state.hands[player].filter(c => c !== id);
  if (player === 'you') state.youKnown = state.youKnown.filter(c => c !== id);
  state.gone.push(id);
  state.removed++;
  if (!state.markets) state.markets = { you: [], claude: [] };
  state.markets[player].push(rank);
  marketAsk = false; marketRank = null;
  sfx.flush();
  const lead = `${player === 'you' ? 'You play' : 'Claude plays'} the merchant and ${player === 'you' ? 'open' : 'opens'} a market for ${RANK_NAMES[rank].toLowerCase()}s. The merchant goes to the graveyard.`;
  if (!state.hands[player].length) finish(player, lead);
  else {
    state.turn = player === 'you' ? 'claude' : 'you';
    state.status = `${lead} ${turnLine()}`;
    if (state.turn === 'you' && !legalMoves('you').length) sfx.mustPick();
  }
  say(state.status);
  render();
}
function discard(player, id) {
  if (isMerchant(id)) return;
  if (state.over || state.give || state.turn !== player || !isLegal(id)) return;
  const prev = topCard();
  const hand = state.hands[player];
  const at = hand.indexOf(id);
  if (at < 0) return;
  hand.splice(at, 1);
  if (player === 'you') state.youKnown = state.youKnown.filter(c => c !== id);
  state.pile.push({
    id, by: player,
    rot: Math.round(rnd() * 36 - 18),
    dx: Math.round(rnd() * 44 - 22),
    dy: Math.round(rnd() * 20 - 10),
  });
  state.moves++;
  justPlayed = true;
  sfx.discard(player);
  let reversed = '';
  if (rk(id) === 11 && state.pile.length >= 2 && hand.length) {
    state.pile.reverse();
    state.reversals++;
    justPlayed = false;
    pileFlip = true;
    sfx.reverse();
    addPts(player, PTS.reverse, 'the reversal');
    reversed = ` The pile reverses. The top card is now the ${cardName(topCard())}.`;
  }
  if (rk(id) === 1 && state.pile.length >= 2 && hand.length) {
    const other = player === 'you' ? 'claude' : 'you';
    const given = state.pile.shift().id;
    if (wallFilter(other, [given]).length) {
      state.hands[other].push(given);
      state.hands[other].sort((x, y) => x - y);
      if (other === 'you') state.youKnown.push(given);
    }
    state.gifts++;
    addPts(player, PTS.push, 'the bottom card');
    sfx.pickup(1);
    holdUntil = Math.max(holdUntil, Date.now() + flyCards([given], other, boxOf('pile'), 300, true));
    reversed = ` ${other === 'you' ? 'You take' : 'Claude takes'} the bottom card, the ${cardName(given)}.`;
  }
  if (rk(id) === 10 && hand.length) {
    const other = player === 'you' ? 'claude' : 'you';
    const a = hand.length, b = state.hands[other].length;
    if (a === b) reversed = ' The hands are equal, so the jack has no effect.';
    else if ((a > b ? player : other) === 'claude') {
      const g = claudeGift();
      moveCard('claude', 'you', g);
      state.jacks++;
      sfx.pickup(1);
      holdUntil = Math.max(holdUntil, Date.now() + flyCards([g], 'you', boxOf('claude'), 300, true));
      reversed = ` Claude holds more cards and gives you the ${cardName(g)}.`;
    } else state.give = true;
  }
  let jokerNote = '';
  let wheelSkip = false;
  if (isThief(id)) {
    // §25: the thief takes up to 3 points from the opponent.
    const other = player === 'you' ? 'claude' : 'you';
    state.thefts = (state.thefts || 0) + 1;
    sfx.pay();
    if (state.towers && state.towers[other] > 0) {
      // §28: a tower takes the thief. The tower falls and the thief takes no points.
      state.towers[other]--;
      state.razed = (state.razed || 0) + 1;
      jokerNote = ` The thief knocks down a tower of ${other === 'you' ? 'yours' : 'Claude'} and takes no points.`;
    } else {
      const n = Math.min(THIEF_PTS, state.points[other]);
      state.points[other] -= n; state.points[player] += n;
      jokerNote = n ? ` The thief takes ${n} ${n === 1 ? 'point' : 'points'} from ${other === 'you' ? 'you' : 'Claude'}.` : ` ${other === 'you' ? 'You have' : 'Claude has'} no points, so the thief takes nothing.`;
    }
    if (hand.length) jokerNote += ' Any card can follow the thief.';
  }
  if (isBuilder(id) && hand.length) jokerNote = ' You did not pay, so no tower stands. Any card can follow the builder.'.replace('You', player === 'you' ? 'You' : 'Claude');
  if (isJoker(id)) {
    state.jokerPlayed = true;
    if (hand.length) {
      const k = Math.floor(rnd() * WHEEL.length);
      const res = spinWheel(player, k);
      wheelSkip = res.skip;
      jokerNote = ` The wheel stops on \u201c${WHEEL[k].name}\u201d.${res.text ? ' ' + res.text : ''}${isJoker(topCard()) ? ' Any card can follow the joker.' : ''}`;
    } else jokerNote = '';
  }
  // §29: a market card gives 1 point, or 1 card from the deck on a rank match.
  if (id < JOKER && state.markets) for (const mr of state.markets[player]) {
    if (mr !== rk(id)) continue;
    if (prev !== null && rk(prev) === rk(id)) {
      const t = wallFilter(player, state.aside.splice(0, 1));
      state.hands[player].push(...t);
      state.hands[player].sort((x, y) => x - y);
      if (t.length) holdUntil = Math.max(holdUntil, Date.now() + flyCards(t, player, boxOf('deck'), 300, true, player === 'claude'));
      jokerNote += t.length ? ` Rank match on a market card: ${player === 'you' ? `you draw the ${cardName(t[0])}` : 'Claude draws 1 card'} from the deck.` : ` Rank match on a market card, but ${player === 'you' ? 'you draw' : 'Claude draws'} no card.`;
    } else addPts(player, 1, 'the market');
  }
  const left = state.hands[player].length;
  const who = player === 'you' ? 'You discard' : 'Claude discards';
  if (left === 0) {
    finish(player, `${who} the ${cardName(id)}.`);
  } else if (state.moves >= DRAW_AT) {
    state.over = 'draw';
    state.give = false;
    state.status = `${who} the ${cardName(id)}. The game reaches ${DRAW_AT} discards and ends as a draw.`;
  } else {
    const extra = prev !== null && rk(prev) === rk(id) && !isThief(id) && !isBuilder(id);
    const skip = !extra && (rk(id) === 12 || wheelSkip); // §16 and the wheel: the opponent misses a turn
    if (!extra && !skip) state.turn = player === 'you' ? 'claude' : 'you';
    let next = turnLine();
    if (skip) {
      state.skips++;
      if (rk(id) === 12) addPts(player, PTS.skip, 'the missed turn');
      sfx.extra();
      if (player === 'claude') next = 'You miss a turn. Claude plays again.';
      else if (legalMoves('you').length) next = 'Claude misses a turn. Play again.';
      else next = `Claude misses a turn. You play again, but you have no match. ${pickWords()}${gems.you.green >= PAY_COST ? `, or pay ${PAY_COST} green gems` : ''}.`;
    }
    if (extra) {
      sfx.extra();
      award(player, 'green');
      if (player === 'claude') next = 'Rank match. Claude receives a green gem and takes another turn.';
      else if (legalMoves('you').length) next = 'Rank match. You receive a green gem. Take another turn.';
      else next = `Rank match. You receive a green gem and another turn, but you have no match. ${pickWords()}.`;
    }
    state.status = `${who} the ${cardName(id)}.${reversed}${jokerNote} ${next}`;
    if (state.give) state.status = `${who} the ${cardName(id)}. ${extra ? `Rank match. ${player === 'you' ? 'You receive' : 'Claude receives'} a green gem. ` : ''}${jokerNote ? jokerNote.trim() + ' ' : ''}You hold more cards. Choose a card in your hand to give to Claude.`;
    else if (state.turn === 'you' && !legalMoves('you').length) sfx.mustPick();
  }
  say(state.status);
  render();
}

// The built-in opponent. It makes one move for the seat 'claude'.
function scheduleClaude() {
  if (!state || state.over || state.give || state.turn !== 'claude') return;
  {
    // Claude spends a blue gem when you are near the end and the pile can give you 5 cards.
    if (gems.claude.blue >= 1 && state.pile.length >= 5 && state.hands.you.length <= 5) { flipCoin('claude'); return; }
    if (state.hands.claude.some(isMerchant)) { // §29: Claude opens a market for the rank that it holds most
      let best = 0, bestN = -1;
      for (let r = 0; r <= 12; r++) { const n = state.hands.claude.filter(c => c < JOKER && rk(c) === r).length; if (n > bestN) { bestN = n; best = r; } }
      openMarket('claude', best); return;
    }
    if (canBuild('claude')) { buildTower('claude'); return; } // §26: Claude builds when it can pay
    // Claude always sets aside a Jack-Queen-King flush. It makes wild the number it holds most.
    const fs = flushSuits('claude');
    if (fs.length) {
      let best = 0, bestN = -1;
      for (let r = 1; r <= 9; r++) {
        if (state.wild.includes(r)) continue;
        const n = state.hands.claude.filter(c => rk(c) === r).length;
        if (n > bestN) { bestN = n; best = r; }
      }
      if (best) { kingFlush('claude', fs[0], best); return; }
    }
    // §22: Claude makes you draw when you are near the end and it has gems to spare.
    if (canForce('claude') && state.hands.you.length <= 4 && gems.claude.green >= FORCE_COST + PAY_COST) { forceDraw('claude'); return; }
    const legal = legalMoves('claude');
    if (!legal.length) {
      // Claude pays in place of a pick-up only when its hand is small.
      if (gems.claude.green >= PAY_COST && state.hands.claude.length <= 8) payGems('claude');
      else if (state.aside.length && (state.aside.length <= 2 || rnd() < 0.2)) drawDeck('claude'); // fewer cards than a pick-up, or a guess
      else pickUp('claude');
      return;
    }
    // A repeated position means a cycle. Claude then discards at random to break it.
    const key = state.hands.claude.join() + '|' + topCard() + '|' + state.hands.you.length + '|' + state.pile.length;
    if (seen.has(key)) { discard('claude', legal[Math.floor(rnd() * legal.length)]); return; }
    seen.add(key);
    // Claude plays like a person who does not count cards. It knows its own hand, the top
    // and bottom cards and the last few discards. It remembers only some of the older cards
    // and some of the cards you picked up. One move in eight is a plain guess.
    if (rnd() < (state.easy ? 1 / 3 : 0.125)) { discard('claude', legal[Math.floor(rnd() * legal.length)]); return; }
    const recalls = (c, p) => (Math.imul(c + 1, 2654435761) + state.memSeed >>> 0) % 1000 < p * 1000;
    const pileIds = state.pile.map(c => c.id);
    const recent = pileIds.slice(-5).concat(pileIds.slice(0, 1));
    const older = pileIds.concat(state.gone).filter(c => !recent.includes(c) && recalls(c, 0.4));
    const known = state.youKnown.filter(c => recalls(c, 0.6));
    const located = new Set([...state.hands.claude, ...recent, ...older, ...known]);
    const pool = [];
    for (let c = 0; c < 52; c++) if (!located.has(c)) pool.push(c);
    const chance = pool.length ? Math.min(1, (state.hands.you.length - known.length) / pool.length) : 0;
    let best = [], bestScore = Infinity;
    for (const id of legal) {
      const top = topCard();
      // A queen reverses the pile, so the card to match is then the bottom card.
      const face = rk(id) === 11 && state.pile.length ? state.pile[0].id : id;
      const own = state.hands.claude.filter(c => c !== id && (isWild(c) || matches(c, face))).length;
      let score;
      if (state.hands.claude.length === 1) score = -1000;
      else if (top !== null && rk(top) === rk(id)) score = own ? -100 - own : 100; // rank match: extra turn, or a forced pick-up
      else if (isBuilder(id)) score = state.hands.claude.length <= 3 || state.hands.you.length <= 3 ? -40 : 60; // Claude keeps the builder until it can pay
      else if (isThief(id)) score = state.points.you > 0 || state.towers.you > 0 || state.hands.claude.length <= 2 || state.hands.you.length <= 3 ? -75 : 40; // Claude keeps the thief until you have points
      else if (isJoker(id)) score = -70; // the wheel is good for the player in 4 cases of 8, bad in 1
      else if (rk(id) === 10 && state.hands.claude.length - 1 !== state.hands.you.length) score = state.hands.claude.length - 1 > state.hands.you.length ? -40 - own : 40; // jack: Claude gives a card, or takes one
      else if (rk(id) === 12) score = own ? -60 - own : 60; // king: Claude plays again, or must pick up
      else {
        // A rank match in your hand gives you an extra turn, so it counts double.
        const weight = c => (rk(c) === rk(face) ? 2 : matches(c, face) ? 1 : 0);
        const yours = known.reduce((n, c) => n + weight(c), 0) + chance * pool.reduce((n, c) => n + weight(c), 0);
        score = yours * 10 - own + (rnd() - 0.5) * 12 - (rk(id) === 1 && state.pile.length ? 6 : 0); // rough judgement, not exact
      }
      if (score < bestScore) { bestScore = score; best = [id]; } else if (score === bestScore) best.push(id);
    }
    discard('claude', best[Math.floor(rnd() * best.length)]);
  }
}
/* ---------- Interface to the server ---------- */
function clearFlags() { justPlayed = false; pileFlip = false; handSwap = false; spinCoin = false; deckShuffle = false; showFlush = null; wheelShow = null; wallHit = null; bumped = ''; }
function begin(S, M) {
  state = S; meta = M; gems = M.gems; rngS = S.rng | 0; seen = new Set(S.seen || []);
  fx = []; changed = 0; wallMsg = ''; ptsMsg = ''; clearFlags();
}
function end() {
  state.rng = rngS;
  state.seen = [...seen].slice(-500);
  const v = {};
  if (justPlayed) v.justPlayed = true;
  if (pileFlip) v.pileFlip = true;
  if (handSwap) v.handSwap = true;
  if (spinCoin) v.spinCoin = true;
  if (deckShuffle) v.deckShuffle = true;
  if (showFlush) v.showFlush = showFlush;
  if (wheelShow) v.wheelShow = wheelShow;
  if (wallHit) v.wallHit = wallHit;
  if (bumped) v.bumped = bumped;
  if (Object.keys(v).length) fx.push({ t: 'flags', v });
  if (!state.log) state.log = [];
  if (state.status && state.status !== state.logged) {
    const top = state.pile[state.pile.length - 1];
    state.log.push({ t: state.status, top: top ? cardName(top.id) : '', n: state.pile.length, y: state.hands.you.length, c: state.hands.claude.length });
    if (state.log.length > 400) state.log.shift();
    state.logged = state.status;
  }
  const out = fx; fx = [];
  return out;
}

export const SEATS = ['you', 'claude'];

// Start a game. "M" is the profile: { gems, record, streak, loser }. The engine changes it when a game ends.
export function create(M, seed) {
  meta = M; gems = M.gems; rngS = (seed | 0) || 1;
  fx = []; changed = 0; wallMsg = ''; ptsMsg = ''; clearFlags();
  newGame();
  state.seed = seed | 0;
  return { state, fx: end() };
}

const int = (x, lo, hi) => Number.isInteger(x) && x >= lo && x <= hi;

// Apply one intent of a seat. The engine checks that the move is legal.
export function apply(S, M, seat, intent) {
  if (!SEATS.includes(seat)) return { ok: false, error: 'unknown seat' };
  const i = intent || {};
  begin(S, M);
  switch (i.t) {
    case 'discard': if (int(i.id, 0, 59)) discard(seat, i.id); break;
    case 'give': if (seat === 'you' && int(i.id, 0, 59)) giveCard(i.id); break;
    case 'pickup': pickUp(seat); break;
    case 'pay': payGems(seat); break;
    case 'flip': flipCoin(seat); break;
    case 'draw': drawDeck(seat); break;
    case 'force': forceDraw(seat); break;
    case 'build': buildTower(seat); break;
    case 'flush': if (int(i.suit, 0, 3) && int(i.rank, 1, 9)) kingFlush(seat, i.suit, i.rank); break;
    case 'market': if (int(i.rank, 0, 12)) openMarket(seat, i.rank); break;
    default: return { ok: false, error: 'unknown intent' };
  }
  if (!changed) return { ok: false, error: 'illegal move' };
  return { ok: true, fx: end() };
}

// One move of the built-in opponent in the seat "claude". Returns null when it is not that seat's turn.
export function botStep(S, M) {
  begin(S, M);
  if (state.over || state.give || state.turn !== 'claude') return null;
  scheduleClaude();
  if (!changed) pickUp('claude');
  if (!changed) drawDeck('claude');
  if (!changed) return null;
  return { fx: end() };
}

// The seat that must act now, or null.
export function waitsFor(S) {
  if (S.over) return null;
  return S.give ? 'you' : S.turn;
}

// All legal intents of a seat. An agent selects one of them.
export function legal(S, M, seat) {
  begin(S, M);
  const out = [];
  if (state.over) return out;
  const hand = state.hands[seat] || [];
  if (state.give) { if (seat === 'you') for (const id of hand) out.push({ t: 'give', id }); return out; }
  if (state.turn !== seat) return out;
  for (const id of hand) if (isLegal(id) && !isMerchant(id)) out.push({ t: 'discard', id });
  if (!legalMoves(seat).length) { out.push({ t: 'pickup' }); if (gems[seat].green >= PAY_COST) out.push({ t: 'pay' }); }
  if (state.aside.length) out.push({ t: 'draw' });
  if (gems[seat].blue >= 1 && state.pile.length) out.push({ t: 'flip' });
  if (canForce(seat)) out.push({ t: 'force' });
  if (canBuild(seat)) out.push({ t: 'build' });
  for (const suit of flushSuits(seat)) for (let rank = 1; rank <= 9; rank++) if (!state.wild.includes(rank)) out.push({ t: 'flush', suit, rank });
  if (hand.some(isMerchant)) for (let rank = 0; rank <= 12; rank++) out.push({ t: 'market', rank });
  return out;
}

// What the human seat "you" may see. The hand of the opponent and the deck are hidden.
export function view(S, M) {
  const v = JSON.parse(JSON.stringify(S));
  v.hands.claude = v.hands.claude.map(() => -1);
  v.aside = v.aside.map(() => -1);
  delete v.youKnown; delete v.memSeed; delete v.rng; delete v.seen; delete v.seed; delete v.logged;
  v.logN = (S.log || []).length;
  v.log = (S.log || []).slice(-4);
  v.gems = M.gems;
  v.record = M.record;
  v.line = S.over && S.over !== 'draw' ? resultLine(S, M) : '';
  return v;
}

// What an agent in a seat may see, as plain data with card names. No text of the other seat leaks.
export function agentView(S, M, seat) {
  const other = seat === 'you' ? 'claude' : 'you';
  const card = id => ({ id, name: cardName(id) });
  begin(S, M);
  return {
    ruleset: RULESET,
    seat, opponent: other,
    hand: S.hands[seat].map(card),
    opponentCards: S.hands[other].length,
    pile: S.pile.map(c => card(c.id)),
    topCard: S.pile.length ? card(S.pile[S.pile.length - 1].id) : null,
    bottomCard: S.pile.length ? card(S.pile[0].id) : null,
    drawDeckCards: S.aside.length,
    graveyard: S.gone.map(card),
    wildRanks: ['A', ...S.wild.map(r => RANKS[r])],
    points: { mine: S.points[seat], theirs: S.points[other] },
    towers: { mine: S.towers[seat], theirs: S.towers[other] },
    markets: { mine: S.markets[seat].map(r => RANKS[r]), theirs: S.markets[other].map(r => RANKS[r]) },
    gems: { mine: M.gems[seat], theirs: M.gems[other] },
    wall: S.wall === seat ? 'mine' : S.wall === other ? 'theirs' : 'none',
    discards: S.moves,
  };
}

export function resultLine(S, M) {
  const g = M.gems, w = S.over;
  return `Amendment ${VERSION}, ruleset ${RULESET}. Winner: ${PLAYER_NAME[w]}. Points: You ${(S.points || {}).you || 0}, Claude ${(S.points || {}).claude || 0}. First discard: ${PLAYER_NAME[S.first]}. Discards: ${S.moves}. Pick-ups: ${S.pickups}. Cards returned to the deck: ${S.returned || 0}. Removed cards: ${S.removed}. Payments: ${S.pays}. Coin flips: ${S.flips}. Jack-Queen-King flushes: ${S.flushes}. Reversals: ${S.reversals}. Bottom cards taken: ${S.gifts}. Missed turns: ${S.skips}. Cards given: ${S.jacks}. Blind draws: ${S.draws}. Forced draws: ${S.forces || 0}. Wall: ${S.wall ? PLAYER_NAME[S.wall] : 'none'}. Cards rejected: ${S.walled || 0}. Joker played: ${S.jokerPlayed ? 'yes' : 'no'}. Wheel spins: ${S.wheels || 0}. Thieves played: ${S.thefts || 0}. Towers built: ${S.builds || 0}. Towers knocked down: ${S.razed || 0}. Markets: You ${((S.markets || {}).you || []).map(r => RANKS[r]).join(' ') || 'none'}, Claude ${((S.markets || {}).claude || []).map(r => RANKS[r]).join(' ') || 'none'}. Points lost for special cards: ${S.heldPen || 0}. Gems (green, blue): You ${g.you.green}, ${g.you.blue}. Claude ${g.claude.green}, ${g.claude.blue}.`;
}

// Checks that a state is sound. The server gate and the tests use it.
export function audit(S) {
  const all = [...S.hands.you, ...S.hands.claude, ...S.aside, ...S.gone, ...S.pile.map(c => c.id)];
  const want = MERCHANT + PLAYERS;
  if (all.length !== want || new Set(all).size !== want) return `card count is ${all.length}, not ${want}`;
  return null;
}
export { RULESET, VERSION };
