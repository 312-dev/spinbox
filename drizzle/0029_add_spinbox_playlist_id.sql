-- Add spinbox_playlist_id to users table.
-- This is the Spotify playlist ID of the user's personal Spinbox — their inbox
-- of tracks pending their vote from all circles they belong to.
-- NULL until the Spinbox is first created for the user.

ALTER TABLE "users"
  ADD COLUMN "spinbox_playlist_id" text;
