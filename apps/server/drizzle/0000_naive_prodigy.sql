CREATE TABLE `agent_logs` (
	`seq` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`agent_id` text NOT NULL,
	`t` text NOT NULL,
	`lvl` text NOT NULL,
	`msg` text NOT NULL,
	FOREIGN KEY (`agent_id`) REFERENCES `agents`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `agent_logs_agent_idx` ON `agent_logs` (`agent_id`,`seq`);--> statement-breakpoint
CREATE TABLE `agents` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`profile` text NOT NULL,
	`provider` text NOT NULL,
	`model` text NOT NULL,
	`region` text NOT NULL,
	`status` text NOT NULL,
	`harness` text NOT NULL,
	`trigger` text NOT NULL,
	`schedule` text,
	`task` text,
	`progress` real DEFAULT 0 NOT NULL,
	`elapsed_sec` real DEFAULT 0 NOT NULL,
	`next_run_sec` real,
	`idle_for_sec` real,
	`error` text,
	`claude_md` text NOT NULL,
	`tools` text NOT NULL,
	`memory_content` text DEFAULT '' NOT NULL,
	`memory_version` integer DEFAULT 0 NOT NULL,
	`memory_size_kb` real DEFAULT 0 NOT NULL,
	`memory_updated_at` text NOT NULL,
	`metrics` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `fleet_events` (
	`seq` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`t` text NOT NULL,
	`agent_id` text NOT NULL,
	`agent_name` text NOT NULL,
	`kind` text NOT NULL,
	`msg` text NOT NULL,
	`lvl` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `memory_versions` (
	`seq` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`agent_id` text NOT NULL,
	`version` integer NOT NULL,
	`content` text NOT NULL,
	`size_kb` real NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`agent_id`) REFERENCES `agents`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `memory_versions_agent_idx` ON `memory_versions` (`agent_id`,`version`);--> statement-breakpoint
CREATE TABLE `meta` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL
);
