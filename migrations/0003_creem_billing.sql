-- AfterJob Creem billing (2026-12-20).
-- Confirmed Founding terms encoded in src/billing.ts:
--   Founding Starter $29/mo locked for life, Founding Pro $49/mo locked
--   for life, 14-day free trial, optional $999 lifetime Pro capped at
--   10 spots (one location, fair-use). Public prices remain $59/$89.
-- This migration is additive only: new columns with defaults, new tables.
-- No existing rows are rewritten.

ALTER TABLE `business` ADD COLUMN `billing_status` text DEFAULT 'trial' NOT NULL;
--> statement-breakpoint
ALTER TABLE `business` ADD COLUMN `billing_plan_key` text;
--> statement-breakpoint
ALTER TABLE `business` ADD COLUMN `plan_price_cents` integer;
--> statement-breakpoint
ALTER TABLE `business` ADD COLUMN `founding_lifetime` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE `business` ADD COLUMN `creem_customer_id` text;
--> statement-breakpoint
ALTER TABLE `business` ADD COLUMN `creem_subscription_id` text;
--> statement-breakpoint
ALTER TABLE `business` ADD COLUMN `current_period_end_at` integer;
--> statement-breakpoint

-- The founding lifetime ledger. Exactly 10 spot rows exist, seeded below,
-- and spot_number is constrained to 1..10, so an 11th spot cannot be
-- created even by a buggy or racing writer. A spot is claimed by ONE
-- atomic conditional UPDATE (see src/billing.ts): the UPDATE only matches
-- a spot that is available or whose reservation has expired, so two
-- concurrent claims can never take the same spot, and the partial unique
-- index means one business can never hold two spots.
CREATE TABLE `founding_lifetime_spot` (
	`spot_number` integer PRIMARY KEY NOT NULL CHECK (`spot_number` BETWEEN 1 AND 10),
	`status` text DEFAULT 'available' NOT NULL CHECK (`status` IN ('available', 'reserved', 'claimed')),
	`business_id` text,
	`creem_order_id` text,
	`reserved_until` integer,
	`claimed_at` integer,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`business_id`) REFERENCES `business`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `founding_lifetime_spot_business_unique`
	ON `founding_lifetime_spot` (`business_id`) WHERE `business_id` IS NOT NULL;
--> statement-breakpoint
INSERT INTO `founding_lifetime_spot` (`spot_number`, `status`, `updated_at`) VALUES
	(1, 'available', 0), (2, 'available', 0), (3, 'available', 0),
	(4, 'available', 0), (5, 'available', 0), (6, 'available', 0),
	(7, 'available', 0), (8, 'available', 0), (9, 'available', 0),
	(10, 'available', 0);
--> statement-breakpoint

-- Businesses that paid for lifetime after the cap was reached (or asked to
-- join when full). One row per business; refund handling is manual and
-- flagged via business.billing_status = 'lifetime_waitlisted_refund_due'.
CREATE TABLE `founding_lifetime_waitlist` (
	`business_id` text PRIMARY KEY NOT NULL,
	`creem_order_id` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`business_id`) REFERENCES `business`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint

-- Webhook idempotency ledger. Creem delivers at-least-once (5 attempts),
-- automatic retries keep the event id, but a manual dashboard resend gets
-- a NEW event id — so dedupe_key also covers the underlying object
-- (checkout order / paid transaction) where one exists.
CREATE TABLE `billing_event` (
	`event_id` text PRIMARY KEY NOT NULL,
	`dedupe_key` text NOT NULL,
	`event_type` text NOT NULL,
	`business_id` text,
	`result` text DEFAULT 'processing' NOT NULL,
	`payload_json` text NOT NULL,
	`created_at` integer NOT NULL,
	`processed_at` integer
);
--> statement-breakpoint
CREATE UNIQUE INDEX `billing_event_dedupe_unique` ON `billing_event` (`dedupe_key`);
--> statement-breakpoint

-- Checkout attempts we created, keyed by the request_id sent to Creem.
CREATE TABLE `checkout_attempt` (
	`request_id` text PRIMARY KEY NOT NULL,
	`business_id` text NOT NULL,
	`plan_key` text NOT NULL,
	`creem_product_id` text NOT NULL,
	`creem_checkout_id` text,
	`status` text DEFAULT 'created' NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`business_id`) REFERENCES `business`(`id`) ON UPDATE no action ON DELETE cascade
);
