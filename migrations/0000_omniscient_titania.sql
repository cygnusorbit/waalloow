CREATE TABLE `audit_log` (
	`id` varchar(36) NOT NULL,
	`tenant_id` varchar(36) NOT NULL,
	`actor_id` varchar(36) NOT NULL,
	`impersonator_id` varchar(36),
	`action` varchar(100) NOT NULL,
	`target` varchar(191),
	`detail` json,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `audit_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `menu_order` (
	`id` varchar(36) NOT NULL,
	`tenant_id` varchar(36) NOT NULL,
	`surface` enum('app','tenant','admin') NOT NULL,
	`parent_key` varchar(100) NOT NULL DEFAULT '',
	`item_key` varchar(100) NOT NULL,
	`position` int NOT NULL,
	CONSTRAINT `menu_order_id` PRIMARY KEY(`id`),
	CONSTRAINT `menu_order_uq` UNIQUE(`tenant_id`,`surface`,`parent_key`,`item_key`)
);
--> statement-breakpoint
CREATE TABLE `tenant_contracts` (
	`id` varchar(36) NOT NULL,
	`tenant_id` varchar(36) NOT NULL,
	`starts_at` timestamp,
	`renews_at` timestamp,
	`term_months` int,
	`limit_overrides` json,
	`notes` varchar(2000),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `tenant_contracts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `tenant_domains` (
	`id` varchar(36) NOT NULL,
	`tenant_id` varchar(36) NOT NULL,
	`host` varchar(253) NOT NULL,
	`verified_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `tenant_domains_id` PRIMARY KEY(`id`),
	CONSTRAINT `tenant_domains_host_uq` UNIQUE(`host`)
);
--> statement-breakpoint
CREATE TABLE `tenant_settings` (
	`tenant_id` varchar(36) NOT NULL,
	`business_name` varchar(191),
	`legal_name` varchar(191),
	`contact_email` varchar(191),
	`country` varchar(2),
	`region` varchar(100),
	`tax_id` varchar(64),
	`currency` varchar(3),
	`timezone` varchar(64),
	`language` varchar(16),
	`tax_mode` enum('inclusive','exclusive'),
	`invoice_prefix` varchar(16),
	`extra` json,
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `tenant_settings_tenant_id` PRIMARY KEY(`tenant_id`)
);
--> statement-breakpoint
CREATE TABLE `tenants` (
	`id` varchar(36) NOT NULL,
	`type` enum('platform','direct','enterprise','white_label') NOT NULL,
	`status` enum('active','suspended','terminated') NOT NULL DEFAULT 'active',
	`name` varchar(191) NOT NULL,
	`parent_id` varchar(36),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `tenants_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `workspaces` (
	`id` varchar(36) NOT NULL,
	`tenant_id` varchar(36) NOT NULL,
	`name` varchar(191) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `workspaces_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `audit_log_tenant_idx` ON `audit_log` (`tenant_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `tenant_contracts_tenant_idx` ON `tenant_contracts` (`tenant_id`);--> statement-breakpoint
CREATE INDEX `tenant_domains_tenant_idx` ON `tenant_domains` (`tenant_id`);--> statement-breakpoint
CREATE INDEX `workspaces_tenant_idx` ON `workspaces` (`tenant_id`);