CREATE TABLE `bs_pending_starts` (
	`tenant_id` varchar(36) NOT NULL,
	`email_hash` varchar(64) NOT NULL,
	`site_url` varchar(255),
	`brand_name` varchar(80) NOT NULL,
	`brand_color` varchar(7) NOT NULL,
	`style` varchar(40) NOT NULL,
	`logo_b64` longtext,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `bs_pending_starts_tenant_id_email_hash_pk` PRIMARY KEY(`tenant_id`,`email_hash`)
);
