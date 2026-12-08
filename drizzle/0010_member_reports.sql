-- Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
-- Additive only: existing family-level reports remain readable for compatibility.
CREATE TABLE IF NOT EXISTS `report_recipients` (
  `id` varchar(64) NOT NULL PRIMARY KEY,
  `reportId` varchar(64) NOT NULL,
  `userId` int NOT NULL,
  `familyId` varchar(64) NOT NULL,
  `timeZone` varchar(80) NOT NULL,
  `weekStart` varchar(10) NOT NULL,
  `contentJSON` json NOT NULL,
  `privacySnapshot` json NOT NULL,
  `delivery` varchar(32) NOT NULL DEFAULT 'in_app_ready',
  `pdfPath` varchar(255) NULL,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY `report_recipient_user_week` (`userId`, `weekStart`),
  KEY `report_recipient_report` (`reportId`),
  KEY `report_recipient_family_week` (`familyId`, `weekStart`)
);

--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `report_email_outbox` (
  `id` varchar(64) NOT NULL PRIMARY KEY,
  `reportRecipientId` varchar(64) NOT NULL,
  `reportId` varchar(64) NOT NULL,
  `userId` int NOT NULL,
  `familyId` varchar(64) NOT NULL,
  `weekStart` varchar(10) NOT NULL,
  `toEmail` varchar(320) NULL,
  `subject` varchar(200) NOT NULL,
  `body` text NOT NULL,
  `status` varchar(32) NOT NULL DEFAULT 'simulated_not_sent',
  `metadata` json NOT NULL,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY `report_email_recipient_once` (`reportRecipientId`),
  KEY `report_email_user_week` (`userId`, `weekStart`),
  KEY `report_email_status` (`status`)
);
