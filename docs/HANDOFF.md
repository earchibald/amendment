# Handoff

This file gives the state of the work to the next Claude Code session. Read `CLAUDE.md` first, then this file. Update this file at the end of each session.

Last update: 2026-12-19, after version 0.34.5.

## State

- The game is a local web service. It replaced a Claude artifact on 2026-12-19.
- Version 0.34.5, ruleset 33, server 1.1.0. `main` on GitHub and the working copy at `~/Code/amendment` are at the same commit.
- 18 tests pass. The simulation of ruleset 33 passes: 300 games, the built-in opponent wins 210, the test player wins 90.
- The user (`earchibald`) is the only account, with the roles user and admin.
- The record of games 1 to 34 is 18 to 16 for the user against the built-in opponent. The user imported their gems.
- The first amendment on the web service (seat selection) is implemented as T52. In the database it can still show as "failed", because its job was stopped. The user closes it with "Mark as done" in the Details panel.

## How to work with this user

- Write all prose in Simplified Technical English: one idea in each sentence, active voice, short sentences, no synonym rotation. Lead with the point. Put summaries and tables at the end.
- Each change that a player can see raises the version. The version line on the table shows the short build commit.
- Say what you tested and what you did not test.
- Give each long check a time limit. If a step takes too long, stop it, report it, and continue.
- The user tests in Safari on this Mac, in a window of about 970 by 590 pixels. Check that size.
- The user said: Claude Code is the only implementor of rules code and changes. The agents agy and hermes can be players, rulesmakers or adjudicators only.
- Commit on `main`. In the cloud session, the user asked for pushes to `main` with no pull request. `git push` is not in the allow list of `.claude/settings.json`, so the user approves each push.
- `~/Code/CLAUDE.md` asks for a note to the `code-okf` session when a project appears or changes: `wiki-update: amendment - <what changed>`. No such note was sent yet, because that session was not reachable.

## How to check a change

1. Run `npm test`.
2. Run `node tools/sim.js 33 300` after a change to an engine or to the game service.
3. For a change to a screen, look at it in a browser. `tools/browser/` has two scripts that need Playwright. The cloud session also played full games by clicks. Those scripts are gone, so write a new one when you need it.
4. A change in `server/` needs a restart of the server. A change in `public/` or in a ruleset view needs only a page reload. The page asks for a reload when the build commit changes.

Do not restart the server of the user without a request. Do not run a check that starts a new game on the account of the user during a game that they play. For browser checks, start a second server with other data:

```bash
AMENDMENT_DATA=/tmp/amendment-test AMENDMENT_PORT=8791 npm start
```

## Open points

1. **The rulesmaker gave no JSON on this Mac.** In the first amendment, the Claude Code agent answered the objection prompt with no JSON object, so the proposal stood with no objection. The same adapter worked in the cloud session. Start with "Test agent" for Claude Code in Settings, then run the command of the `claude` agent in `server/config.js` by hand with a prompt on standard input, and compare the output with `extractJson` in `server/agents.js`.
2. **The agy and hermes adapters are not tested.** The commands in `server/config.js` come from the help texts only. Use "Test agent", then correct the arguments and the output type.
3. **No real game with an agent as a player was run.** The tests use a script as the agent. Run one game with Claude Code in seat 2, and one watched game.
4. **Watch mode texts.** When an agent has seat 1, the status texts still say "You". The strip explains it. A correct text needs seat names in the engine, so it belongs to a new ruleset.
5. **The built-in opponent plays seat 2 only.** `botStep` in the engine is written for the seat `claude`.
6. **Card flight on a scaled table.** When the shell scales the Play tab down (`--fit` below 1), a flying card is slightly larger than the cards on the table. See `flyCards` in the ruleset view and `fit()` in `public/shell.js`.
7. **Touch.** Press and hold for a tooltip is not tested on a real touch screen. Sound and animation were checked as still frames only.
8. **Safari.** All automated browser checks used Chromium. The user confirmed in Safari: the window fit, the tooltips, the tower drawing and the tower mark.
9. **Phone access.** The server listens on `127.0.0.1`. The user said "this computer for now". Access from a phone needs `AMENDMENT_HOST`, `AMENDMENT_ALLOWED_HOSTS`, and a private network or HTTPS.
10. **Rule §28.** In the artifact session, the user accepted §28 with a question about its meaning. The rule in force says: a thief knocks down one tower of the opponent and takes no points. Ask the user if a correction is necessary only when the topic comes up.
11. **Old copies.** The artifact and the directory `amendment/` in the repository `earchibald/alignment-issues` are not changed and are no longer in use.

## Things that are easy to get wrong

- The engine of an existing ruleset must not change. Games in progress and replays use it. The view of the active ruleset can change in place.
- The engine knows only the seats `you` and `claude`, and its profile `M` has `gems`, `record`, `loser` and `streak` for those two seats. `server/players.js` converts between that form and the stored players and pairs. Use `games.seatProfile(userId, drivers)` and `games.saveSeats(...)`, not the raw profile.
- The view replaces the word "Claude" in the table texts with the name of the player in seat 2 (`names()` in the view). Keep engine texts in the form "Claude does X".
- The amendment job runs `claude -p` in this directory with write permission. Do not edit files, pull or restart the server while a job runs. The Chat tab and the table `jobs` show a job that runs.
- A stopped or failed job can leave changed files in the working copy. Check `git status` before a pull.
- `view.html` of a ruleset is a fragment. It starts with `<div class="page" id="page">` and has no `<body>`.
- The play area has a height fit in `public/shell.js` (`fit()`), which sets `--fit` and `--play-h`. A new block in the table changes the height, so check the window fit after each layout change.
