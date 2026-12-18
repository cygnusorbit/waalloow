ALTER TABLE `workspaces` ADD `personal_for` varchar(191);--> statement-breakpoint
UPDATE `workspaces` SET `personal_for` = `owner_user_id` WHERE `owner_user_id` IS NOT NULL;--> statement-breakpoint
ALTER TABLE `workspaces` DROP INDEX `workspaces_owner_uq`;--> statement-breakpoint
CREATE INDEX `workspaces_owner_idx` ON `workspaces` (`tenant_id`,`owner_user_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `workspaces_personal_uq` ON `workspaces` (`tenant_id`,`personal_for`);
