CREATE TABLE `staff_members` (
	`id` varchar(36) NOT NULL,
	`tenant_id` varchar(36) NOT NULL,
	`user_id` varchar(191) NOT NULL,
	`role` enum('editor','support','finance') NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `staff_members_id` PRIMARY KEY(`id`),
	CONSTRAINT `staff_members_uq` UNIQUE(`tenant_id`,`user_id`)
);
--> statement-breakpoint
CREATE TABLE `workspace_brand_kits` (
	`id` varchar(36) NOT NULL,
	`tenant_id` varchar(36) NOT NULL,
	`workspace_id` varchar(36) NOT NULL,
	`data` text NOT NULL,
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `workspace_brand_kits_id` PRIMARY KEY(`id`),
	CONSTRAINT `workspace_brand_kits_uq` UNIQUE(`workspace_id`)
);
--> statement-breakpoint
CREATE TABLE `workspace_invites` (
	`id` varchar(36) NOT NULL,
	`tenant_id` varchar(36) NOT NULL,
	`workspace_id` varchar(36) NOT NULL,
	`email` varchar(191) NOT NULL,
	`role` enum('admin','member','viewer') NOT NULL DEFAULT 'member',
	`token_hash` varchar(64) NOT NULL,
	`invited_by` varchar(191) NOT NULL,
	`expires_at` timestamp NOT NULL,
	`accepted_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `workspace_invites_id` PRIMARY KEY(`id`),
	CONSTRAINT `workspace_invites_token_uq` UNIQUE(`token_hash`)
);
--> statement-breakpoint
CREATE TABLE `workspace_members` (
	`id` varchar(36) NOT NULL,
	`tenant_id` varchar(36) NOT NULL,
	`workspace_id` varchar(36) NOT NULL,
	`user_id` varchar(191) NOT NULL,
	`role` enum('owner','admin','member','viewer') NOT NULL DEFAULT 'member',
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `workspace_members_id` PRIMARY KEY(`id`),
	CONSTRAINT `workspace_members_uq` UNIQUE(`workspace_id`,`user_id`)
);
--> statement-breakpoint
ALTER TABLE `workspaces` ADD `owner_user_id` varchar(191);--> statement-breakpoint
ALTER TABLE `workspaces` ADD CONSTRAINT `workspaces_owner_uq` UNIQUE(`tenant_id`,`owner_user_id`);--> statement-breakpoint
CREATE INDEX `workspace_invites_ws_idx` ON `workspace_invites` (`tenant_id`,`workspace_id`);--> statement-breakpoint
CREATE INDEX `workspace_members_user_idx` ON `workspace_members` (`tenant_id`,`user_id`);