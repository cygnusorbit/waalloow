CREATE TABLE `coupons` (
	`id` varchar(36) NOT NULL,
	`tenant_id` varchar(36) NOT NULL,
	`code` varchar(40) NOT NULL,
	`kind` enum('percent','fixed') NOT NULL,
	`value` int NOT NULL,
	`currency` varchar(3),
	`max_uses` int,
	`used` int NOT NULL DEFAULT 0,
	`expires_at` timestamp,
	`active` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `coupons_id` PRIMARY KEY(`id`),
	CONSTRAINT `coupons_code_uq` UNIQUE(`tenant_id`,`code`)
);
--> statement-breakpoint
CREATE TABLE `redirects` (
	`id` varchar(36) NOT NULL,
	`tenant_id` varchar(36) NOT NULL,
	`from_path` varchar(255) NOT NULL,
	`to_url` varchar(500) NOT NULL,
	`permanent` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `redirects_id` PRIMARY KEY(`id`),
	CONSTRAINT `redirects_from_uq` UNIQUE(`tenant_id`,`from_path`)
);
--> statement-breakpoint
ALTER TABLE `user_subscriptions` MODIFY COLUMN `status` enum('active','past_due','canceled','expired') NOT NULL DEFAULT 'active';--> statement-breakpoint
ALTER TABLE `invoices` ADD `seq` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `orders` ADD `coupon_code` varchar(40);--> statement-breakpoint
ALTER TABLE `orders` ADD `discount` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `payments` ADD `payment_ref` varchar(191);--> statement-breakpoint
ALTER TABLE `user_subscriptions` ADD `customer_ref` varchar(191);--> statement-breakpoint
ALTER TABLE `user_subscriptions` ADD `grace_until` timestamp;--> statement-breakpoint
ALTER TABLE `invoices` ADD CONSTRAINT `invoices_order_uq` UNIQUE(`tenant_id`,`order_id`);--> statement-breakpoint
ALTER TABLE `invoices` ADD CONSTRAINT `invoices_seq_uq` UNIQUE(`tenant_id`,`seq`);