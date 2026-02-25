-- Remove funnel/liked-playlist sync columns from playlist_members.
-- The funnel feature (syncing liked reactions to a separate Spotify playlist) has been
-- replaced by the Spinbox approval flow. These columns are no longer read or written.
-- IMPORTANT: Only apply after all application code referencing these columns is removed.

ALTER TABLE "playlist_members"
  DROP COLUMN IF EXISTS "liked_playlist_id",
  DROP COLUMN IF EXISTS "liked_sync_mode",
  DROP COLUMN IF EXISTS "liked_playlist_name";
