CREATE TABLE `user_subscriptions` (
	`id` varchar(36) NOT NULL,
	`tenant_id` varchar(36) NOT NULL,
	`user_id` varchar(191) NOT NULL,
	`plan_id` varchar(36) NOT NULL,
	`status` enum('active','canceled','expired') NOT NULL DEFAULT 'active',
	`source` enum('manual','stripe') NOT NULL,
	`external_id` varchar(191),
	`current_period_end` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `user_subscriptions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `plans` ADD `price_amount` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `plans` ADD `price_currency` varchar(3) DEFAULT 'USD' NOT NULL;--> statement-breakpoint
ALTER TABLE `plans` ADD `billing_interval` enum('month','year') DEFAULT 'month' NOT NULL;--> statement-breakpoint
CREATE INDEX `user_subscriptions_user_idx` ON `user_subscriptions` (`tenant_id`,`user_id`);--> statement-breakpoint
CREATE INDEX `user_subscriptions_ext_idx` ON `user_subscriptions` (`tenant_id`,`external_id`);