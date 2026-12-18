CREATE TABLE `share_links` (
	`id` varchar(36) NOT NULL,
	`tenant_id` varchar(36) NOT NULL,
	`project_id` varchar(36) NOT NULL,
	`created_by` varchar(191) NOT NULL,
	`token_hash` varchar(64) NOT NULL,
	`expires_at` timestamp,
	`revoked_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `share_links_id` PRIMARY KEY(`id`),
	CONSTRAINT `share_links_token_uq` UNIQUE(`token_hash`)
);
--> statement-breakpoint
CREATE INDEX `share_links_project_idx` ON `share_links` (`tenant_id`,`project_id`,`created_at`);
