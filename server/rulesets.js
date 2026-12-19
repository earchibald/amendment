// Rulesets are dynamic assets. Each directory rulesets/<n>/ holds one engine (server) and one view (browser).
// The server core does not change when a ruleset is added.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { ROOT } from './config.js';
import { getSetting, setSetting, audit } from './db.js';

const DIR = path.join(ROOT, 'rulesets');
// Files that the browser may read. The engine is not in this list.
const PUBLIC = /^(view\.js|view\.css|view\.html|core\.js|rules\.json|manifest\.json|assets\/[\w.-]+\.(png|svg|jpg|webp|woff2|mp3|ogg|json|css|js))$/;

export class Rulesets {
  constructor(db) { this.db = db; this.engines = new Map(); }

  list() {
    if (!fs.existsSync(DIR)) return [];
    const out = [];
    for (const name of fs.readdirSync(DIR)) {
      if (!/^\d+$/.test(name)) continue;
      try {
        const m = JSON.parse(fs.readFileSync(path.join(DIR, name, 'manifest.json'), 'utf8'));
        if (m.ruleset !== +name) continue;
        out.push({ ruleset: m.ruleset, version: m.version, title: m.title || '', hash: this.hash(m.ruleset) });
      } catch { /* a directory with no valid manifest is not a ruleset */ }
    }
    return out.sort((a, b) => a.ruleset - b.ruleset);
  }

  hash(n) {
    const h = crypto.createHash('sha1');
    const dir = path.join(DIR, String(n));
    for (const f of fs.readdirSync(dir).sort()) { const s = fs.statSync(path.join(dir, f)); h.update(`${f}:${s.size}:${s.mtimeMs}|`); }
    return h.digest('hex').slice(0, 12);
  }

  active() {
    const all = this.list();
    const want = getSetting(this.db, 'active_ruleset');
    const hit = all.find(r => r.ruleset === want);
    if (hit) return hit;
    if (!all.length) throw new Error('No ruleset is installed in rulesets/.');
    const last = all[all.length - 1];
    setSetting(this.db, 'active_ruleset', last.ruleset);
    return last;
  }

  // An engine is loaded one time for each process. A change to the engine of an existing ruleset needs a restart.
  async engine(n) {
    if (!this.engines.has(n)) {
      const file = path.join(DIR, String(n), 'engine.js');
      if (!fs.existsSync(file)) throw new Error(`Ruleset ${n} is not installed.`);
      const mod = await import(pathToFileURL(file).href);
      for (const fn of ['create', 'apply', 'botStep', 'legal', 'view', 'agentView', 'waitsFor', 'audit']) if (typeof mod[fn] !== 'function') throw new Error(`The engine of ruleset ${n} has no ${fn}().`);
      this.engines.set(n, mod);
    }
    return this.engines.get(n);
  }

  rules(n) { return JSON.parse(fs.readFileSync(path.join(DIR, String(n), 'rules.json'), 'utf8')); }

  // The path of a file that the browser may read, or null.
  publicFile(n, rel) {
    if (!/^\d+$/.test(String(n)) || !PUBLIC.test(rel)) return null;
    const file = path.join(DIR, String(n), rel);
    return file.startsWith(DIR + path.sep) && fs.existsSync(file) ? file : null;
  }

  // The gate: a child process plays 300 games with the engine. A crash or an endless loop cannot stop the server.
  gate(n) {
    return new Promise(done => {
      const child = spawn(process.execPath, [path.join(ROOT, 'tools', 'sim.js'), String(n), '300', '--json'], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
      let out = '', err = '';
      const timer = setTimeout(() => child.kill('SIGKILL'), 120e3);
      child.stdout.on('data', d => { out += d; });
      child.stderr.on('data', d => { err += d; });
      child.on('close', code => {
        clearTimeout(timer);
        let report = null;
        try { report = JSON.parse(out.trim().split('\n').pop()); } catch { /* no report */ }
        done({ ok: code === 0 && !!report && report.ok === true, report, error: code === 0 ? '' : (err.trim().slice(-1500) || `The simulation ended with code ${code}.`) });
      });
      child.on('error', e => { clearTimeout(timer); done({ ok: false, report: null, error: e.message }); });
    });
  }

  async activate(n, userId, ip) {
    if (!this.list().some(r => r.ruleset === n)) return { ok: false, error: `Ruleset ${n} is not installed.` };
    const gate = await this.gate(n);
    if (!gate.ok) { audit(this.db, userId, 'ruleset.gate.fail', `ruleset ${n}: ${gate.error || JSON.stringify(gate.report)}`, ip); return { ok: false, error: 'The simulation gate failed.', gate }; }
    const before = this.active().ruleset;
    if (before !== n) setSetting(this.db, 'previous_ruleset', before);
    setSetting(this.db, 'active_ruleset', n);
    audit(this.db, userId, 'ruleset.activate', `ruleset ${before} -> ${n}`, ip);
    return { ok: true, gate, before };
  }
}
