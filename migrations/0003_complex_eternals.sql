CREATE TABLE `bs_projects` (
	`id` varchar(36) NOT NULL,
	`tenant_id` varchar(36) NOT NULL,
	`user_id` varchar(191) NOT NULL,
	`brand_name` varchar(80) NOT NULL,
	`brand_color` varchar(7) NOT NULL,
	`style` varchar(32) NOT NULL,
	`status` enum('draft','sample_ready','awaiting_payment','purchased') NOT NULL DEFAULT 'draft',
	`order_id` varchar(36),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `bs_projects_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `email_optins` (
	`id` varchar(36) NOT NULL,
	`tenant_id` varchar(36) NOT NULL,
	`email` varchar(191) NOT NULL,
	`user_id` varchar(191),
	`source` varchar(64) NOT NULL,
	`consent_text` varchar(500) NOT NULL,
	`opted_out_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `email_optins_id` PRIMARY KEY(`id`),
	CONSTRAINT `email_optins_uq` UNIQUE(`tenant_id`,`email`)
);
--> statement-breakpoint
CREATE INDEX `bs_projects_user_idx` ON `bs_projects` (`tenant_id`,`user_id`,`created_at`);