ALTER TABLE "playlist_members" ADD COLUMN "liked_sync_mode" text;--> statement-breakpoint
ALTER TABLE "playlist_members" ADD COLUMN "liked_playlist_name" text;--> statement-breakpoint
-- Backfill: existing liked playlists were all created via "Save to Spotify"
UPDATE "playlist_members" SET "liked_sync_mode" = 'created' WHERE "liked_playlist_id" IS NOT NULL;
