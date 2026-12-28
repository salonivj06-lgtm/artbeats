CREATE TABLE IF NOT EXISTS customers (
  id TEXT PRIMARY KEY NOT NULL,
  username TEXT NOT NULL UNIQUE,
  password_salt TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  cart TEXT NOT NULL DEFAULT '[]',
  cart_version INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS customer_sessions (
  token_hash TEXT PRIMARY KEY NOT NULL,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS customer_session_expiry ON customer_sessions(expires_at);

CREATE TABLE IF NOT EXISTS customer_auth_attempts (
  scope TEXT PRIMARY KEY NOT NULL,
  reset_at INTEGER NOT NULL,
  attempts INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS customer_auth_attempt_expiry ON customer_auth_attempts(reset_at);
