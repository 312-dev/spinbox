-- Add removal_reason column to playlist_tracks
-- Tracks why a track was removed: 'completed', 'expired', 'sync', 'audit'
-- NULL means legacy removal (pre-migration) or unknown
ALTER TABLE "playlist_tracks" ADD COLUMN IF NOT EXISTS "removal_reason" text;
