-- Additive only; no existing learner or course tables are touched.
CREATE TABLE IF NOT EXISTS learner_accounts (
  account_id TEXT PRIMARY KEY NOT NULL,
  revision INTEGER NOT NULL CHECK(revision > 0),
  saved_at INTEGER NOT NULL,
  byte_count INTEGER NOT NULL CHECK(byte_count BETWEEN 1 AND 4194304),
  chunk_count INTEGER NOT NULL CHECK(chunk_count BETWEEN 1 AND 16),
  digest TEXT NOT NULL,
  write_id TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS learner_snapshot_chunks (
  account_id TEXT NOT NULL REFERENCES learner_accounts(account_id) ON DELETE CASCADE,
  revision INTEGER NOT NULL,
  part INTEGER NOT NULL CHECK(part BETWEEN 0 AND 15),
  payload TEXT NOT NULL,
  PRIMARY KEY(account_id, revision, part)
);
CREATE TABLE IF NOT EXISTS learner_sessions (
  session_hash TEXT PRIMARY KEY NOT NULL,
  account_id TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS learner_sessions_expiry ON learner_sessions(expires_at);
