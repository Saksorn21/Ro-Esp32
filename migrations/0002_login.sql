CREATE INDEX session_expiry ON sessions(expires_at);
CREATE TABLE login_limits (
  bucket TEXT PRIMARY KEY NOT NULL,
  attempts INTEGER NOT NULL,
  reset_at INTEGER NOT NULL
);
CREATE INDEX login_expiry ON login_limits(reset_at);
CREATE INDEX member_lookup ON members(user_id,machine_id);
CREATE INDEX pending_commands ON commands(machine_id,expires_at) WHERE result IS NULL;
