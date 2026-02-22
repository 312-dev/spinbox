<p align="center">
  <img src="public/icons/icon-192.png" alt="Swapify" width="128">
</p>

<h1 align="center">Swapify</h1>

<p align="center">
  <a href="https://github.com/312-dev/swapify/actions/workflows/ci.yml"><img src="https://github.com/312-dev/swapify/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://github.com/312-dev/swapify/actions/workflows/security.yml"><img src="https://github.com/312-dev/swapify/actions/workflows/security.yml/badge.svg" alt="Security"></a>
  <a href="https://scorecard.dev/viewer/?uri=github.com/312-dev/swapify"><img src="https://api.scorecard.dev/projects/github.com/312-dev/swapify/badge" alt="OpenSSF Scorecard"></a>
</p>

<p align="center">
  Collaborative Spotify playlists with swipe reactions.<br>
  Create shared playlists (<strong>Swaplists</strong>), add tracks, and react to each other's picks.
</p>

---

## Features

- **Swaplists** — create or import collaborative playlists linked to your Spotify account
- **Swipe reactions** — swipe right to vibe, swipe left to skip; reactions drive playlist curation
- **Vibe sort** — auto-reorder tracks by collective reaction score and audio features
- **Real-time sync** — tracks stay in sync with the underlying Spotify playlist
- **Activity feed** — see what friends are adding, reacting to, and listening to
- **Push notifications** — get notified when friends add tracks or react to yours
- **Email invites** — invite members by email with secure verification links
- **AI vibe names** — auto-generated Daylist-style labels for playlists (Claude Haiku)
- **Installable PWA** — add to home screen with offline support and native feel

## Tech Stack

- [Next.js](https://nextjs.org) 16 (App Router, Turbopack) + React 19
- TypeScript, [Tailwind CSS](https://tailwindcss.com) v4, [shadcn/ui](https://ui.shadcn.com)
- [Motion](https://motion.dev) (Framer Motion v11+) for gestures and animations
- [Drizzle ORM](https://orm.drizzle.team) + PostgreSQL ([PGlite](https://pglite.dev) local / [node-postgres](https://node-postgres.com) production)
- Spotify OAuth PKCE (no NextAuth) + [iron-session](https://github.com/vvo/iron-session)
- [Resend](https://resend.com) for transactional email
- [Web Push](https://developer.mozilla.org/en-US/docs/Web/API/Push_API) (VAPID) for notifications
- [Pino](https://getpino.io) structured logging
- Deployed on [Fly.io](https://fly.io) with Docker

## Getting Started

### Prerequisites

- Node.js 20+
- A [Spotify Developer](https://developer.spotify.com/dashboard) app with redirect URI set to `http://127.0.0.1:3000/api/auth/callback`

### Setup

```bash
# Install dependencies
npm install

# Copy environment template and fill in your values
cp .env.example .env.local

# Run database migrations (creates local PGlite DB automatically)
npm run db:migrate

# Start the dev server
npm run dev
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000) to log in with Spotify.

### Environment Variables

See [`.env.example`](.env.example) for all variables. At minimum you need:

| Variable | Description |
|---|---|
| `SPOTIFY_CLIENT_ID` | From your Spotify Developer app |
| `SPOTIFY_REDIRECT_URI` | OAuth callback URL (`http://127.0.0.1:3000/api/auth/callback` for local) |
| `IRON_SESSION_PASSWORD` | Random string, min 32 characters |
| `POLL_SECRET` | Random string, min 16 characters (polling auth) |
| `NEXT_PUBLIC_APP_URL` | Full app URL (e.g., `http://127.0.0.1:3000`) |

Optional for full functionality:

| Variable | Description |
|---|---|
| `DATABASE_URL` | Production Postgres connection string (omit for local PGlite) |
| `RESEND_API_KEY` | Email invites via Resend |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` | Web push notifications |
| `TOKEN_ENCRYPTION_KEY` | AES-256-GCM encryption for Spotify tokens at rest |
| `ANTHROPIC_API_KEY` | AI vibe name generation (Claude Haiku) |
| `SPOTIFY_DEV_MODE` | Set `true` for Spotify apps in development mode (5-user cap, conservative limits) |

Generate VAPID keys:

```bash
npx web-push generate-vapid-keys
```

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start dev server |
| `npm run build` | Production build |
| `npm run lint` | ESLint |
| `npm run lint:strict` | ESLint with zero warnings |
| `npm run format` | Prettier format |
| `npm run type-check` | TypeScript check |
| `npm test` | Run unit tests (Vitest) |
| `npm run test:watch` | Tests in watch mode |
| `npm run db:migrate` | Run database migrations |
| `npm run db:generate` | Generate migrations from schema changes |
| `npm run security` | Local security scans (CodeQL + npm audit + Gitleaks) |
| `npm run security:codeql` | CodeQL SAST only |

## License

MIT
