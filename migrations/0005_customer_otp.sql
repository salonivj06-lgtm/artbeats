CREATE TABLE IF NOT EXISTS shopper_accounts (
  id TEXT PRIMARY KEY NOT NULL,
  email TEXT UNIQUE NOT NULL,
  cart TEXT NOT NULL DEFAULT '[]',
  cart_version INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS shopper_sessions (
  token_hash TEXT PRIMARY KEY NOT NULL,
  customer_id TEXT NOT NULL REFERENCES shopper_accounts(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS shopper_session_expiry ON shopper_sessions(expires_at);

CREATE TABLE IF NOT EXISTS customer_email_codes (
  id TEXT PRIMARY KEY NOT NULL,
  email TEXT NOT NULL,
  code_mac TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  tries INTEGER NOT NULL DEFAULT 0,
  consumed INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS customer_email_code_expiry ON customer_email_codes(expires_at);
