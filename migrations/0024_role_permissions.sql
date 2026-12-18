CREATE TABLE `role_permissions` (
	`id` varchar(36) NOT NULL,
	`tenant_id` varchar(36) NOT NULL,
	`role` enum('editor','support','finance') NOT NULL,
	`item_key` varchar(64) NOT NULL,
	`level` enum('none','view','manage') NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `role_permissions_id` PRIMARY KEY(`id`),
	CONSTRAINT `role_permissions_uq` UNIQUE(`tenant_id`,`role`,`item_key`)
);
