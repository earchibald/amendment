-- Schema version 1.
CREATE TABLE users (
  id INTEGER PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  pw_hash TEXT NOT NULL,
  roles TEXT NOT NULL DEFAULT 'user',          -- comma list: user, admin
  must_change INTEGER NOT NULL DEFAULT 0,
  prefs TEXT NOT NULL DEFAULT '{}',            -- JSON: sound, four, ...
  profile TEXT NOT NULL,                       -- JSON: gems, record, streak, loser
  created_at INTEGER NOT NULL,
  pw_changed_at INTEGER
);
CREATE TABLE sessions (
  id TEXT PRIMARY KEY,                         -- SHA-256 of the cookie token
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  csrf TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  last_seen INTEGER NOT NULL,
  ua TEXT
);
CREATE TABLE games (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  number INTEGER NOT NULL,                     -- game number of this user
  ruleset INTEGER NOT NULL,
  seed INTEGER NOT NULL,
  status TEXT NOT NULL,                        -- active, over, abandoned
  winner TEXT,
  seq INTEGER NOT NULL DEFAULT 0,
  drivers TEXT NOT NULL DEFAULT '{}',          -- JSON: which agent plays each seat
  state TEXT NOT NULL,                         -- JSON: full engine state
  created_at INTEGER NOT NULL,
  ended_at INTEGER
);
CREATE INDEX games_user ON games(user_id, id);
CREATE TABLE game_events (
  game_id INTEGER NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  seq INTEGER NOT NULL,
  seat TEXT NOT NULL,
  driver TEXT NOT NULL,
  intent TEXT NOT NULL,                        -- JSON
  at INTEGER NOT NULL,
  PRIMARY KEY (game_id, seq)
);
CREATE TABLE amendments (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  game_id INTEGER NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  winner TEXT NOT NULL,
  state TEXT NOT NULL,                         -- draft, awaiting, review, proposed, objected, accepted, implementing, done, failed, waived
  data TEXT NOT NULL DEFAULT '{}',             -- JSON: proposals, objection, notes, result
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE TABLE chat_messages (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL,                          -- user, agent, system
  agent TEXT,
  text TEXT NOT NULL,
  meta TEXT NOT NULL DEFAULT '{}',
  at INTEGER NOT NULL
);
CREATE TABLE jobs (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL,
  kind TEXT NOT NULL,                          -- chat, implement
  state TEXT NOT NULL,                         -- queued, running, done, failed, stopped
  amendment_id INTEGER,
  input TEXT NOT NULL,
  output TEXT NOT NULL DEFAULT '',
  error TEXT,
  created_at INTEGER NOT NULL,
  started_at INTEGER,
  ended_at INTEGER
);
CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE audit (
  id INTEGER PRIMARY KEY,
  at INTEGER NOT NULL,
  user_id INTEGER,
  action TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  ip TEXT
);
