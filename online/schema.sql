CREATE TABLE IF NOT EXISTS `rooms` (
	`code` text PRIMARY KEY NOT NULL,
	`seed` integer NOT NULL,
	`started` integer DEFAULT 0 NOT NULL,
	`touched` integer NOT NULL,
	`easy` integer DEFAULT 0 NOT NULL
);
CREATE INDEX IF NOT EXISTS `age` ON `rooms` (`touched`);
CREATE TABLE IF NOT EXISTS `plaetze` (
	`code` text NOT NULL,
	`nr` integer NOT NULL,
	`token` text NOT NULL,
	`figur` integer NOT NULL,
	`ver` text,
	`frei` text,
	`zuletzt` integer NOT NULL,
	`seit` integer NOT NULL,
	`stand` integer DEFAULT 0 NOT NULL,
	`standAm` integer DEFAULT 0 NOT NULL,
	`weg` integer DEFAULT 0 NOT NULL,
	`schluss` integer,
	`haben` text,
	`paket` text,
	PRIMARY KEY (`code`, `nr`)
);
