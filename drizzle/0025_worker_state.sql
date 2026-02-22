CREATE TABLE IF NOT EXISTS worker_state (
  key TEXT PRIMARY KEY,
  value_int BIGINT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
--> statement-breakpoint
INSERT INTO worker_state (key, value_int) VALUES
  ('poll_cycles', 0),
  ('saved_check_cycle', 0),
  ('audit_cycle', 0),
  ('liked_sync_cycle', 0),
  ('token_keepalive_cycle', 0)
ON CONFLICT (key) DO NOTHING;
