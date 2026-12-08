-- Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
-- Kaalaji push delivery: generated VAPID material is private server state.
CREATE TABLE IF NOT EXISTS `push_settings` (
  `id` varchar(32) NOT NULL,
  `vapidPublicKey` varchar(512) NOT NULL,
  `vapidPrivateKey` varchar(512) NOT NULL,
  `subject` varchar(320) NOT NULL,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB;

--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `push_subscriptions` (
  `id` varchar(64) NOT NULL,
  `userId` int NOT NULL,
  `endpoint` varchar(2048) NOT NULL,
  `endpointHash` varchar(64) NOT NULL,
  `subscriptionJSON` json NOT NULL,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `push_subscriptions_endpoint_hash_uq` (`endpointHash`),
  KEY `push_subscriptions_user_idx` (`userId`)
) ENGINE=InnoDB;
