-- AfterJob app data (step 5): business profile, settings, reviews, events.
-- One account = one business location in the MVP (PRD), enforced by the
-- UNIQUE constraint on business.user_id.
CREATE TABLE `business` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`company` text DEFAULT '' NOT NULL,
	`vertical` text DEFAULT 'HVAC' NOT NULL,
	`phone` text DEFAULT '' NOT NULL,
	`plan` text DEFAULT 'trial' NOT NULL,
	`trial_ends_at` integer NOT NULL,
	`onboarding_step` integer DEFAULT 0 NOT NULL,
	`onboarding_complete` integer DEFAULT false NOT NULL,
	`google_status` text DEFAULT 'disconnected' NOT NULL,
	`google_location_name` text DEFAULT '' NOT NULL,
	`google_location_id` text DEFAULT '' NOT NULL,
	`google_review_link` text DEFAULT '' NOT NULL,
	`google_last_sync_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `business_user_id_unique` ON `business` (`user_id`);
--> statement-breakpoint
CREATE TABLE `settings` (
	`business_id` text PRIMARY KEY NOT NULL,
	`notify_email_every_new` integer DEFAULT false NOT NULL,
	`notify_email_negative` integer DEFAULT true NOT NULL,
	`notify_sms_negative` integer DEFAULT true NOT NULL,
	`notify_push` integer DEFAULT true NOT NULL,
	`sound_enabled` integer DEFAULT true NOT NULL,
	`tone_positive` text DEFAULT 'steel-chime' NOT NULL,
	`tone_negative` text DEFAULT 'urgent-pulse' NOT NULL,
	`tone_negative_enabled` integer DEFAULT true NOT NULL,
	`volume` real DEFAULT 0.8 NOT NULL,
	`ai_voice_notes` text DEFAULT '' NOT NULL,
	`ai_voice_example` text DEFAULT '' NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`business_id`) REFERENCES `business`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `review` (
	`id` text PRIMARY KEY NOT NULL,
	`business_id` text NOT NULL,
	`platform` text DEFAULT 'google' NOT NULL,
	`external_id` text,
	`rating` integer NOT NULL,
	`author` text DEFAULT '' NOT NULL,
	`text` text DEFAULT '' NOT NULL,
	`is_read` integer DEFAULT false NOT NULL,
	`status` text DEFAULT 'needs-reply' NOT NULL,
	`reply_text` text DEFAULT '' NOT NULL,
	`replied_at` integer,
	`ai_draft` text DEFAULT '' NOT NULL,
	`ai_draft_updated_at` integer,
	`draft_variant` integer DEFAULT 0 NOT NULL,
	`review_created_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`business_id`) REFERENCES `business`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `review_business_id_idx` ON `review` (`business_id`,`review_created_at`);
--> statement-breakpoint
CREATE UNIQUE INDEX `review_business_external_unique` ON `review` (`business_id`,`platform`,`external_id`);
--> statement-breakpoint
CREATE TABLE `analytics_event` (
	`id` text PRIMARY KEY NOT NULL,
	`business_id` text NOT NULL,
	`event` text NOT NULL,
	`meta_json` text DEFAULT '{}' NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`business_id`) REFERENCES `business`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `analytics_event_business_idx` ON `analytics_event` (`business_id`,`created_at`);
