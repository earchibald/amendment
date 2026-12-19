// Ruleset 33: constants and pure rule helpers. The engine (server) and the view (browser) both import this file.
export const VERSION = '0.34.5';
export const RULESET = 33;
export const LOSER_GEMS = 3;
export const PAY_COST = 5;
export const WALL_LOSSES = 3; // §23
export const OUT_POINTS = 10; // §24
export const PTS = { flush: 3, heads: 2, tails: 1, reverse: 1, push: 1, skip: 1, wheel: 3, wheelEach: 1 }; // §24
export const FORCE_COST = 10, FORCE_N = 2; // §22
export const ASIDE = 6;
export const HANDICAP = 3;
export const DRAW_N = 4;
export const DRAW_AT = 400;
export const SUITS = [
  { key: 's', name: 'spades', glyph: '\u2660\uFE0E' },
  { key: 'h', name: 'hearts', glyph: '\u2665\uFE0E' },
  { key: 'c', name: 'clubs', glyph: '\u2663\uFE0E' },
  { key: 'd', name: 'diamonds', glyph: '\u2666\uFE0E' },
  { key: 'j', name: 'joker', glyph: '\u2726' },
  { key: 't', name: 'thief', glyph: '\u263E\uFE0E' },
  { key: 'b', name: 'builder', glyph: '\u265C\uFE0E' },
  { key: 'm', name: 'merchant', glyph: '\u2696\uFE0E' },
];
export const JOKER = 52, JOKER2 = 53, DEAL = 15; // §20, §2
export const THIEF = 54, PLAYERS = 2, THIEF_PTS = 3; // §25: one thief for each player
export const isJoker = id => id === JOKER || id === JOKER2;
export const HELD_PEN = 2; // §27
export const MARKET_SVG = '<svg class="tower3d" viewBox="0 0 40 60" aria-hidden="true"><ellipse cx="20" cy="56" rx="17" ry="3.2" fill="rgba(0,0,0,.45)"/><path d="M6 30V55M34 30V55" stroke="#6b4423" stroke-width="2.4"/><path d="M5 40H35V55H5Z" fill="#a8743f" stroke="#4a2f1b" stroke-width="1"/><path d="M5 45H35M5 50H35M15 40V55M25 40V55" stroke="#4a2f1b" stroke-width=".6" opacity=".6"/><path d="M3 38H37V41H3Z" fill="#c99455" stroke="#4a2f1b" stroke-width=".8"/><path d="M2 30 L8 16 H32 L38 30 Z" fill="#f6f1e4" stroke="#3c3a35" stroke-width="1" stroke-linejoin="round"/><path d="M8 16 L2 30 H8 L12 16Z M16 16 L14 30 H20 V16Z M24 16 V16 L26 30 H32 L28 16Z" fill="#c0392b"/><path d="M2 30 q3 4 6 0 q3 4 6 0 q3 4 6 0 q3 4 6 0 q3 4 6 0 q3 4 6 0" fill="#f6f1e4" stroke="#3c3a35" stroke-width=".8"/><circle cx="11" cy="36" r="2.2" fill="#e0a526"/><circle cx="16" cy="36.3" r="2" fill="#c0392b"/><circle cx="29" cy="36" r="2.2" fill="#3f8f4f"/></svg>';
export const TOWER_SVG = '<svg class="tower3d" viewBox="0 0 40 60" aria-hidden="true"><defs><linearGradient id="twg" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#e6e3da"/><stop offset=".35" stop-color="#bdb9ad"/><stop offset="1" stop-color="#5e5b54"/></linearGradient></defs><ellipse cx="20" cy="56" rx="16" ry="3.2" fill="rgba(0,0,0,.45)"/><path d="M9 56 L11 20 H29 L31 56 Z" fill="url(#twg)" stroke="#3c3a35" stroke-width="1"/><path d="M10.6 28H29.4M10.2 36H29.8M9.8 44H30.2M9.4 51H30.6M16 20v8M24 20v8M13 28v8M20 28v8M27 28v8M16 36v8M24 36v8M13 44v7M27 44v7" stroke="#3c3a35" stroke-width=".7" opacity=".55" fill="none"/><path d="M6 20 V8 H11 V12 H15 V8 H20 V12 H25 V8 H30 V12 H34 V8 H34 V20 Z" fill="url(#twg)" stroke="#3c3a35" stroke-width="1" stroke-linejoin="round"/><path d="M6 16H34" stroke="#3c3a35" stroke-width=".7" opacity=".55"/><path d="M6 20H34L30 23H10Z" fill="#4a4842" opacity=".8"/><path d="M19 30h2v8h-2z" fill="#26241f"/><path d="M16.5 56V49a3.5 3.5 0 0 1 7 0V56Z" fill="#4a2f1b" stroke="#26241f" stroke-width=".8"/><path d="M25 3 V8" stroke="#3c3a35" stroke-width="1"/><path d="M25 3 L33 5 L25 7Z" fill="#b3202a"/></svg>';
export const BUILDER = 56, BUILD_COST = 3; // §26: one builder for each player
export const isThief = id => id >= THIEF && id < BUILDER;
export const MERCHANT = 58; // §29: one merchant for each player
export const isBuilder = id => id >= BUILDER && id < MERCHANT;
export const isMerchant = id => id >= MERCHANT;
export const isSpecial = id => id >= JOKER;
export const JOKER_OPEN = false; // §21: the joker spins a wheel (bonus of game 24)
export const rk = id => (isMerchant(id) ? 16 : isBuilder(id) ? 15 : isThief(id) ? 14 : isJoker(id) ? 13 : id % 13);
export const st = id => (isMerchant(id) ? 7 : isBuilder(id) ? 6 : isThief(id) ? 5 : isJoker(id) ? 4 : Math.floor(id / 13));
export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'JK', 'TH', 'BU', 'ME'];
export const RANK_NAMES = ['Ace', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'Jack', 'Queen', 'King', 'Joker', 'Thief', 'Builder', 'Merchant'];
export const PLAYER_NAME = { you: 'You', claude: 'Claude' };
export const suitOf = id => SUITS[st(id)];
export const cardName = id => (isMerchant(id) ? 'Merchant' : isBuilder(id) ? 'Builder' : isThief(id) ? 'Thief' : isJoker(id) ? 'Joker' : `${RANK_NAMES[rk(id)]} of ${suitOf(id).name}`);
// §21: the joker spins a wheel of 8 results. 4 are good for the player of the joker, 3 are neutral, 1 is bad.
export const WHEEL = [
  { name: 'The opponent draws 3', kind: 'good', short: 'they +3' },
  { name: 'Swap hands', kind: 'neutral', short: 'swap' },
  { name: 'Give 2 cards', kind: 'good', short: 'give 2' },
  { name: '1 point each', kind: 'neutral', short: '+1 pt each' },
  { name: 'Play again', kind: 'good', short: 'again' },
  { name: 'The player draws 3', kind: 'bad', short: 'self +3' },
  { name: '3 points', kind: 'good', short: '3 pts' },
  { name: 'Each draws 1', kind: 'neutral', short: '+1 each' },
];
export const WHEEL_MS = 2900;

