-- UTC epoch seconds. IDs are assigned by the producer before retrying.
CREATE TABLE users (
 id TEXT PRIMARY KEY NOT NULL, username TEXT NOT NULL UNIQUE,
 password_hash TEXT NOT NULL
);
CREATE TABLE sessions (
 token_hash TEXT PRIMARY KEY NOT NULL, user_id TEXT NOT NULL REFERENCES users(id),
 expires_at INTEGER NOT NULL
);
CREATE TABLE machines (
 id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL,
 device_token_hash TEXT NOT NULL UNIQUE, last_seen INTEGER
);
CREATE TABLE members (
 machine_id TEXT NOT NULL REFERENCES machines(id), user_id TEXT NOT NULL REFERENCES users(id),
 role TEXT NOT NULL CHECK(role IN ('owner','operator','viewer')),
 PRIMARY KEY(machine_id,user_id)
);
CREATE TABLE machine_settings (
 machine_id TEXT NOT NULL REFERENCES machines(id), version INTEGER NOT NULL CHECK(version>0),
 config TEXT NOT NULL CHECK(json_valid(config)), created_at INTEGER NOT NULL,
 applied_at INTEGER, rejection TEXT, CHECK(applied_at IS NULL OR rejection IS NULL),
 PRIMARY KEY(machine_id,version)
);
CREATE TABLE machine_status (
 machine_id TEXT PRIMARY KEY NOT NULL REFERENCES machines(id),
 recorded_at INTEGER NOT NULL, payload TEXT NOT NULL CHECK(json_valid(payload))
);
CREATE TABLE telemetry_history (
 machine_id TEXT NOT NULL REFERENCES machines(id), recorded_at INTEGER NOT NULL,
 payload TEXT NOT NULL CHECK(json_valid(payload)), PRIMARY KEY(machine_id,recorded_at)
);
CREATE TABLE transactions (
 machine_id TEXT NOT NULL, id TEXT NOT NULL, occurred_at INTEGER NOT NULL,
 amount_baht INTEGER NOT NULL CHECK(amount_baht IN (1,2,5)),
 pulse_count INTEGER NOT NULL CHECK(pulse_count>0), granted_seconds INTEGER NOT NULL CHECK(granted_seconds>0),
 config_version INTEGER NOT NULL, session_id TEXT NOT NULL,
 PRIMARY KEY(machine_id,id),
 FOREIGN KEY(machine_id,config_version) REFERENCES machine_settings(machine_id,version)
);
CREATE INDEX payment_time ON transactions(machine_id,occurred_at);
CREATE TABLE dispense_sessions (
 machine_id TEXT NOT NULL REFERENCES machines(id), id TEXT NOT NULL,
 ended_at INTEGER NOT NULL, duration_seconds INTEGER NOT NULL CHECK(duration_seconds>=0),
 volume_ml INTEGER CHECK(volume_ml>=0), source TEXT NOT NULL CHECK(source IN ('meter','estimate','unknown')),
 outcome TEXT NOT NULL CHECK(outcome IN ('completed','cancelled','fault')),
 CHECK((source='unknown')=(volume_ml IS NULL)),
 PRIMARY KEY(machine_id,id)
);
CREATE INDEX dispense_time ON dispense_sessions(machine_id,ended_at);
CREATE TABLE alerts (
 machine_id TEXT NOT NULL REFERENCES machines(id), id TEXT NOT NULL,
 code TEXT NOT NULL, severity TEXT NOT NULL CHECK(severity IN ('info','warning','critical')),
 opened_at INTEGER NOT NULL, resolved_at INTEGER CHECK(resolved_at>=opened_at),
 ack_by TEXT REFERENCES users(id), ack_at INTEGER, PRIMARY KEY(machine_id,id)
);
CREATE UNIQUE INDEX active_fault ON alerts(machine_id,code) WHERE resolved_at IS NULL;
CREATE TABLE line_pairings (
 code_hash TEXT PRIMARY KEY NOT NULL, machine_id TEXT NOT NULL, user_id TEXT NOT NULL,
 expires_at INTEGER NOT NULL,
 FOREIGN KEY(machine_id,user_id) REFERENCES members(machine_id,user_id) ON DELETE CASCADE
);
CREATE TABLE line_recipients (
 machine_id TEXT NOT NULL, user_id TEXT NOT NULL, line_id TEXT NOT NULL,
 PRIMARY KEY(machine_id,line_id), FOREIGN KEY(machine_id,user_id) REFERENCES members(machine_id,user_id) ON DELETE CASCADE
);
CREATE TABLE notification_logs (
 machine_id TEXT NOT NULL REFERENCES machines(id), line_id TEXT NOT NULL, event_key TEXT NOT NULL,
 state TEXT NOT NULL CHECK(state IN ('pending','sent','failed')), updated_at INTEGER NOT NULL,
 PRIMARY KEY(machine_id,line_id,event_key)
);
CREATE TABLE commands (
 machine_id TEXT NOT NULL, id TEXT NOT NULL, requested_by TEXT NOT NULL,
 action TEXT NOT NULL CHECK(action IN ('lightOn','lightOff','lightAuto','pauseSales','resumeSales','restart')),
 created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL CHECK(expires_at>created_at),
 result TEXT CHECK(result IN ('done','rejected','failed')), reason TEXT,
 PRIMARY KEY(machine_id,id), FOREIGN KEY(machine_id) REFERENCES machines(id),
 FOREIGN KEY(requested_by) REFERENCES users(id)
);
CREATE TABLE maintenance (
 machine_id TEXT NOT NULL REFERENCES machines(id), id TEXT NOT NULL,
 performed_at INTEGER NOT NULL, note TEXT NOT NULL, PRIMARY KEY(machine_id,id)
);
CREATE TABLE audit_logs (
 id INTEGER PRIMARY KEY, machine_id TEXT NOT NULL REFERENCES machines(id),
 user_id TEXT REFERENCES users(id), action TEXT NOT NULL, occurred_at INTEGER NOT NULL
);
-- Aggregate each stream separately to avoid multiplying coins by dispense count.
CREATE VIEW daily_reports AS
SELECT machine_id, date(ts,'unixepoch','+7 hours') AS local_day,
 sum(baht) AS revenue_baht, sum(baht=1) AS ones, sum(baht=2) AS twos,
 sum(baht=5) AS fives, sum(dispensed) AS sessions,
 sum(measured) AS measured_ml, sum(estimated) AS estimated_ml, sum(missing) AS unknown_sessions
FROM (
 SELECT machine_id, occurred_at ts, amount_baht baht, 0 dispensed, 0 measured, 0 estimated, 0 missing FROM transactions
 UNION ALL
 SELECT machine_id, ended_at, 0, 1, iif(source='meter',volume_ml,0),
 iif(source='estimate',volume_ml,0), source='unknown' FROM dispense_sessions
) GROUP BY machine_id,local_day;
