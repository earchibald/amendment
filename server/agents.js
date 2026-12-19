// Agents. One interface for all roles: player, rulesmaker, adjudicator.
// An agent is a command line on this computer. The server sends one prompt and reads one answer.
// The answer is data. The server validates it and never runs it.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export function extractJson(text) {
  const s = String(text || '');
  for (let i = s.indexOf('{'); i >= 0; i = s.indexOf('{', i + 1)) {
    let depth = 0, str = false, esc = false;
    for (let j = i; j < s.length; j++) {
      const c = s[j];
      if (str) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') str = false; continue; }
      if (c === '"') str = true;
      else if (c === '{') depth++;
      else if (c === '}' && --depth === 0) {
        try { return JSON.parse(s.slice(i, j + 1)); } catch { break; }
      }
    }
  }
  return null;
}

export class Agents {
  constructor(cfg) {
    this.cfg = cfg;
    // Agents with no code tools run in an empty directory, so they read no project instructions.
    this.sandbox = path.join(cfg.dataDir, 'agent-sandbox');
    fs.mkdirSync(this.sandbox, { recursive: true });
    this.busy = 0;
  }

  list() {
    return [{ id: 'bot', name: 'Claude', label: 'Built-in opponent', roles: ['player'] }, ...Object.entries(this.cfg.agents).map(([id, a]) => ({ id, name: a.name || a.label || id, label: a.label || id, roles: a.roles || [] }))];
  }
  has(id, role) { const a = this.cfg.agents[id]; return !!a && (a.roles || []).includes(role); }

  // Sends one prompt to an agent. Resolves to { ok, text, error, ms }.
  ask(id, prompt, { timeoutSec } = {}) {
    const a = this.cfg.agents[id];
    if (!a) return Promise.resolve({ ok: false, text: '', error: `Unknown agent: ${id}` });
    const args = [...a.args];
    if (a.prompt === 'arg') args.push(prompt);
    const t0 = Date.now();
    return new Promise(done => {
      let out = '', err = '', over = false;
      const finish = r => { if (over) return; over = true; clearTimeout(timer); this.busy--; done({ ...r, ms: Date.now() - t0 }); };
      this.busy++;
      let child;
      try { child = spawn(a.cmd, args, { cwd: this.sandbox, stdio: ['pipe', 'pipe', 'pipe'], env: process.env }); }
      catch (e) { return finish({ ok: false, text: '', error: e.message }); }
      const timer = setTimeout(() => { child.kill('SIGKILL'); finish({ ok: false, text: '', error: `No answer in ${timeoutSec || this.cfg.agentTimeoutSec} seconds.` }); }, (timeoutSec || this.cfg.agentTimeoutSec) * 1000);
      child.on('error', e => finish({ ok: false, text: '', error: e.code === 'ENOENT' ? `The command "${a.cmd}" is not installed on this computer.` : e.message }));
      child.stdout.on('data', d => { if (out.length < 2e6) out += d; });
      child.stderr.on('data', d => { if (err.length < 2e5) err += d; });
      child.on('close', code => {
        let text = out.trim();
        if (a.output === 'claude-json') {
          const j = extractJson(text);
          if (j && typeof j.result === 'string') { if (j.is_error) return finish({ ok: false, text: '', error: j.result.slice(0, 500) }); text = j.result; }
        }
        if (code !== 0 && !text) return finish({ ok: false, text: '', error: (err.trim() || `The command ended with code ${code}.`).slice(-500) });
        finish({ ok: !!text, text, error: text ? '' : 'The agent gave an empty answer.' });
      });
      child.stdin.on('error', () => {});
      if (a.prompt === 'stdin') child.stdin.end(prompt); else child.stdin.end();
    });
  }

  // Asks an agent for one JSON object.
  async askJson(id, prompt, opts) {
    const r = await this.ask(id, prompt, opts);
    if (!r.ok) return { ...r, json: null };
    const json = extractJson(r.text);
    return json ? { ...r, json } : { ...r, ok: false, json: null, error: 'The answer of the agent holds no JSON object.' };
  }
}
