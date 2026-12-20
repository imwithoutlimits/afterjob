-- AfterJob — Cloudflare D1 schema
-- Apply with:  wrangler d1 execute afterjob-db --remote --file=db/schema.sql
--            (add --local for development)

CREATE TABLE IF NOT EXISTS users (
  id            TEXT PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  salt          TEXT NOT NULL,
  name          TEXT NOT NULL DEFAULT '',
  plan          TEXT NOT NULL DEFAULT 'trial',        -- trial | starter | pro
  trial_ends    INTEGER NOT NULL,                     -- epoch ms
  industry      TEXT,                                 -- industry id from js/industries.js
  company       TEXT NOT NULL DEFAULT '',
  city          TEXT NOT NULL DEFAULT '',
  phone         TEXT NOT NULL DEFAULT '',
  created_at    INTEGER NOT NULL                      -- epoch ms
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,                        -- sha256(token), token lives only in the cookie
  user_id    TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user    ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expiry  ON sessions(expires_at);

CREATE TABLE IF NOT EXISTS app_states (
  user_id    TEXT PRIMARY KEY,
  data       TEXT NOT NULL,                           -- full client state JSON (v1)
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS subscriptions (
  id                    TEXT PRIMARY KEY,
  user_id               TEXT NOT NULL,
  creem_checkout_id     TEXT,
  creem_customer_id     TEXT,
  creem_subscription_id TEXT UNIQUE,
  product_id            TEXT,
  plan                  TEXT,                          -- starter | pro
  cycle                 TEXT,                          -- monthly | annual
  status                TEXT NOT NULL,                 -- checkout_pending | active | canceled | past_due | expired
  current_period_end    INTEGER,
  created_at            INTEGER NOT NULL,
  updated_at            INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_subs_user ON subscriptions(user_id);

CREATE TABLE IF NOT EXISTS ai_log (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  model      TEXT
);
CREATE INDEX IF NOT EXISTS idx_ai_log_user_time ON ai_log(user_id, created_at);

CREATE TABLE IF NOT EXISTS webhook_events (
  id          TEXT PRIMARY KEY,                       -- Creem event id (idempotency)
  event_type  TEXT,
  received_at INTEGER NOT NULL
);
