ALTER TABLE `orders` ADD `kind` enum('backdrop','credits') DEFAULT 'backdrop' NOT NULL;--> statement-breakpoint
ALTER TABLE `orders` ADD `credits` int;