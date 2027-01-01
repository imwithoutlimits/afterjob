-- Web Push subscriptions (src/push.ts). One row per browser/device;
-- endpoint is globally unique, re-subscribing upserts onto the owner.
CREATE TABLE IF NOT EXISTS `push_subscription` (
  `id` text PRIMARY KEY NOT NULL,
  `business_id` text NOT NULL,
  `user_id` text NOT NULL,
  `endpoint` text NOT NULL UNIQUE,
  `p256dh` text NOT NULL,
  `auth` text NOT NULL,
  `user_agent` text DEFAULT '' NOT NULL,
  `created_at` integer NOT NULL,
  `updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `push_subscription_business_idx`
  ON `push_subscription` (`business_id`);
