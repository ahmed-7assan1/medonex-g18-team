-- NOT APPLIED. Needs the owner's yes before running against the live D1.
-- Needed by the open references endpoints (POST /api/open/refs, PUT /api/open/refs/:id).
-- Without this table the new endpoints answer 503 and change nothing (fail closed).
-- Additive only: creates one new table, touches no existing table or row.
CREATE TABLE IF NOT EXISTS refs_audit (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts INTEGER NOT NULL,
  action TEXT NOT NULL,        -- 'add' | 'edit'
  ref_id INTEGER,
  old_json TEXT,               -- previous values (null for add)
  new_json TEXT,               -- new values
  actor TEXT,                  -- 'anon' or 'user:<site user id>'
  ip TEXT                      -- salted SHA-256 prefix, not the raw IP
);
