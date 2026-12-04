BEGIN;
ALTER TABLE rolling_papers ADD COLUMN IF NOT EXISTS border_color text;
CREATE TABLE IF NOT EXISTS rolling_pages (
  recipient text PRIMARY KEY,
  outline text NOT NULL DEFAULT 'honey'
);
ALTER TABLE rolling_pages ADD COLUMN IF NOT EXISTS hero text;
ALTER TABLE rolling_pages ADD COLUMN IF NOT EXISTS diameter integer DEFAULT 176;
ALTER TABLE rolling_papers ADD COLUMN IF NOT EXISTS diameter integer DEFAULT 154;
ALTER TABLE rolling_papers ALTER COLUMN message TYPE text;
INSERT INTO rolling_pages (recipient) SELECT DISTINCT recipient FROM rolling_papers ON CONFLICT DO NOTHING;
ALTER TABLE rolling_papers ADD COLUMN IF NOT EXISTS shape text NOT NULL DEFAULT 'circle',
  ADD COLUMN IF NOT EXISTS font text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS size integer NOT NULL DEFAULT 12;
-- The existing messages table uses recipient names as page keys.
ALTER TABLE rolling_papers DROP CONSTRAINT IF EXISTS rolling_papers_page_fk;
ALTER TABLE rolling_papers ADD CONSTRAINT rolling_papers_page_fk FOREIGN KEY (recipient)
  REFERENCES rolling_pages(recipient) ON UPDATE CASCADE ON DELETE CASCADE;
COMMIT;
