-- ALREADY APPLIED on live (run once; SQLite has no IF NOT EXISTS for ADD COLUMN).
ALTER TABLE members ADD COLUMN avatar TEXT;
ALTER TABLE members ADD COLUMN avatar_at INTEGER;
