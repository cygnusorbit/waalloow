ALTER TABLE `two_factor` ADD `verified` boolean DEFAULT true;--> statement-breakpoint
ALTER TABLE `two_factor` ADD `failed_verification_count` int DEFAULT 0;--> statement-breakpoint
ALTER TABLE `two_factor` ADD `locked_until` timestamp;