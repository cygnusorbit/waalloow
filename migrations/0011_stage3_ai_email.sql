CREATE TABLE `ai_usage` (
	`id` varchar(36) NOT NULL,
	`tenant_id` varchar(36) NOT NULL,
	`module` varchar(40) NOT NULL,
	`action` varchar(20) NOT NULL,
	`provider` varchar(40) NOT NULL,
	`status` enum('ok','failed') NOT NULL,
	`cost` int NOT NULL DEFAULT 0,
	`currency` varchar(3) NOT NULL DEFAULT 'USD',
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `ai_usage_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `email_suppressions` (
	`id` varchar(36) NOT NULL,
	`tenant_id` varchar(36) NOT NULL,
	`email` varchar(191) NOT NULL,
	`reason` enum('bounce','complaint','manual') NOT NULL,
	`note` varchar(191),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `email_suppressions_id` PRIMARY KEY(`id`),
	CONSTRAINT `email_suppressions_uq` UNIQUE(`tenant_id`,`email`)
);
--> statement-breakpoint
CREATE INDEX `ai_usage_tenant_time_idx` ON `ai_usage` (`tenant_id`,`created_at`);