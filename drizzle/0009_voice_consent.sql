-- Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
CREATE TABLE IF NOT EXISTS `consent_onboarding_sessions` (
  `id` varchar(64) NOT NULL PRIMARY KEY,
  `seniorId` varchar(64) NOT NULL,
  `familyId` varchar(64) NOT NULL,
  `coordinatorOpenId` varchar(128) NOT NULL,
  `reason` varchar(100) NOT NULL,
  `language` varchar(8) NOT NULL,
  `status` varchar(24) NOT NULL,
  `step` int NOT NULL DEFAULT 0,
  `answers` json NOT NULL,
  `startedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `completedAt` timestamp NULL,
  `pausedAt` timestamp NULL,
  KEY `consent_session_senior` (`seniorId`),
  KEY `consent_session_coordinator` (`coordinatorOpenId`),
  KEY `consent_session_status` (`status`)
);
