ALTER TABLE `library_videos` ADD `displayName` varchar(500);--> statement-breakpoint
-- Vault "Ep 2" (Drive: "Reformation Chiropractic_Ep 2 v2.mov")
UPDATE `library_videos` SET `displayName` = 'Meet Dr. Julia'
WHERE `driveFileId` = '1Gh1-gx6qUcnFUNvwipzlT06U60G9Cavp';
