CREATE TABLE IF NOT EXISTS `rooms` (
	`code` text PRIMARY KEY NOT NULL,
	`host` text NOT NULL,
	`guest` text,
	`first` integer NOT NULL,
	`second` integer,
	`seed` integer NOT NULL,
	`started` integer DEFAULT 0 NOT NULL,
	`touched` integer NOT NULL,
	`lastHost` integer NOT NULL,
	`lastGuest` integer DEFAULT 0 NOT NULL,
	`a` text,
	`b` text,
	`hostVer` text,
	`hostFrei` text,
	`guestVer` text,
	`guestFrei` text,
	`easy` integer DEFAULT 0 NOT NULL
);
CREATE INDEX IF NOT EXISTS `age` ON `rooms` (`touched`);