// Helpers that read the game state. ctx.state and ctx.gems must give the current values.
export function bindRules(ctx) {
  const topCard = () => ctx.state.pile.length ? ctx.state.pile[ctx.state.pile.length - 1].id : null;
  const matches = (a, b) => !isSpecial(a) && !isSpecial(b) && (st(a) === st(b) || rk(a) === rk(b));
  const isWild = id => rk(id) === 0 || ctx.state.wild.includes(rk(id)); // aces (§8) and chosen numbers (§13)
  const flushSuits = player => [0, 1, 2, 3].filter(su => [10, 11, 12].every(r => ctx.state.hands[player].includes(su * 13 + r)));
  const isLegal = id => { const t = topCard(); return t === null || isSpecial(id) || isSpecial(t) || isWild(id) || matches(id, t); };
  const legalMoves = player => ctx.state.hands[player].filter(isLegal);
  function turnLine() {
    if (ctx.state.turn === 'claude') return 'It is Claude\u2019s turn.';
    if (legalMoves('you').length) return 'It is your turn.';
    return `It is your turn. You have no match. ${pickWords()}${ctx.gems.you.green >= PAY_COST ? `, or pay ${PAY_COST} green ctx.gems` : ''}.`;
  }
  // §5: a pick-up is the top 2 cards of the pile and 1 card from the draw deck.
  function pickCounts() {
    const d = ctx.state.aside.length ? 1 : 0;
    return { p: Math.min(3 - d, ctx.state.pile.length), d };
  }
  function pickWords() {
    const { p, d } = pickCounts();
    return `Pick up ${p} from the pile${d ? ' and 1 from the deck' : ''}`;
  }
  const canForce = player => !ctx.state.over && !ctx.state.give && ctx.state.turn === player && ctx.gems[player].green >= FORCE_COST && ctx.state.aside.length > 0;
  const canBuild = player => !ctx.state.over && !ctx.state.give && ctx.state.turn === player && ctx.gems[player].green >= BUILD_COST && ctx.state.hands[player].some(isBuilder);
  return { topCard, matches, isWild, flushSuits, isLegal, legalMoves, turnLine, pickCounts, pickWords, canForce, canBuild };
}
