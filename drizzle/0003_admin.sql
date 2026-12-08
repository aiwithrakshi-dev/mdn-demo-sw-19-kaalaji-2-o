-- Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
CREATE TABLE IF NOT EXISTS `app_settings` (
  `key` varchar(120) NOT NULL,
  `valueJSON` json NOT NULL,
  `description` text,
  `updatedBy` int,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`key`),
  KEY `app_settings_updated_at_idx` (`updatedAt`)
);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS `call_script_versions` (
  `id` int NOT NULL AUTO_INCREMENT,
  `language` varchar(8) NOT NULL,
  `version` int NOT NULL,
  `status` varchar(16) NOT NULL DEFAULT 'draft',
  `scriptJSON` json NOT NULL,
  `createdBy` int,
  `approvedBy` int,
  `approvedAt` timestamp NULL,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `call_script_versions_language_version_uq` (`language`, `version`),
  KEY `call_script_versions_status_idx` (`status`)
);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS `videos` (
  `id` varchar(64) NOT NULL,
  `slug` varchar(160) NOT NULL,
  `title` varchar(240) NOT NULL,
  `description` text,
  `mimeType` varchar(80) NOT NULL,
  `objectStorageURL` varchar(1024) NOT NULL,
  `posterObjectStorageURL` varchar(1024),
  `durationSeconds` int,
  `width` int,
  `height` int,
  `metadataJSON` json,
  `published` boolean NOT NULL DEFAULT false,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `videos_slug_uq` (`slug`),
  KEY `videos_published_idx` (`published`)
);
