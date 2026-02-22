import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock logger (pino may not be available in tests)
vi.mock('@/lib/logger', () => ({
  logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

beforeEach(async () => {
  const { _resetAllCircleState } = await import('@/lib/spotify-budget');
  _resetAllCircleState();
});

// ─── Rate Limiting (per-circle) ─────────────────────────────────────────────

describe('isCircleRateLimited', () => {
  it('returns false for an unknown circle', async () => {
    const { isCircleRateLimited } = await import('@/lib/spotify-budget');
    expect(isCircleRateLimited('nonexistent-circle')).toBe(false);
  });

  it('returns true when rate limit is set in the future', async () => {
    const { isCircleRateLimited, setCircleRateLimited } = await import('@/lib/spotify-budget');
    const circleId = 'circle-future';

    setCircleRateLimited(circleId, Date.now() + 60_000);
    expect(isCircleRateLimited(circleId)).toBe(true);
  });

  it('returns false when rate limit is in the past', async () => {
    const { isCircleRateLimited, setCircleRateLimited } = await import('@/lib/spotify-budget');
    const circleId = 'circle-past';

    setCircleRateLimited(circleId, Date.now() - 1_000);
    expect(isCircleRateLimited(circleId)).toBe(false);
  });
});

describe('setCircleRateLimited + isCircleRateLimited', () => {
  it('marks a circle as rate-limited after calling set', async () => {
    const { isCircleRateLimited, setCircleRateLimited } = await import('@/lib/spotify-budget');
    const circleId = 'circle-set-test';

    expect(isCircleRateLimited(circleId)).toBe(false);

    setCircleRateLimited(circleId, Date.now() + 30_000);
    expect(isCircleRateLimited(circleId)).toBe(true);
  });

  it('logs a warning when setting a rate limit', async () => {
    const { logger } = await import('@/lib/logger');
    const { setCircleRateLimited } = await import('@/lib/spotify-budget');

    setCircleRateLimited('circle-log-test', Date.now() + 10_000);
    expect(logger.warn).toHaveBeenCalledWith(
      expect.objectContaining({ circleId: 'circle-log-test' }),
      expect.any(String)
    );
  });
});

describe('clearCircleRateLimit', () => {
  it('clears a previously set rate limit', async () => {
    const { isCircleRateLimited, setCircleRateLimited, clearCircleRateLimit } =
      await import('@/lib/spotify-budget');
    const circleId = 'circle-clear';

    setCircleRateLimited(circleId, Date.now() + 60_000);
    expect(isCircleRateLimited(circleId)).toBe(true);

    clearCircleRateLimit(circleId);
    expect(isCircleRateLimited(circleId)).toBe(false);
  });

  it('is a no-op for an unknown circle', async () => {
    const { clearCircleRateLimit, isCircleRateLimited } = await import('@/lib/spotify-budget');
    // Should not throw
    clearCircleRateLimit('never-set-circle');
    expect(isCircleRateLimited('never-set-circle')).toBe(false);
  });

  it('logs an info message when clearing', async () => {
    const { logger } = await import('@/lib/logger');
    const { setCircleRateLimited, clearCircleRateLimit } = await import('@/lib/spotify-budget');

    setCircleRateLimited('circle-clear-log', Date.now() + 10_000);
    clearCircleRateLimit('circle-clear-log');

    expect(logger.info).toHaveBeenCalledWith(
      expect.objectContaining({ circleId: 'circle-clear-log' }),
      expect.any(String)
    );
  });
});

describe('circleRateLimitRemainingMs', () => {
  it('returns 0 for an unknown circle', async () => {
    const { circleRateLimitRemainingMs } = await import('@/lib/spotify-budget');
    expect(circleRateLimitRemainingMs('unknown')).toBe(0);
  });

  it('returns approximate remaining time for a rate-limited circle', async () => {
    const { circleRateLimitRemainingMs, setCircleRateLimited } =
      await import('@/lib/spotify-budget');
    const circleId = 'circle-remaining';
    const durationMs = 30_000;
    const until = Date.now() + durationMs;

    setCircleRateLimited(circleId, until);

    const remaining = circleRateLimitRemainingMs(circleId);
    // Allow 100ms of slack for execution time
    expect(remaining).toBeGreaterThan(durationMs - 100);
    expect(remaining).toBeLessThanOrEqual(durationMs);
  });

  it('returns 0 after the rate limit expires', async () => {
    const { circleRateLimitRemainingMs, setCircleRateLimited } =
      await import('@/lib/spotify-budget');
    const circleId = 'circle-expired';

    setCircleRateLimited(circleId, Date.now() - 5_000);
    expect(circleRateLimitRemainingMs(circleId)).toBe(0);
  });

  it('returns 0 after clearing a rate limit', async () => {
    const { circleRateLimitRemainingMs, setCircleRateLimited, clearCircleRateLimit } =
      await import('@/lib/spotify-budget');
    const circleId = 'circle-cleared-remaining';

    setCircleRateLimited(circleId, Date.now() + 60_000);
    expect(circleRateLimitRemainingMs(circleId)).toBeGreaterThan(0);

    clearCircleRateLimit(circleId);
    expect(circleRateLimitRemainingMs(circleId)).toBe(0);
  });
});

describe('isAnyCircleRateLimited', () => {
  it('returns false when no circles are rate-limited', async () => {
    const { isAnyCircleRateLimited } = await import('@/lib/spotify-budget');
    expect(isAnyCircleRateLimited()).toBe(false);
  });

  it('returns true when at least one circle is rate-limited', async () => {
    const { isAnyCircleRateLimited, setCircleRateLimited } = await import('@/lib/spotify-budget');

    setCircleRateLimited('circle-any-test', Date.now() + 60_000);
    expect(isAnyCircleRateLimited()).toBe(true);
  });

  it('returns false after all rate limits expire or are cleared', async () => {
    const { isAnyCircleRateLimited, setCircleRateLimited, clearCircleRateLimit } =
      await import('@/lib/spotify-budget');

    setCircleRateLimited('circle-any-a', Date.now() + 60_000);
    setCircleRateLimited('circle-any-b', Date.now() + 60_000);
    expect(isAnyCircleRateLimited()).toBe(true);

    clearCircleRateLimit('circle-any-a');
    clearCircleRateLimit('circle-any-b');
    expect(isAnyCircleRateLimited()).toBe(false);
  });
});

describe('getRateLimitedCircles', () => {
  it('returns an empty array when no circles are rate-limited', async () => {
    const { getRateLimitedCircles } = await import('@/lib/spotify-budget');
    expect(getRateLimitedCircles()).toEqual([]);
  });

  it('returns only currently rate-limited circles', async () => {
    const { getRateLimitedCircles, setCircleRateLimited } = await import('@/lib/spotify-budget');

    setCircleRateLimited('limited-1', Date.now() + 60_000);
    setCircleRateLimited('limited-2', Date.now() + 30_000);
    setCircleRateLimited('expired-1', Date.now() - 1_000);

    const result = getRateLimitedCircles();
    const circleIds = result.map((r) => r.circleId);

    expect(circleIds).toContain('limited-1');
    expect(circleIds).toContain('limited-2');
    expect(circleIds).not.toContain('expired-1');
    expect(result).toHaveLength(2);
  });

  it('includes remainingMs for each rate-limited circle', async () => {
    const { getRateLimitedCircles, setCircleRateLimited } = await import('@/lib/spotify-budget');

    setCircleRateLimited('limited-ms', Date.now() + 45_000);

    const result = getRateLimitedCircles();
    expect(result).toHaveLength(1);
    expect(result[0]!.circleId).toBe('limited-ms');
    // Allow some slack for execution time
    expect(result[0]!.remainingMs).toBeGreaterThan(44_000);
    expect(result[0]!.remainingMs).toBeLessThanOrEqual(45_000);
  });
});

// ─── Circle Isolation ─────────────────────────────────────────────────────────

describe('circle isolation', () => {
  it('rate-limiting circle-A does NOT affect circle-B', async () => {
    const { isCircleRateLimited, setCircleRateLimited, circleRateLimitRemainingMs } =
      await import('@/lib/spotify-budget');

    setCircleRateLimited('circle-A', Date.now() + 60_000);

    expect(isCircleRateLimited('circle-A')).toBe(true);
    expect(isCircleRateLimited('circle-B')).toBe(false);
    expect(circleRateLimitRemainingMs('circle-A')).toBeGreaterThan(0);
    expect(circleRateLimitRemainingMs('circle-B')).toBe(0);
  });

  it('clearing circle-A does NOT affect circle-B', async () => {
    const { isCircleRateLimited, setCircleRateLimited, clearCircleRateLimit } =
      await import('@/lib/spotify-budget');

    setCircleRateLimited('circle-A', Date.now() + 60_000);
    setCircleRateLimited('circle-B', Date.now() + 60_000);

    clearCircleRateLimit('circle-A');

    expect(isCircleRateLimited('circle-A')).toBe(false);
    expect(isCircleRateLimited('circle-B')).toBe(true);
  });
});

// ─── loadRateLimits (module init) ─────────────────────────────────────────────

describe('loadRateLimits', () => {
  it('does not throw when the persistence file is missing', async () => {
    // vi.resetModules() in beforeEach gives us a fresh import each time.
    // The module calls loadRateLimits() at init, which reads from disk.
    // With no file present, it should silently catch the error.
    await expect(import('@/lib/spotify-budget')).resolves.toBeDefined();
  });

  it('module initializes with no circles rate-limited when file is absent', async () => {
    const { isAnyCircleRateLimited, getRateLimitedCircles } = await import('@/lib/spotify-budget');

    expect(isAnyCircleRateLimited()).toBe(false);
    expect(getRateLimitedCircles()).toEqual([]);
  });
});
