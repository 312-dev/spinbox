import { describe, it, expect, vi } from 'vitest';

// Mock the logger since it depends on pino which may not be available in tests
vi.mock('@/lib/logger', () => ({
  logger: {
    error: vi.fn(),
    warn: vi.fn(),
    info: vi.fn(),
    debug: vi.fn(),
  },
}));

// ─── isSpotifyDevMode ─────────────────────────────────────────────────────────

describe('isSpotifyDevMode', () => {
  it('returns false by default', async () => {
    vi.stubEnv('SPOTIFY_DEV_MODE', '');
    const { isSpotifyDevMode } = await import('@/lib/spotify-config');
    expect(isSpotifyDevMode()).toBe(false);
  });

  it('returns true when SPOTIFY_DEV_MODE is "true"', async () => {
    vi.stubEnv('SPOTIFY_DEV_MODE', 'true');
    const { isSpotifyDevMode } = await import('@/lib/spotify-config');
    expect(isSpotifyDevMode()).toBe(true);
  });
});

// ─── spotifyConfig ────────────────────────────────────────────────────────────

describe('spotifyConfig', () => {
  it('searchLimit is 10 in production mode', async () => {
    vi.stubEnv('SPOTIFY_DEV_MODE', '');
    const { spotifyConfig } = await import('@/lib/spotify-config');
    expect(spotifyConfig.searchLimit).toBe(10);
  });

  it('searchLimit is 5 in dev mode', async () => {
    vi.stubEnv('SPOTIFY_DEV_MODE', 'true');
    const { spotifyConfig } = await import('@/lib/spotify-config');
    expect(spotifyConfig.searchLimit).toBe(5);
  });

  it('pollIntervalMs is 30000 in production mode', async () => {
    vi.stubEnv('SPOTIFY_DEV_MODE', '');
    vi.stubEnv('POLL_INTERVAL_MS', '');
    const { spotifyConfig } = await import('@/lib/spotify-config');
    expect(spotifyConfig.pollIntervalMs).toBe(30_000);
  });

  it('pollIntervalMs is 60000 in dev mode', async () => {
    vi.stubEnv('SPOTIFY_DEV_MODE', 'true');
    vi.stubEnv('POLL_INTERVAL_MS', '');
    const { spotifyConfig } = await import('@/lib/spotify-config');
    expect(spotifyConfig.pollIntervalMs).toBe(60_000);
  });

  it('pollIntervalMs respects POLL_INTERVAL_MS override', async () => {
    vi.stubEnv('SPOTIFY_DEV_MODE', '');
    vi.stubEnv('POLL_INTERVAL_MS', '45000');
    const { spotifyConfig } = await import('@/lib/spotify-config');
    expect(spotifyConfig.pollIntervalMs).toBe(45_000);
  });

  it('apiCallBudget is 300 in production mode', async () => {
    vi.stubEnv('SPOTIFY_DEV_MODE', '');
    const { spotifyConfig } = await import('@/lib/spotify-config');
    expect(spotifyConfig.apiCallBudget).toBe(300);
  });

  it('apiCallBudget is 50 in dev mode', async () => {
    vi.stubEnv('SPOTIFY_DEV_MODE', 'true');
    const { spotifyConfig } = await import('@/lib/spotify-config');
    expect(spotifyConfig.apiCallBudget).toBe(50);
  });
});

// ─── Per-circle API call budget tracker (spotify-budget.ts) ──────────────────

describe('trackCircleApiCall / getCircleCallsInWindow', () => {
  it('increments the call count for a circle', async () => {
    const { trackCircleApiCall, getCircleCallsInWindow } = await import('@/lib/spotify-budget');
    const circleId = 'test-circle-1';

    expect(getCircleCallsInWindow(circleId)).toBe(0);

    trackCircleApiCall(circleId);
    trackCircleApiCall(circleId);
    trackCircleApiCall(circleId);

    expect(getCircleCallsInWindow(circleId)).toBe(3);
  });

  it('tracks calls independently per circle', async () => {
    const { trackCircleApiCall, getCircleCallsInWindow } = await import('@/lib/spotify-budget');

    trackCircleApiCall('circle-a');
    trackCircleApiCall('circle-a');
    trackCircleApiCall('circle-b');

    expect(getCircleCallsInWindow('circle-a')).toBe(2);
    expect(getCircleCallsInWindow('circle-b')).toBe(1);
  });
});

describe('isCircleOverBudget', () => {
  it('returns true when calls reach the budget', async () => {
    // Use dev mode so budget is 50 (more practical to fill)
    vi.stubEnv('SPOTIFY_DEV_MODE', 'true');
    const { trackCircleApiCall, isCircleOverBudget } = await import('@/lib/spotify-budget');
    const circleId = 'test-circle-1';

    expect(isCircleOverBudget(circleId)).toBe(false);

    // Fill up to the budget of 50
    for (let i = 0; i < 50; i++) {
      trackCircleApiCall(circleId);
    }

    expect(isCircleOverBudget(circleId)).toBe(true);
  });
});

describe('isCircleApproachingBudget', () => {
  it('returns true at 80% or more of the budget', async () => {
    vi.stubEnv('SPOTIFY_DEV_MODE', 'true');
    const { trackCircleApiCall, isCircleApproachingBudget } = await import('@/lib/spotify-budget');
    const circleId = 'test-circle-1';

    // Budget is 50, 80% = 40
    for (let i = 0; i < 39; i++) {
      trackCircleApiCall(circleId);
    }
    expect(isCircleApproachingBudget(circleId)).toBe(false);

    // One more to hit 40 (80%)
    trackCircleApiCall(circleId);
    expect(isCircleApproachingBudget(circleId)).toBe(true);
  });
});

// ─── waitForCircleBudget ─────────────────────────────────────────────────────

describe('waitForCircleBudget', () => {
  it('resolves immediately when under budget', async () => {
    vi.stubEnv('SPOTIFY_DEV_MODE', '');
    const { waitForCircleBudget } = await import('@/lib/spotify-budget');
    // No calls tracked, well under budget — should resolve without delay
    await expect(waitForCircleBudget('test-circle-1')).resolves.toBeUndefined();
  });

  it('throws after maxWaitMs when over budget', async () => {
    vi.useFakeTimers();

    vi.stubEnv('SPOTIFY_DEV_MODE', 'true');
    const { trackCircleApiCall, waitForCircleBudget } = await import('@/lib/spotify-budget');
    const circleId = 'test-circle-1';

    // Fill budget (50 calls in dev mode)
    for (let i = 0; i < 50; i++) {
      trackCircleApiCall(circleId);
    }

    // Start waiting with a short maxWaitMs and immediately attach
    // a catch handler so the rejection is never "unhandled"
    let caught: Error | undefined;
    const promise = waitForCircleBudget(circleId, 3_000).catch((e: Error) => {
      caught = e;
    });

    // Advance timers past maxWaitMs -- the loop checks every 1s,
    // so advance in 1s increments to let each setTimeout resolve
    await vi.advanceTimersByTimeAsync(1_000);
    await vi.advanceTimersByTimeAsync(1_000);
    await vi.advanceTimersByTimeAsync(1_000);
    await vi.advanceTimersByTimeAsync(1_000);

    await promise;

    expect(caught).toBeDefined();
    expect(caught!.message).toBe(`Circle ${circleId} API call budget exceeded — try again shortly`);

    vi.useRealTimers();
  });
});
