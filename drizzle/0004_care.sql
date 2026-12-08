-- Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
CREATE TABLE IF NOT EXISTS `senior_care_profiles` (
  `id` varchar(64) NOT NULL,
  `familyId` varchar(64) NOT NULL,
  `seniorId` varchar(64) NOT NULL,
  `emergencyCiphertext` text,
  `doctorCiphertext` text,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `senior_care_profiles_family_idx` (`familyId`),
  KEY `senior_care_profiles_senior_idx` (`seniorId`)
) ENGINE=InnoDB;
