ALTER TABLE `agents` ADD `temperature` real DEFAULT 0.5 NOT NULL;--> statement-breakpoint
ALTER TABLE `agents` ADD `memory_type` text DEFAULT 'stateless' NOT NULL;