CREATE TABLE `tenant_invoices` (
	`id` varchar(36) NOT NULL,
	`tenant_id` varchar(36) NOT NULL,
	`number` varchar(32) NOT NULL,
	`description` varchar(300) NOT NULL,
	`amount` int NOT NULL,
	`currency` varchar(3) NOT NULL,
	`due_at` timestamp,
	`status` enum('issued','paid','void') NOT NULL DEFAULT 'issued',
	`paid_at` timestamp,
	`paid_note` varchar(200),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `tenant_invoices_id` PRIMARY KEY(`id`),
	CONSTRAINT `tenant_invoices_number_uq` UNIQUE(`number`)
);
--> statement-breakpoint
CREATE INDEX `tenant_invoices_tenant_idx` ON `tenant_invoices` (`tenant_id`,`created_at`);
