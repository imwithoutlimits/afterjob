-- Persist dismissed inbox banners (Google-disconnected / trial-ended)
-- per business, so they don't reappear on every app open.
ALTER TABLE `settings` ADD COLUMN `dismissed_banners` text DEFAULT '' NOT NULL;
