CREATE TABLE `rate_limits` (
	`tenant_id` varchar(36) NOT NULL,
	`bucket` varchar(64) NOT NULL,
	`window_start` bigint NOT NULL,
	`hits` int NOT NULL DEFAULT 0,
	CONSTRAINT `rate_limits_tenant_id_bucket_window_start_pk` PRIMARY KEY(`tenant_id`,`bucket`,`window_start`)
);
