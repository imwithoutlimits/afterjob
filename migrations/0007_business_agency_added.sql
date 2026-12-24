-- Agency-access verification workflow. The owner's click is only a claim:
-- pending_verification until the AfterJob admin checks the Google agency
-- account and verifies/rejects it. agency_added_at is the claim time.
ALTER TABLE `business` ADD COLUMN `agency_status` text DEFAULT 'not_added' NOT NULL;
--> statement-breakpoint
ALTER TABLE `business` ADD COLUMN `agency_added_at` integer;
--> statement-breakpoint
ALTER TABLE `business` ADD COLUMN `agency_verified_at` integer;
--> statement-breakpoint
ALTER TABLE `business` ADD COLUMN `agency_rejected_at` integer;
--> statement-breakpoint
ALTER TABLE `business` ADD COLUMN `agency_rejection_note` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `business` ADD COLUMN `agency_profile_name` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `business` ADD COLUMN `agency_profile_link` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `business` ADD COLUMN `agency_reviewed_by` text;
--> statement-breakpoint
ALTER TABLE `business` ADD COLUMN `agency_reviewed_at` integer;
--> statement-breakpoint
