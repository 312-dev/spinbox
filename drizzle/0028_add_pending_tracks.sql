-- Add pending_tracks and pending_track_votes tables for the Spinbox approval flow.
-- Tracks submitted to a circle playlist are immediately removed from Spotify and
-- placed here pending unanimous vote (no thumbs_down) from all circle members.
-- Also adds pending_track_id to playlist_tracks to link approved tracks back to their origin.

CREATE TABLE "pending_tracks" (
  "id" text PRIMARY KEY,
  "playlist_id" text NOT NULL REFERENCES "playlists"("id") ON DELETE CASCADE,
  "circle_id" text NOT NULL REFERENCES "circles"("id") ON DELETE CASCADE,
  "spotify_track_uri" text NOT NULL,
  "spotify_track_id" text NOT NULL,
  "track_name" text NOT NULL,
  "artist_name" text NOT NULL,
  "album_name" text,
  "album_image_url" text,
  "duration_ms" integer,
  "submitted_by_user_id" text NOT NULL REFERENCES "users"("id"),
  "submitted_at" timestamp with time zone NOT NULL DEFAULT now(),
  "status" text NOT NULL DEFAULT 'pending',
  "resolved_at" timestamp with time zone,
  "voting_deadline_at" timestamp with time zone,
  "rejection_reason" text
);
--> statement-breakpoint

-- Only one pending submission per track per playlist at a time
CREATE UNIQUE INDEX "pending_tracks_playlist_uri_pending_idx"
  ON "pending_tracks"("playlist_id", "spotify_track_uri")
  WHERE "status" = 'pending';
--> statement-breakpoint

CREATE TABLE "pending_track_votes" (
  "id" text PRIMARY KEY,
  "pending_track_id" text NOT NULL REFERENCES "pending_tracks"("id") ON DELETE CASCADE,
  "user_id" text NOT NULL REFERENCES "users"("id"),
  "vote" text NOT NULL,
  "voted_at" timestamp with time zone NOT NULL DEFAULT now()
);
--> statement-breakpoint

CREATE UNIQUE INDEX "pending_track_votes_track_user_idx"
  ON "pending_track_votes"("pending_track_id", "user_id");
--> statement-breakpoint

-- Link approved playlist_tracks back to the pending_tracks record that originated them.
-- NULL for tracks added under the old system.
ALTER TABLE "playlist_tracks"
  ADD COLUMN "pending_track_id" text REFERENCES "pending_tracks"("id");
