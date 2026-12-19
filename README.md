# Amendment

Amendment is a card game for one human against Claude. The winner of each game amends the rules. Claude Code then implements the amendment.

This repository holds a local web service. It replaces the Claude artifact of games 1 to 34.

## Start

Node 22.13 or later is necessary. There are no dependencies to install.

```bash
npm start
```

Open `http://localhost:8787`. The first account is `earchibald` with the password `earchibald`. The first sign-in forces a new password.

## What the service does

- **Play**: the card table. The server holds the full game state. The browser never receives the hand of the opponent or the deck order. A page load does not lose a game.
- **Rules**: the rules in force, the defaults, the controls, the amendments and the evolution record.
- **Settings**: password, preferences, agent roles, rulesets, record and gems, backups, activity log.
- **Chat**: a conversation with the Claude Code command line on this computer.

When a game ends, the amendment procedure runs in the Play tab. An accepted amendment goes to Claude Code. Claude Code writes a new ruleset. The server then plays 300 simulated games with it, and activates it only if no fault occurs.

## Players and seats

Each game has two seats. Seat 1 takes you or an agent. Seat 2 takes an agent or the built-in opponent. Select the players with the button at the top right, or in Settings.

- Only one player is human, and the human has seat 1. When an agent has seat 1, you watch the game.
- Each player has its own gems. Each pair of players has its own record.
- Settings has a toggle for each player type and a "Test agent" button for each agent.
- If an agent gives no legal answer, a stand-in makes the move.

## Agents

| Agent | Roles | State |
|---|---|---|
| Built-in opponent | player | Tested |
| Claude Code (`claude`) | player, rulesmaker, adjudicator, implementor, chat | Tested |
| Antigravity (`agy`) | player, rulesmaker, adjudicator | Groundwork. Use the connection test in Settings. |
| Hermes (`hermes`) | player, rulesmaker, adjudicator | Groundwork. Use the connection test in Settings. |

Only Claude Code changes code. An agent without the implementor role gets one prompt and gives one answer. The server validates each answer. If an agent player gives no legal move, the built-in opponent makes the move.

To change a command line or add an agent, write `data/config.json`:

```json
{ "agents": { "hermes": { "label": "Hermes", "cmd": "hermes", "args": ["-z"], "prompt": "arg", "output": "text", "roles": ["player", "rulesmaker", "adjudicator"] } } }
```

## Security

- Passwords: scrypt hash, 12 characters minimum, double entry, forced change of the initial password.
- Sessions: HttpOnly and SameSite=Strict cookie, CSRF token on each change, limit on sign-in attempts, 7 days idle limit.
- Network: the service listens on `127.0.0.1` only. It refuses unknown `Host` names.
- Claude Code: it runs with a list of permitted tools and no permission bypass. A chat message is read-only unless you select the file-change option.
- Each sign-in, password change, role change, amendment and job is in the activity log.

Caution: the service uses plain HTTP. To play from a phone, use a private network such as Tailscale, or put an HTTPS proxy in front of the service. Then set these variables:

| Variable | Use |
|---|---|
| `AMENDMENT_HOST` | Address to listen on. `0.0.0.0` opens the service to the network. |
| `AMENDMENT_PORT` | Port. Default 8787. |
| `AMENDMENT_ALLOWED_HOSTS` | More host names that the browser uses, separated by commas. |
| `AMENDMENT_SECURE_COOKIE` | `1` behind HTTPS. |
| `AMENDMENT_DATA` | Data folder. Default `data/`. |

## Data

The folder `data/` holds the SQLite database `amendment.db`, the backups and the optional `config.json`. It is not in git. The server applies numbered migrations from `server/migrations/` at each start, and it copies the database before a migration.

## Development

```bash
npm test
```

```bash
node tools/sim.js 33 300
```

`CLAUDE.md` describes the layout, the contracts of a ruleset, and the steps to implement an amendment.
