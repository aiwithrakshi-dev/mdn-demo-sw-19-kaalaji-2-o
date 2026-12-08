-- Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
CREATE TABLE `activity` (
	`id` varchar(64) NOT NULL,
	`familyId` varchar(64),
	`userId` int,
	`action` varchar(120) NOT NULL,
	`details` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `activity_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `alerts` (
	`id` varchar(64) NOT NULL,
	`seniorId` varchar(64) NOT NULL,
	`level` varchar(16) NOT NULL,
	`summary` text NOT NULL,
	`status` varchar(16) NOT NULL DEFAULT 'open',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`steps` json NOT NULL,
	`resolution` text,
	CONSTRAINT `alerts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `bookings` (
	`id` varchar(64) NOT NULL,
	`seniorId` varchar(64) NOT NULL,
	`needId` varchar(64) NOT NULL,
	`vendorId` varchar(64) NOT NULL,
	`service` varchar(100) NOT NULL,
	`slot` varchar(100) NOT NULL,
	`status` varchar(20) NOT NULL DEFAULT 'requested',
	`price` varchar(80) NOT NULL,
	`note` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `bookings_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `calls` (
	`id` varchar(64) NOT NULL,
	`seniorId` varchar(64) NOT NULL,
	`status` varchar(24) NOT NULL DEFAULT 'active',
	`scriptStep` int NOT NULL DEFAULT 0,
	`transcript` json NOT NULL,
	`replies` json NOT NULL,
	`redFlag` varchar(80),
	`startedAt` timestamp NOT NULL DEFAULT (now()),
	`endedAt` timestamp,
	CONSTRAINT `calls_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `checkins` (
	`id` varchar(64) NOT NULL,
	`seniorId` varchar(64) NOT NULL,
	`callId` varchar(64),
	`mood` varchar(24) NOT NULL DEFAULT 'unknown',
	`moodReason` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`transcript` json NOT NULL,
	`message` text,
	`sleep` varchar(80),
	`food` varchar(80),
	`needs` json NOT NULL,
	CONSTRAINT `checkins_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `doses` (
	`id` varchar(64) NOT NULL,
	`medicineId` varchar(64) NOT NULL,
	`status` varchar(16) NOT NULL,
	`scheduledAt` timestamp NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `doses_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `families` (
	`id` varchar(64) NOT NULL,
	`name` varchar(160) NOT NULL,
	`coordinatorId` varchar(64),
	`plan` varchar(40) NOT NULL DEFAULT 'demo',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `families_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `invites` (
	`id` varchar(64) NOT NULL,
	`familyId` varchar(64) NOT NULL,
	`email` varchar(320) NOT NULL,
	`role` varchar(24) NOT NULL DEFAULT 'family_member',
	`tokenHash` varchar(128) NOT NULL,
	`expiresAt` timestamp NOT NULL,
	`usedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `invites_id` PRIMARY KEY(`id`),
	CONSTRAINT `invites_tokenHash_unique` UNIQUE(`tokenHash`)
);
--> statement-breakpoint
CREATE TABLE `jobs` (
	`id` varchar(64) NOT NULL,
	`kind` varchar(60) NOT NULL,
	`payload` json NOT NULL,
	`status` varchar(20) NOT NULL DEFAULT 'queued',
	`attempts` int NOT NULL DEFAULT 0,
	`lockedAt` timestamp,
	`runAt` timestamp NOT NULL DEFAULT (now()),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `jobs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `medicines` (
	`id` varchar(64) NOT NULL,
	`seniorId` varchar(64) NOT NULL,
	`name` varchar(160) NOT NULL,
	`strength` varchar(80) NOT NULL,
	`instructions` text NOT NULL,
	`times` json NOT NULL,
	`stock` int NOT NULL DEFAULT 0,
	`critical` boolean NOT NULL DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `medicines_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `messages` (
	`id` varchar(64) NOT NULL,
	`seniorId` varchar(64) NOT NULL,
	`body` text NOT NULL,
	`direction` varchar(24) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `messages_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `needs` (
	`id` varchar(64) NOT NULL,
	`seniorId` varchar(64) NOT NULL,
	`kind` varchar(60) NOT NULL,
	`details` text NOT NULL,
	`status` varchar(20) NOT NULL DEFAULT 'requested',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `needs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `notifications` (
	`id` varchar(64) NOT NULL,
	`userId` int NOT NULL,
	`alertId` varchar(64),
	`title` varchar(200) NOT NULL,
	`body` text NOT NULL,
	`readAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `notifications_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `password_resets` (
	`id` varchar(64) NOT NULL,
	`userId` int NOT NULL,
	`tokenHash` varchar(128) NOT NULL,
	`expiresAt` timestamp NOT NULL,
	`usedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `password_resets_id` PRIMARY KEY(`id`),
	CONSTRAINT `password_resets_tokenHash_unique` UNIQUE(`tokenHash`)
);
--> statement-breakpoint
CREATE TABLE `reports` (
	`id` varchar(64) NOT NULL,
	`familyId` varchar(64) NOT NULL,
	`week` varchar(20) NOT NULL,
	`title` varchar(200) NOT NULL,
	`summary` text NOT NULL,
	`answered` int NOT NULL DEFAULT 0,
	`total` int NOT NULL DEFAULT 0,
	`adherence` int NOT NULL DEFAULT 0,
	`coordinatorNote` text,
	`pdfPath` varchar(255),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `reports_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `senior_consents` (
	`id` varchar(64) NOT NULL,
	`seniorId` varchar(64) NOT NULL,
	`scope` json NOT NULL,
	`givenBy` varchar(80) NOT NULL,
	`evidence` varchar(255),
	`givenAt` timestamp NOT NULL DEFAULT (now()),
	`withdrawnAt` timestamp,
	CONSTRAINT `senior_consents_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `seniors` (
	`id` varchar(64) NOT NULL,
	`familyId` varchar(64) NOT NULL,
	`name` varchar(160) NOT NULL,
	`age` int NOT NULL,
	`area` varchar(160) NOT NULL,
	`language` varchar(16) NOT NULL DEFAULT 'en',
	`phoneCiphertext` text,
	`callWindow` json,
	`pausedUntil` timestamp,
	`consent` json NOT NULL,
	`coordinatorId` varchar(64),
	`addressCiphertext` text,
	`healthNotesCiphertext` text,
	`status` varchar(24) NOT NULL DEFAULT 'active',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `seniors_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` varchar(128) NOT NULL,
	`userId` int NOT NULL,
	`tokenHash` varchar(128) NOT NULL,
	`expiresAt` timestamp NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`lastSeenAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `sessions_id` PRIMARY KEY(`id`),
	CONSTRAINT `sessions_tokenHash_unique` UNIQUE(`tokenHash`)
);
--> statement-breakpoint
CREATE TABLE `vendors` (
	`id` varchar(64) NOT NULL,
	`name` varchar(180) NOT NULL,
	`kind` varchar(40) NOT NULL,
	`areas` json NOT NULL,
	`verified` boolean NOT NULL DEFAULT false,
	`price` varchar(80) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `vendors_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `users` MODIFY COLUMN `openId` varchar(128) NOT NULL;--> statement-breakpoint
ALTER TABLE `users` MODIFY COLUMN `role` varchar(32) NOT NULL DEFAULT 'user';--> statement-breakpoint
ALTER TABLE `users` ADD `appRole` varchar(32) DEFAULT 'family_member' NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `familyId` varchar(64);--> statement-breakpoint
ALTER TABLE `users` ADD `passwordHash` text;--> statement-breakpoint
ALTER TABLE `users` ADD `timeZone` varchar(80) DEFAULT 'Asia/Kolkata';--> statement-breakpoint
ALTER TABLE `users` ADD `language` varchar(16) DEFAULT 'en';--> statement-breakpoint
ALTER TABLE `users` ADD `failedLogins` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `lockedUntil` timestamp;--> statement-breakpoint
ALTER TABLE `users` ADD CONSTRAINT `users_email_unique` UNIQUE(`email`);
