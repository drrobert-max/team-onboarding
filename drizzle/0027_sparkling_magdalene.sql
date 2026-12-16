CREATE TABLE `podcast_episodes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`guid` varchar(255) NOT NULL,
	`title` varchar(500) NOT NULL,
	`description` text,
	`audioUrl` varchar(1000) NOT NULL,
	`episodeUrl` varchar(1000),
	`imageUrl` varchar(1000),
	`durationSeconds` int,
	`episodeNumber` int,
	`category` varchar(255) NOT NULL DEFAULT 'General',
	`publishedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `podcast_episodes_id` PRIMARY KEY(`id`),
	CONSTRAINT `podcast_episodes_guid_unique` UNIQUE(`guid`)
);
