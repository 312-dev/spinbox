# Swapify

Spotify collaborative playlist app. Users create shared playlists ("Swaplists"), add tracks, and react to each other's picks via swipe gestures.

**Rebrand history**: JamJar -> Deep Digs -> **Swapify**. Playlists are called **"Swaplists"** in the UI.

## Tech Stack

- **Framework**: Next.js 16 App Router + TypeScript + React 19
- **Styling**: Tailwind CSS v4 + shadcn/ui (new-york style, neutral base, dark-only theme)
- **Database**: Drizzle ORM + PostgreSQL (`pgTable` from `drizzle-orm/pg-core`)
- **Auth**: Manual Spotify OAuth PKCE flow (no NextAuth) + iron-session
- **Animations**: Motion (Framer Motion v11+) — import from `"motion/react"` NOT `"framer-motion"`
- **Deployment**: Fly.io (standalone output, Docker)
- **Notifications**: Web push (web-push) + email (Resend)

## Database: Dual Driver Setup

The app uses **PGlite** (embedded Postgres, file-based) for local dev and **node-postgres** for production. Both speak native Postgres SQL, so migrations work identically on both.

- `DATABASE_URL` env var present -> production Postgres (node-postgres)
- `DATABASE_URL` absent -> PGlite at `./data/swapify-pg` (or `DATABASE_PATH`)
- Driver selection in [src/db/index.ts](src/db/index.ts) uses `require()` for dynamic loading
- Type safety via `import type` from node-postgres (erased at compile time, avoids bundling)
- **`serverExternalPackages`** in [next.config.ts](next.config.ts) prevents Turbopack from bundling PGlite/pg/pino

### Migration Pipeline

```bash
npm run db:generate   # Generate SQL from schema changes (drizzle-kit generate)
npm run db:migrate    # Run migrations (src/db/migrate.ts — dual-driver aware)
npm run db:seed       # Seed data (needs rewrite — still uses raw better-sqlite3)
```

Migrations live in `drizzle/*.sql`. Archived SQLite migrations in `drizzle-sqlite-archive/`.

**IMPORTANT**: If you encounter "column X does not exist" or similar schema errors, always run `npm run db:migrate` first — the schema likely has pending migrations that haven't been applied to the local PGlite database.

### Schema Tables

`users`, `playlists`, `playlist_members`, `playlist_tracks`, `track_listens`, `track_reactions`, `email_invites`, `push_subscriptions`

Schema exports use generic camelCase naming: `playlists`, `playlistMembers`, `playlistTracks`, etc.

## Project Structure

### Pages (App Router)

| Route | Description |
|---|---|
| `/` | Landing / login redirect |
| `/login` | Spotify OAuth login |
| `/dashboard` | Swaplist list + Create/Join bottom sheets |
| `/playlist/[playlistId]` | Playlist detail with swipeable track cards |
| `/playlist/[playlistId]/settings` | Playlist settings (owner only) |
| `/playlist/join` | Deep link join flow |
| `/activity` | Activity feed |
| `/profile` | User profile + notification preferences |

### Key Components

| Component | Purpose |
|---|---|
| `LayoutShell` | Wraps all pages: LazyMotion + BottomNav |
| `BottomNav` | 3 tabs: Swaplists (/dashboard), Activity (/activity), Profile (/profile) |
| `SwipeableTrackCard` | Swipe-right = thumbs_up, swipe-left = thumbs_down |
| `GlassDrawer` | Slide-up panel (shadcn Drawer/Vaul) with drag-to-dismiss |
| `PlaylistCard` | Dashboard playlist card |
| `ReactionOverlay` | Emoji reaction picker overlay |
| `TrackSearch` | Spotify track search for adding to playlists |
| `ShareSheet` | Share/invite bottom sheet |
| `PlaylistTabs` | Tab navigation within playlist detail (Active, Liked, Outcasts, History) |

### Key Libraries

