-- ALREADY APPLIED on live (the worker also creates these on first request).
CREATE TABLE IF NOT EXISTS settings (k TEXT PRIMARY KEY, v TEXT);
CREATE TABLE IF NOT EXISTS rl (ip TEXT, ts INTEGER);
CREATE TABLE IF NOT EXISTS audit (id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, member_id INTEGER, old_name TEXT, new_name TEXT, photo TEXT, actor TEXT, ip TEXT);
INSERT OR IGNORE INTO settings(k,v) VALUES('open_edit','1');
