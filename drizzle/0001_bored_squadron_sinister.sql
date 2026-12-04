CREATE TABLE `c2s_settings` (
	`id` int NOT NULL,
	`tokenCipher` text,
	`companyName` varchar(255),
	`companyId` varchar(128),
	`subCompanies` text,
	`validatedAt` timestamp,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `c2s_settings_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `feedback_entries` (
	`id` int AUTO_INCREMENT NOT NULL,
	`leadId` varchar(160) NOT NULL,
	`leadName` varchar(255),
	`propRef` varchar(64),
	`strategy` enum('create_message','create_activity','clipboard') NOT NULL DEFAULT 'clipboard',
	`interest` varchar(16),
	`score` int,
	`summary` text NOT NULL,
	`payload` text,
	`state` enum('draft','simulated','copied','sent','failed') NOT NULL DEFAULT 'draft',
	`result` text,
	`source` varchar(16) NOT NULL DEFAULT 'c2s',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `feedback_entries_id` PRIMARY KEY(`id`)
);
