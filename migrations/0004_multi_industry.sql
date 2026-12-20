-- Multi-industry port (2026-12-20, Option A).
-- The zip's sound idea — a validated industry identity that tailors
-- vocabulary, seeds and AI prompts — lands in the normalized schema.
-- Its unsound parts do NOT: no app_states JSON blob, no users/sessions
-- duplication (Better Auth owns identity; business owns profile/plan).
-- Additive only. NOT applied remotely yet — awaiting owner approval
-- (apply together with 0003, in order).

ALTER TABLE `business` ADD COLUMN `industry` text DEFAULT 'hvac' NOT NULL;
--> statement-breakpoint
ALTER TABLE `business` ADD COLUMN `industry_label` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `business` ADD COLUMN `city` text DEFAULT '' NOT NULL;
--> statement-breakpoint

-- Workers AI draft rate limiting (15/min/business, PRD §9). The claim is
-- a single conditional INSERT (see src/ai.ts), so concurrent requests
-- cannot both slip past the cap the way count-then-log could.
CREATE TABLE `ai_draft_log` (
	`id` integer PRIMARY KEY AUTOINCREMENT,
	`business_id` text NOT NULL,
	`model` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`business_id`) REFERENCES `business`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `ai_draft_log_business_created` ON `ai_draft_log` (`business_id`, `created_at`);
