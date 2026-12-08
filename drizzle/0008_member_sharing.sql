-- Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
CREATE TABLE IF NOT EXISTS `senior_member_sharing` (
  `id` varchar(64) NOT NULL PRIMARY KEY,
  `familyId` varchar(64) NOT NULL,
  `seniorId` varchar(64) NOT NULL,
  `userId` int NOT NULL,
  `scope` json NOT NULL,
  `givenBy` varchar(128) NOT NULL,
  `evidence` varchar(255) NOT NULL,
  `givenAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `senior_member_pair` (`seniorId`, `userId`),
  KEY `sharing_family` (`familyId`)
);
