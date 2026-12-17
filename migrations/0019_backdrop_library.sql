CREATE TABLE `bs_backdrops` (
	`id` varchar(36) NOT NULL,
	`tenant_id` varchar(36) NOT NULL,
	`name` varchar(80) NOT NULL,
	`enabled` boolean NOT NULL DEFAULT true,
	`wall_x` int NOT NULL,
	`wall_y` int NOT NULL,
	`wall_w` int NOT NULL,
	`wall_h` int NOT NULL,
	`position` int NOT NULL DEFAULT 0,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `bs_backdrops_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `bs_backdrops_tenant_idx` ON `bs_backdrops` (`tenant_id`,`enabled`,`position`);
