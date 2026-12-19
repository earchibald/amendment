// Headless simulation and gate for a ruleset: node tools/sim.js [ruleset] [games]
// The built-in opponent plays the seat "claude". A near-random player plays the seat "you".
// The run fails when a game does not end, when the card count is wrong, or when the engine throws.
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const rs = process.argv[2] || '33';
const games = +(process.argv[3] || 300);
const quiet = process.argv.includes('--json');
const E = await import(pathToFileURL(path.join(root, 'rulesets', rs, 'engine.js')).href);

let seed = 12345;
const rand = () => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const pick = a => a[Math.floor(rand() * a.length)];

const out = { ruleset: +rs, games, wins: { you: 0, claude: 0 }, draws: 0, stuck: 0, badCount: 0, illegal: 0, errors: [], steps: [] };
const meta = { gems: { you: { green: 0, blue: 0 }, claude: { green: 0, blue: 0 } }, record: { you: 0, claude: 0 }, streak: { who: 'you', n: 1 }, loser: 'you' };
for (let g = 0; g < games; g++) {
  try {
    const S = E.create(meta, 1000 + g).state;
    let n = 0;
    while (!S.over && n < 5000) {
      n++;
      const who = E.waitsFor(S);
      if (who === 'claude') { if (!E.botStep(S, meta)) { out.stuck++; break; } }
      else {
        const L = E.legal(S, meta, 'you');
        if (!L.length) { out.stuck++; break; }
        const d = L.filter(i => i.t === 'discard');
        const rest = L.filter(i => i.t !== 'discard' && i.t !== 'draw');
        const i = d.length && rand() < 0.85 ? pick(d) : rest.length && rand() < 0.7 ? pick(rest) : pick(L);
        if (!E.apply(S, meta, 'you', i).ok) { out.illegal++; out.errors.push(`game ${g}: legal() gave a move that apply() refused: ${JSON.stringify(i)}`); break; }
      }
      const bad = E.audit(S);
      if (bad) { out.badCount++; out.errors.push(`game ${g}: ${bad}`); break; }
    }
    if (!S.over) out.stuck++;
    else if (S.over === 'draw') out.draws++;
    else out.wins[S.over]++;
    out.steps.push(n);
    // The view must not hold a hidden card.
    const v = E.view(S, meta);
    if (v.hands.claude.some(c => c !== -1) || v.aside.some(c => c !== -1)) out.errors.push(`game ${g}: the view shows a hidden card`);
  } catch (err) {
    out.errors.push(`game ${g}: ${err.stack || err}`);
  }
}
out.steps.sort((a, b) => a - b);
out.medianSteps = out.steps[out.steps.length >> 1];
delete out.steps;
out.ok = !out.stuck && !out.badCount && !out.illegal && !out.errors.length;
out.errors = out.errors.slice(0, 5);
console.log(quiet ? JSON.stringify(out) : out);
process.exit(out.ok ? 0 : 1);
