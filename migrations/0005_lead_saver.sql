-- Lead Saver (missed-call text-back), outbound review requests, and
-- Google Business Profile post drafts (2026-12-21).
-- Additive only: new columns with defaults + new tables. Apply AFTER 0003
-- and 0004, in order. NOT applied remotely — awaiting owner approval.

ALTER TABLE `business` ADD COLUMN `twilio_number` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `business` ADD COLUMN `owner_mobile` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `business` ADD COLUMN `lead_saver_enabled` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE `business` ADD COLUMN `review_requests_enabled` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE `business` ADD COLUMN `review_request_delay_min` integer DEFAULT 120 NOT NULL;
--> statement-breakpoint
ALTER TABLE `business` ADD COLUMN `posts_enabled` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE `business` ADD COLUMN `timezone` text DEFAULT 'America/New_York' NOT NULL;
--> statement-breakpoint
ALTER TABLE `business` ADD COLUMN `quiet_start` text DEFAULT '21:00' NOT NULL;
--> statement-breakpoint
ALTER TABLE `business` ADD COLUMN `quiet_end` text DEFAULT '08:00' NOT NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX `business_twilio_number_unique` ON `business` (`twilio_number`) WHERE `twilio_number` <> '';
--> statement-breakpoint

CREATE TABLE `lead` (
	`id` text PRIMARY KEY NOT NULL,
	`business_id` text NOT NULL,
	`phone` text NOT NULL,
	`name` text DEFAULT '' NOT NULL,
	`job_type` text DEFAULT '' NOT NULL,
	`address` text DEFAULT '' NOT NULL,
	`urgency` text DEFAULT '' NOT NULL,
	`preferred_time` text DEFAULT '' NOT NULL,
	`status` text DEFAULT 'engaged' NOT NULL,
	`source` text DEFAULT 'missed-call' NOT NULL,
	`summary` text DEFAULT '' NOT NULL,
	`call_sid` text,
	`turns` integer DEFAULT 0 NOT NULL,
	`owner_notified_at` integer,
	`last_inbound_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`business_id`) REFERENCES `business`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `lead_business_created_idx` ON `lead` (`business_id`, `created_at`);
--> statement-breakpoint
CREATE INDEX `lead_business_phone_idx` ON `lead` (`business_id`, `phone`, `created_at`);
--> statement-breakpoint
CREATE UNIQUE INDEX `lead_business_call_sid_unique` ON `lead` (`business_id`, `call_sid`) WHERE `call_sid` IS NOT NULL;
--> statement-breakpoint

CREATE TABLE `review_request` (
	`id` text PRIMARY KEY NOT NULL,
	`business_id` text NOT NULL,
	`lead_id` text,
	`phone` text NOT NULL,
	`customer_name` text DEFAULT '' NOT NULL,
	`job_ref` text DEFAULT '' NOT NULL,
	`status` text DEFAULT 'scheduled' NOT NULL,
	`send_at` integer NOT NULL,
	`claimed_at` integer,
	`sent_at` integer,
	`error` text DEFAULT '' NOT NULL,
	`consent_attested` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`business_id`) REFERENCES `business`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `review_request_due_idx` ON `review_request` (`status`, `send_at`);
--> statement-breakpoint
CREATE INDEX `review_request_business_phone_idx` ON `review_request` (`business_id`, `phone`, `created_at`);
--> statement-breakpoint

CREATE TABLE `sms_message` (
	`id` text PRIMARY KEY NOT NULL,
	`business_id` text NOT NULL,
	`lead_id` text,
	`review_request_id` text,
	`phone` text NOT NULL,
	`direction` text NOT NULL,
	`purpose` text DEFAULT 'lead-reply' NOT NULL,
	`body` text DEFAULT '' NOT NULL,
	`twilio_sid` text,
	`status` text DEFAULT 'queued' NOT NULL,
	`error_code` text DEFAULT '' NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`business_id`) REFERENCES `business`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `sms_message_lead_idx` ON `sms_message` (`lead_id`, `created_at`);
--> statement-breakpoint
CREATE INDEX `sms_message_phone_idx` ON `sms_message` (`business_id`, `phone`, `created_at`);
--> statement-breakpoint
CREATE INDEX `sms_message_sid_idx` ON `sms_message` (`twilio_sid`);
--> statement-breakpoint

CREATE TABLE `sms_optout` (
	`business_id` text NOT NULL,
	`phone` text NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY (`business_id`, `phone`),
	FOREIGN KEY (`business_id`) REFERENCES `business`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint

CREATE TABLE `gbp_post` (
	`id` text PRIMARY KEY NOT NULL,
	`business_id` text NOT NULL,
	`kind` text DEFAULT 'tip' NOT NULL,
	`status` text DEFAULT 'draft' NOT NULL,
	`body` text DEFAULT '' NOT NULL,
	`source_review_id` text,
	`model` text DEFAULT '' NOT NULL,
	`external_id` text DEFAULT '' NOT NULL,
	`error` text DEFAULT '' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`approved_at` integer,
	`posted_at` integer,
	FOREIGN KEY (`business_id`) REFERENCES `business`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `gbp_post_business_idx` ON `gbp_post` (`business_id`, `created_at`);
