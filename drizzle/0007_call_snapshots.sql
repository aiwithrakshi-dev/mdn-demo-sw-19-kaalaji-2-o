-- Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
-- Additive, nullable columns keep existing call rows readable during rollout.
ALTER TABLE `calls` ADD COLUMN `scriptSnapshot` json NULL;
--> statement-breakpoint
ALTER TABLE `calls` ADD COLUMN `medicineSnapshot` json NULL;
