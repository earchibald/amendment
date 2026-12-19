// Configuration. Order: defaults, then data/config.json, then environment variables.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const SERVER_VERSION = '1.1.0';
export const API_VERSION = 1;

const defaults = {
  host: '127.0.0.1', // loopback only. Set AMENDMENT_HOST=0.0.0.0 to open the service to the network.
  port: 8787,
  dataDir: path.join(ROOT, 'data'),
  allowedHosts: [], // more Host header names, for example a Tailscale name
  secureCookie: false, // set to true behind HTTPS
  sessionIdleDays: 7,
  sessionMaxDays: 30,
  // Agents. "bot" is the built-in opponent. The others are command lines on this computer.
  // prompt: "stdin" sends the prompt on standard input. "arg" adds it as the last argument.
  // output: "claude-json" reads the "result" field of one JSON object. "text" takes the output as text.
  agents: {
    claude: { name: 'Claude Code', label: 'Claude Code', cmd: 'claude', args: ['-p', '--output-format', 'json', '--tools', '', '--strict-mcp-config', '--no-session-persistence'], prompt: 'stdin', output: 'claude-json', roles: ['player', 'rulesmaker', 'adjudicator'] },
    agy: { name: 'Antigravity', label: 'Antigravity (agy)', cmd: 'agy', args: ['--output-format', 'json', '--mode', 'plan', '-p'], prompt: 'arg', output: 'claude-json', roles: ['player', 'rulesmaker', 'adjudicator'] },
    hermes: { name: 'Hermes', label: 'Hermes', cmd: 'hermes', args: ['--safe-mode', '-z'], prompt: 'arg', output: 'text', roles: ['player', 'rulesmaker', 'adjudicator'] },
  },
  // The implementor changes code. Only Claude Code has this role.
  implementor: {
    cmd: 'claude',
    readTools: 'Read,Glob,Grep',
    writeTools: 'Read,Glob,Grep,Edit,Write,Bash',
    allowed: ['Read', 'Glob', 'Grep', 'Edit', 'Write', 'Bash(node tools/sim.js:*)', 'Bash(node --test:*)', 'Bash(npm test:*)', 'Bash(npm run sim:*)', 'Bash(git status:*)', 'Bash(git diff:*)', 'Bash(git log:*)', 'Bash(git add:*)', 'Bash(git commit:*)', 'Bash(ls:*)', 'Bash(mkdir:*)', 'Bash(cp -r rulesets/:*)', 'Bash(cp -R rulesets/:*)'],
    timeoutMin: 45,
  },
  agentTimeoutSec: 120,
};

export function loadConfig() {
  const cfg = structuredClone(defaults);
  if (process.env.AMENDMENT_DATA) cfg.dataDir = path.resolve(process.env.AMENDMENT_DATA);
  const file = path.join(cfg.dataDir, 'config.json');
  if (fs.existsSync(file)) {
    const extra = JSON.parse(fs.readFileSync(file, 'utf8'));
    for (const k of Object.keys(extra)) {
      if (k === 'agents') Object.assign(cfg.agents, extra.agents);
      else if (k === 'implementor') Object.assign(cfg.implementor, extra.implementor);
      else cfg[k] = extra[k];
    }
  }
  if (process.env.AMENDMENT_HOST) cfg.host = process.env.AMENDMENT_HOST;
  if (process.env.AMENDMENT_PORT) cfg.port = +process.env.AMENDMENT_PORT;
  if (process.env.AMENDMENT_ALLOWED_HOSTS) cfg.allowedHosts = process.env.AMENDMENT_ALLOWED_HOSTS.split(',').map(s => s.trim()).filter(Boolean);
  if (process.env.AMENDMENT_SECURE_COOKIE) cfg.secureCookie = process.env.AMENDMENT_SECURE_COOKIE === '1';
  return cfg;
}
