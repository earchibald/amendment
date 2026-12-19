// Players and seats. A player is the human account ("human"), the built-in opponent ("bot") or an agent type
// ("claude", "agy", "hermes", ...). Each player has its own tracking: gems, and a record against each other player.
// The engine knows only the seats "you" and "claude". The server makes the seat profile M from the two players
// of a game, and writes the changes of the engine back to the players.
export const HUMAN = 'human', BOT = 'bot';
const SEATS = ['you', 'claude'];

const gems0 = () => ({ green: 0, blue: 0 });
const nat = x => (Number.isInteger(x) && x >= 0 ? x : 0);
export const pairKey = (a, b) => [a, b].sort().join('|');

// Converts the profile of an account to the form with players. The old form held one record for "you"
// and "claude", and the built-in opponent played the seat "claude", so that record belongs to the pair human|bot.
export function normalize(p) {
  const out = p && typeof p === 'object' ? p : {};
  if (!out.players || typeof out.players !== 'object') {
    const old = out;
    const side = s => (s === 'you' ? HUMAN : s === 'claude' ? BOT : null);
    out.players = { [HUMAN]: { gems: { ...gems0(), ...((old.gems || {}).you || {}) } }, [BOT]: { gems: { ...gems0(), ...((old.gems || {}).claude || {}) } } };
    out.pairs = {};
    const rec = old.record || {};
    if (rec.you || rec.claude || old.loser || old.streak) {
      out.pairs[pairKey(HUMAN, BOT)] = {
        wins: { [HUMAN]: nat(rec.you), [BOT]: nat(rec.claude) },
        loser: side(old.loser),
        streak: old.streak && side(old.streak.who) ? { who: side(old.streak.who), n: nat(old.streak.n) } : null,
      };
    }
    delete out.gems; delete out.record; delete out.loser; delete out.streak;
  }
  if (!out.pairs || typeof out.pairs !== 'object') out.pairs = {};
  return out;
}

export function player(P, id) {
  if (!P.players[id]) P.players[id] = { gems: gems0() };
  if (!P.players[id].gems) P.players[id].gems = gems0();
  return P.players[id];
}
export function pair(P, a, b) {
  const k = pairKey(a, b);
  if (!P.pairs[k]) P.pairs[k] = { wins: { [a]: 0, [b]: 0 }, loser: null, streak: null };
  return P.pairs[k];
}

// The profile for the engine: { gems, record, streak, loser }, keyed by seat.
export function seatProfile(P, drivers) {
  const id = { you: drivers.you, claude: drivers.claude };
  const seatOf = who => (who === id.you ? 'you' : who === id.claude ? 'claude' : null);
  const pr = pair(P, id.you, id.claude);
  return {
    gems: { you: { ...player(P, id.you).gems }, claude: { ...player(P, id.claude).gems } },
    record: { you: nat(pr.wins[id.you]), claude: nat(pr.wins[id.claude]) },
    loser: seatOf(pr.loser),
    streak: pr.streak && seatOf(pr.streak.who) ? { who: seatOf(pr.streak.who), n: nat(pr.streak.n) } : null,
  };
}

// Writes the seat profile back to the two players and their pair.
export function absorb(P, drivers, M) {
  const id = { you: drivers.you, claude: drivers.claude };
  for (const s of SEATS) player(P, id[s]).gems = { green: nat(M.gems[s].green), blue: nat(M.gems[s].blue) };
  const pr = pair(P, id.you, id.claude);
  pr.wins = { [id.you]: nat((M.record || {}).you), [id.claude]: nat((M.record || {}).claude) };
  pr.loser = M.loser === 'you' || M.loser === 'claude' ? id[M.loser] : null;
  pr.streak = M.streak && id[M.streak.who] ? { who: id[M.streak.who], n: nat(M.streak.n) } : null;
  return P;
}

// The number of games with a winner, over all pairs. The game number of an account follows from it.
export const gamesWon = P => Object.values(P.pairs).reduce((n, pr) => n + Object.values(pr.wins || {}).reduce((a, b) => a + nat(b), 0), 0);

// Tracking for each player: wins, losses and gems, and the head-to-head record of each pair.
export function standings(P, ids) {
  const rows = {};
  for (const id of new Set([...ids, ...Object.keys(P.players)])) rows[id] = { id, wins: 0, losses: 0, gems: { ...player(P, id).gems } };
  const pairs = [];
  for (const [k, pr] of Object.entries(P.pairs)) {
    const [a, b] = k.split('|');
    for (const [x, y] of [[a, b], [b, a]]) {
      if (!rows[x]) rows[x] = { id: x, wins: 0, losses: 0, gems: { ...player(P, x).gems } };
      rows[x].wins += nat(pr.wins[x]); rows[x].losses += nat(pr.wins[y]);
    }
    pairs.push({ key: k, a, b, wins: { [a]: nat(pr.wins[a]), [b]: nat(pr.wins[b]) }, loser: pr.loser, streak: pr.streak });
  }
  return { players: Object.values(rows), pairs };
}
