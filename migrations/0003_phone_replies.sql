CREATE TABLE IF NOT EXISTS inquiry_phone_alerts (
  inquiry_id TEXT PRIMARY KEY REFERENCES inquiries(id) ON DELETE CASCADE,
  message_sid TEXT UNIQUE,
  retry_after INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS inquiry_phone_replies (
  message_sid TEXT PRIMARY KEY,
  inquiry_id TEXT NOT NULL REFERENCES inquiries(id) ON DELETE CASCADE,
  completed_at TEXT
);
