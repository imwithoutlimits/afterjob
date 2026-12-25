-- Owner cleared demo/seed reviews: seeds must never regenerate
-- (relogin, industry switch) unless demo data is explicitly reset.
ALTER TABLE `business` ADD COLUMN `demo_cleared_at` integer;
