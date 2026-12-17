ALTER TABLE `plans` MODIFY COLUMN `billing_interval` enum('month','year','one_time') NOT NULL DEFAULT 'month';
