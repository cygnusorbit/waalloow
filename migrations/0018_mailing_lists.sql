CREATE TABLE `mailing_lists` (
	`id` varchar(36) NOT NULL,
	`tenant_id` varchar(36) NOT NULL,
	`name` varchar(80) NOT NULL,
	`description` varchar(300) NOT NULL DEFAULT '',
	`is_default` boolean NOT NULL DEFAULT false,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `mailing_lists_id` PRIMARY KEY(`id`),
	CONSTRAINT `mailing_lists_name_uq` UNIQUE(`tenant_id`,`name`)
);
--> statement-breakpoint
CREATE TABLE `mailing_list_members` (
	`tenant_id` varchar(36) NOT NULL,
	`list_id` varchar(36) NOT NULL,
	`optin_id` varchar(36) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `mailing_list_members_list_id_optin_id_pk` PRIMARY KEY(`list_id`,`optin_id`)
);
--> statement-breakpoint
CREATE INDEX `mailing_list_members_optin_idx` ON `mailing_list_members` (`optin_id`);--> statement-breakpoint
INSERT INTO `mailing_lists` (`id`, `tenant_id`, `name`, `description`, `is_default`) SELECT UUID(), `tenant_id`, 'Main list', '', true FROM (SELECT DISTINCT `tenant_id` FROM `email_optins`) AS `t`;--> statement-breakpoint
INSERT INTO `mailing_list_members` (`tenant_id`, `list_id`, `optin_id`) SELECT `o`.`tenant_id`, `l`.`id`, `o`.`id` FROM `email_optins` AS `o` INNER JOIN `mailing_lists` AS `l` ON `l`.`tenant_id` = `o`.`tenant_id` AND `l`.`is_default` = true;
