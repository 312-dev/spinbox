/**
 * Standalone polling worker process.
 *
 * Runs the Spotify listening detection poll cycle on a configurable interval.
 * Separated from the Next.js web process so:
 * - Deploys don't interrupt polling
 * - Worker can be scaled independently
 * - Graceful shutdown preserves state
 *
 * Usage:
 *   Local dev:   npm run worker
 *   Production:  Fly process group (see fly.toml)
 */

// ─── Bootstrap: run migrations for PGlite (local dev) ──────────────────────
// In production, migrations run via fly.toml release_command.
// For local dev with PGlite, we need to run them here since
// instrumentation.ts doesn't run outside of Next.js.

async function bootstrap(): Promise<void> {
  // Load .env in local dev (dotenv is optional — not installed in production Docker image)
  try {
    await import('dotenv/config');
  } catch {
    // Production: env vars set via fly secrets, no dotenv needed
  }

  if (!process.env.DATABASE_URL) {
    const { PGlite } = await import('@electric-sql/pglite');
    const { drizzle } = await import('drizzle-orm/pglite');
    const { migrate } = await import('drizzle-orm/pglite/migrator');
    const { preparePgliteDataDir, cleanPgliteLock, markCleanShutdown } =
      await import('./db/pglite-lock');

    const dataPath = process.env.DATABASE_PATH ?? './data/spinbox-pg';
    preparePgliteDataDir(dataPath);
    cleanPgliteLock(dataPath);

    const client = new PGlite(dataPath);
    const tempDb = drizzle(client);
    await migrate(tempDb, { migrationsFolder: './drizzle' });
    await client.close();
    markCleanShutdown(dataPath);
  }
}

// ─── Main ────────────────────────────────────────────────────────────────────

let shuttingDown = false;

async function main(): Promise<void> {
  // Lazy-import to avoid loading before bootstrap completes
  const { logger } = await import('./lib/logger');
  const { loadRateLimits } = await import('./lib/spotify-budget');
  const { spotifyConfig } = await import('./lib/spotify-config');

  logger.info('[Worker] Starting Spinbox polling worker');

  // Load persisted rate limit state
  loadRateLimits();

  const intervalMs = spotifyConfig.pollIntervalMs;
  logger.info(`[Worker] Poll interval: ${intervalMs}ms`);

  // Graceful shutdown
  const shutdown = (signal: string) => {
    logger.info(`[Worker] ${signal} received, finishing current cycle...`);
    shuttingDown = true;
    // Give current cycle time to finish, then force exit
    setTimeout(() => {
      logger.warn('[Worker] Shutdown timeout — forcing exit');
      process.exit(0);
    }, 30_000);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  // Main polling loop
  while (!shuttingDown) {
    const cycleStart = Date.now();

    try {
      const { runPollCycle } = await import('./lib/polling');
      const result = await runPollCycle();

      if (result.listensRecorded > 0 || result.skipsDetected > 0 || result.tracksRemoved > 0) {
        logger.info(
          {
            usersPolled: result.usersPolled,
            listensRecorded: result.listensRecorded,
            skipsDetected: result.skipsDetected,
            tracksRemoved: result.tracksRemoved,
            durationMs: Date.now() - cycleStart,
          },
          '[Worker] Poll cycle complete'
        );
      }
    } catch (error) {
      logger.error({ error }, '[Worker] Poll cycle error');
    }

    // Sleep for remaining interval
    const elapsed = Date.now() - cycleStart;
    const sleepMs = Math.max(1000, intervalMs - elapsed);

    if (!shuttingDown) {
      await new Promise((r) => setTimeout(r, sleepMs));
    }
  }

  logger.info('[Worker] Shut down cleanly');
  process.exit(0);
}

// Run
bootstrap()
  .then(() => main())
  .catch((err) => {
    console.error('[Worker] Fatal error:', err);
    process.exit(1);
  });
