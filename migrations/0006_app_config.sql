-- App-wide config set by the admin dashboard (e.g. Google Agency Group ID).
CREATE TABLE IF NOT EXISTS `app_config` (
  `key` text PRIMARY KEY NOT NULL,
  `value` text NOT NULL,
  `updated_at` integer NOT NULL
);
