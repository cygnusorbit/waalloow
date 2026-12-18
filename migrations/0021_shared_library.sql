CREATE TABLE `workspace_library` (
	`id` varchar(36) NOT NULL,
	`tenant_id` varchar(36) NOT NULL,
	`workspace_id` varchar(36) NOT NULL,
	`shared_by` varchar(191) NOT NULL,
	`project_id` varchar(36) NOT NULL,
	`name` varchar(120) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `workspace_library_id` PRIMARY KEY(`id`),
	CONSTRAINT `workspace_library_uq` UNIQUE(`workspace_id`,`project_id`)
);
--> statement-breakpoint
CREATE INDEX `workspace_library_ws_idx` ON `workspace_library` (`tenant_id`,`workspace_id`,`created_at`);
