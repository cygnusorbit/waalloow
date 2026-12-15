CREATE TABLE `ghl_inbound_events` (
	`id` varchar(36) NOT NULL,
	`tenant_id` varchar(36) NOT NULL,
	`webhook_id` varchar(100) NOT NULL,
	`type` varchar(60) NOT NULL,
	`result` varchar(60) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `ghl_inbound_events_id` PRIMARY KEY(`id`),
	CONSTRAINT `ghl_inbound_uq` UNIQUE(`tenant_id`,`webhook_id`)
);
--> statement-breakpoint
CREATE TABLE `notification_events` (
	`id` varchar(36) NOT NULL,
	`tenant_id` varchar(36) NOT NULL,
	`rule_id` varchar(36) NOT NULL,
	`variant_key` varchar(20) NOT NULL,
	`event` enum('view','click','dismiss') NOT NULL,
	`subject` varchar(64) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `notification_events_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `notification_rules` (
	`id` varchar(36) NOT NULL,
	`tenant_id` varchar(36) NOT NULL,
	`name` varchar(80) NOT NULL,
	`audience` enum('all','free','paid') NOT NULL DEFAULT 'free',
	`trigger` enum('always','credits_low','new_signup') NOT NULL DEFAULT 'always',
	`trigger_value` int NOT NULL DEFAULT 0,
	`variants` text NOT NULL,
	`frequency_hours` int NOT NULL DEFAULT 24,
	`starts_at` timestamp,
	`ends_at` timestamp,
	`enabled` boolean NOT NULL DEFAULT false,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `notification_rules_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `ghl_inbound_tenant_idx` ON `ghl_inbound_events` (`tenant_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `notification_events_rule_idx` ON `notification_events` (`tenant_id`,`rule_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `notification_events_subject_idx` ON `notification_events` (`tenant_id`,`rule_id`,`subject`,`event`);--> statement-breakpoint
CREATE INDEX `notification_rules_tenant_idx` ON `notification_rules` (`tenant_id`,`enabled`);