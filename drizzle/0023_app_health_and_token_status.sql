-- Add circle app health tracking, per-member token status, and disconnect email dedup
ALTER TABLE "circles" ADD COLUMN IF NOT EXISTS "app_status" text NOT NULL DEFAULT 'active';
--> statement-breakpoint
ALTER TABLE "circles" ADD COLUMN IF NOT EXISTS "app_invalidated_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "circle_members" ADD COLUMN IF NOT EXISTS "token_status" text NOT NULL DEFAULT 'healthy';
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "last_disconnect_email_at" timestamp with time zone;
