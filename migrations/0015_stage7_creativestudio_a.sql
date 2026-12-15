CREATE TABLE `cs_assets` (
	`id` varchar(36) NOT NULL,
	`tenant_id` varchar(36) NOT NULL,
	`workspace_id` varchar(36) NOT NULL,
	`user_id` varchar(191) NOT NULL,
	`kind` enum('upload','generated') NOT NULL,
	`tool` varchar(32),
	`name` varchar(120) NOT NULL,
	`parent_id` varchar(36),
	`mime` varchar(64) NOT NULL,
	`width` int,
	`height` int,
	`bytes` int NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `cs_assets_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `cs_assets_ws_idx` ON `cs_assets` (`tenant_id`,`workspace_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `cs_assets_user_idx` ON `cs_assets` (`tenant_id`,`user_id`);