| File | Purpose |
|---|---|
| `src/lib/spotify.ts` | All Spotify API calls (uses owner's token for playlist mutations) |
| `src/lib/polling.ts` | Listen detection via Spotify playback polling |
| `src/lib/auth.ts` | `getSession()`, `getCurrentUser()`, `requireAuth()` |
| `src/lib/session.ts` | iron-session config (cookie: `swapify_session`, 30-day expiry) |
| `src/lib/spotify-config.ts` | Dev mode config, global API call budget tracker |
| `src/lib/rate-limit.ts` | In-memory token-bucket rate limiter (dev-mode-aware) |
| `src/lib/crypto.ts` | AES-256-GCM token encryption (optional via `TOKEN_ENCRYPTION_KEY`) |
| `src/lib/notifications.ts` | Push + email notification dispatch |
| `src/lib/logger.ts` | Pino structured logging |
| `src/lib/motion.ts` | Motion presets: `springs.snappy/smooth/gentle`, `fade`, `STAGGER_DELAY` |
| `src/lib/utils.ts` | `cn()` (clsx + tailwind-merge), `generateId()`, `formatPlaylistName()` |
| `src/lib/vibe-sort.ts` | Auto-sort playlist tracks by audio features |
| `src/env.ts` | Zod env validation (lazy proxy — validates on first access, safe at build) |

## Environment Variables

### Required
- `SPOTIFY_CLIENT_ID` — Spotify app client ID
- `SPOTIFY_REDIRECT_URI` — OAuth callback URL
- `IRON_SESSION_PASSWORD` — Min 32 chars, session encryption key
- `POLL_SECRET` — Min 16 chars, polling endpoint auth
- `NEXT_PUBLIC_APP_URL` — Full app URL (e.g., `https://swapify.312.dev`)

### Optional
- `DATABASE_URL` — Production Postgres connection string (absent = PGlite local)
- `DATABASE_PATH` — Override PGlite data directory (default: `./data/swapify-pg`)
- `TOKEN_ENCRYPTION_KEY` — 32-byte base64 key for Spotify token encryption at rest
- `RESEND_API_KEY` — Email sending via Resend
- `NEXT_PUBLIC_VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` / `VAPID_SUBJECT` — Web push
- `POLL_INTERVAL_MS` — Polling interval (default: 30000, dev mode default: 60000)
- `SPOTIFY_DEV_MODE` — Set to `true` for Spotify dev mode (max 5 users, conservative rate limits, longer poll intervals)

## Key Patterns

- **Spotify mutations always use the playlist owner's token** — non-owners get 403 from Spotify
- **Polling** runs via `instrumentation.ts` setInterval (30s default) calling `/api/poll`
- **Dashboard** has Create/Join bottom sheets (not separate pages); `/playlist/new` redirects to `/dashboard`
- **Playlist naming**: `formatPlaylistName()` — initials for <=3 members, group name for >3, suffix "Swapify"
- **No `alert()` calls** — all replaced with `toast.error()` / `toast.info()` (Sonner)
- **Dark-only theme** — shadcn CSS vars mapped directly in `:root` (no `.dark` class toggle)
- **Color palette**: "Arctic Aurora" — `--brand: #38BDF8` (sky blue primary), `--brand-hover: #7DD3FC`, `--accent-green: #4ADE80` (aurora green accent). Tailwind classes: `text-brand`, `bg-brand`, etc. Gradient start: `#081420` (deep navy)
- **Design tokens**: glassmorphism (`glass` class), gradients (`gradient-bg`, `gradient-bg-radial`), `input-glass`, `btn-pill btn-pill-primary/secondary`
- **Letter-spacing rule**: `tracking-tight` is **logo-only** (the "Swapify" wordmark). All other text uses default tracking or wider (`tracking-wider`, `tracking-widest` for uppercase labels/codes).

## Spotify Dev Mode (`SPOTIFY_DEV_MODE`)

Set `SPOTIFY_DEV_MODE=true` for Spotify apps in development mode (max 5 users). This activates:
- **5-user cap** enforced at OAuth callback (new signups rejected after limit)
- **Global API call budget**: 50 calls/30s (vs 300 in production), tracked in `src/lib/spotify-config.ts`
- **Longer poll interval**: 60s (vs 30s), reduced audit/sync frequencies
- **Stricter per-user rate limits**: search 10/min, mutations 8/min, API 20/min
- **Search limit**: 5 results per query (vs 10)

Config lives in `src/lib/spotify-config.ts`. All values are getters that read `process.env.SPOTIFY_DEV_MODE` at call time.

## Spotify Rate Limiting

Spotify enforces rate limits with escalating `Retry-After` penalties. **Violations compound** — each request made during a cooldown increases the penalty duration. The app must respect the full `Retry-After` value from Spotify headers, never cap or ignore it.

### Architecture

- **`spotifyFetch()`** in [src/lib/spotify.ts](src/lib/spotify.ts) is the single gateway for all Spotify API calls. It checks `isRateLimited()` and throws `SpotifyRateLimitError` immediately if in cooldown — no request is made.
- **Rate limit state is persisted** to `data/spotify-rate-limit.json` so it survives server restarts and HMR. Without this, a dev server restart would lose the cooldown and re-violate.
- **`isRateLimited()`** / **`rateLimitRemainingMs()`** — check current status. **`clearRateLimit()`** — manual override.
- **`GET/DELETE /api/spotify/rate-limit`** — check status or manually clear the cooldown.

### Required Pattern for API Routes That Call Spotify

Any API route that calls Spotify functions **must** follow this pattern:

1. **Check `isRateLimited()` early** — before doing DB work that would be wasted
2. **Return a graceful default** for read operations (don't return 429 if you can serve from DB)
3. **Return 429 with `rateLimited: true`** for mutations that genuinely require Spotify

```typescript
import { isRateLimited, SpotifyRateLimitError, TokenInvalidError } from '@/lib/spotify';

// For READ routes — degrade gracefully:
if (isRateLimited()) {
  return NextResponse.json({ isFollowing: true }); // safe default
}

// For MUTATION routes — fail fast with clear error:
if (isRateLimited()) {
  return NextResponse.json(
    { error: 'Spotify rate-limited — please try again later', rateLimited: true },
    { status: 429 }
  );
}
```

### Rules

- **NEVER cap `Retry-After`** — store and respect the full value from Spotify
- **NEVER retry on 429** — throw immediately, let callers handle gracefully
- **NEVER make a Spotify request when `isRateLimited()` is true** — `spotifyFetch` enforces this, but routes should check early to avoid wasted DB work
- **Polling (`src/lib/polling.ts`) skips entire cycles** when rate-limited
- Only retry on **401** (token refresh), with max 1 retry

## Security

- **Rate limiting**: In-memory token-bucket with profiles (api, search, mutation, invite, public) — all dev-mode-aware
- **Spotify API budget**: Rolling 30s window call tracker prevents hitting Spotify's per-app rate limit
- **Spotify rate limit compliance**: Full `Retry-After` respect, persisted to disk, fail-fast on cooldown (see above)
- **Token encryption**: AES-256-GCM, backward-compatible with plaintext (no-op if key unset)
- **Security headers**: CSP, HSTS, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy
- **Session**: iron-session, `sameSite: 'lax'`, `httpOnly: true`, `secure` in production
- **Env validation**: Zod schema with lazy proxy (validates on first property access)
- **Structured logging**: Pino (JSON in production, debug in dev)

### CodeQL Compliance

The repo has a **Code Scanning Security** ruleset that blocks merges to `main` when CodeQL finds ERROR-severity alerts. WARNING-level alerts do not block.

**Common CodeQL rules and how to satisfy them:**

| Rule | Fix |
|---|---|
| `js/log-injection` | Use Pino structured logging: `logger.warn({ userId }, 'message')` — put dynamic values in the metadata object, keep the message as a string literal. Never use string interpolation in log messages with user-influenced data. |
| `js/request-forgery` (SSRF) | Use `new URL(base + path)` then validate `url.origin` before fetching. See `spotifyFetch()` in [src/lib/spotify-core.ts](src/lib/spotify-core.ts). |
| `js/polynomial-redos` | Avoid nested quantifiers in regex. Prefer non-regex validation (e.g., `isValidEmail()` in [src/lib/utils.ts](src/lib/utils.ts)). |
| `js/identity-replacement` | Ensure `.replace()` calls actually change characters. Use Unicode escapes for curly quotes: `[\u2018\u2019]`. |
| `js/remote-property-injection` | Use `Map` instead of plain objects when keys come from external data. See [src/app/api/library/route.ts](src/app/api/library/route.ts). |
| `js/biased-cryptographic-random` | Use `nanoid`/`customAlphabet` instead of hand-rolled `crypto.randomBytes` with modulo. |

### Local Security Scanning

Run the same security checks locally **before pushing** to catch issues that would block CI:

```bash
npm run security          # All scans (~45s): CodeQL + npm audit + Gitleaks
npm run security:codeql   # CodeQL only (~40s) — the most common blocker
npm run security:audit    # npm audit (production deps, moderate+ severity)
npm run security:secrets  # Gitleaks secret scanning
```

**Prerequisites** (one-time setup):
```bash
brew install codeql                              # CodeQL CLI
codeql pack download codeql/javascript-queries   # JS query pack
brew install gitleaks                            # Secret scanner (optional)
```

**When to run**: Before pushing any branch that will be PR'd to `main`. The script exits non-zero if ERROR-level CodeQL alerts or HIGH+ npm audit findings are found. WARNING-level CodeQL results are printed but do not fail.

## Build & Deploy

```bash
npm run dev           # Local dev server (PGlite)
npm run build         # Production build
npm run start         # Start production server
npm run lint          # ESLint
npm run type-check    # TypeScript check
npm test              # Vitest unit tests
npm run security      # Local security scans (CodeQL + audit + secrets)
```

### Pre-Push Checklist

Before pushing to a PR branch, verify locally to avoid round-trip CI failures:

1. `npm run lint:strict` — zero ESLint warnings
2. `npm run type-check` — TypeScript compiles
3. `npm test` — all unit tests pass
4. `npm run build` — Next.js production build succeeds
5. `npm run security:codeql` — no ERROR-level CodeQL findings

Steps 1-4 run automatically via the Husky pre-push hook. **Step 5 (CodeQL) must be run manually** — it's not in the hook because it adds ~40s. Run it when you've changed security-sensitive code (API routes, auth, logging, Spotify fetch, crypto, email validation).

**PGlite build noise**: PGlite emits ENOENT errors during `next build` — these are non-fatal (pages still generate correctly).

**Deployment**: Fly.io with standalone Docker output. Health check at `/api/health`. Set secrets via `fly secrets set DATABASE_URL=...`.

## Remaining Production Tasks

See [PRODUCTION_CHECKLIST.md](PRODUCTION_CHECKLIST.md) for full status. Outstanding items:
- Rotate all secrets for production
- Choose Postgres provider (Neon / Supabase / Fly Postgres), provision DB, run migrations
- Rewrite `seed.ts` to use Drizzle ORM (still uses raw better-sqlite3)
- Configure database backups
