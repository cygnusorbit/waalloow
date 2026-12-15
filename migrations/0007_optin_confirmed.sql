ALTER TABLE `email_optins` ADD `confirmed_at` timestamp;--> statement-breakpoint
UPDATE `email_optins` SET `confirmed_at` = `created_at` WHERE `confirmed_at` IS NULL;
