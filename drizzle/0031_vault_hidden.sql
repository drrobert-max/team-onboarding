ALTER TABLE `library_videos` ADD `hidden` boolean DEFAULT false NOT NULL;--> statement-breakpoint
-- Remove "Speech & Autism" from From the Vault (Drive file stays in the folder).
UPDATE `library_videos` SET `hidden` = true
WHERE `driveFileId` = '1Eni_LvwsPg1owDmZwqdo5R3RVqCLAO33';
