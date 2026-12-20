CREATE TABLE IF NOT EXISTS login_attempts (
  id TEXT PRIMARY KEY,
  identity_hash TEXT NOT NULL,
  attempted_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  success INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_login_attempts_identity_time ON login_attempts(identity_hash, attempted_at);
CREATE INDEX IF NOT EXISTS idx_tasks_status_due ON tasks(status, due_date);
