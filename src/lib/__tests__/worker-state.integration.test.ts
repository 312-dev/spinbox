import { describe, it, expect, vi, beforeAll, afterAll, beforeEach } from 'vitest';
import { setupTestDb, teardownTestDb, truncateAllTables } from '@/test/db-setup';

// ─── Mocks ──────────────────────────────────────────────────────────────────

vi.mock('@/lib/logger', () => ({
  logger: {
    error: vi.fn(),
    warn: vi.fn(),
    info: vi.fn(),
    debug: vi.fn(),
  },
}));

// CRITICAL: Mock @/db to use the test PGlite database via a lazy getter.
// testDb is assigned in beforeAll, but the getter defers resolution until first access.
let testDb: Awaited<ReturnType<typeof setupTestDb>>;

vi.mock('@/db', () => ({
  get db() {
    return testDb;
  },
}));

// Import module under test AFTER mocks are declared
import { getCounter, incrementCounter, resetCounter, getAllCounters } from '@/lib/worker-state';

// ─── Test Suite ─────────────────────────────────────────────────────────────

describe('worker-state integration tests', () => {
  beforeAll(async () => {
    testDb = await setupTestDb();
  });

  afterAll(async () => {
    await teardownTestDb();
  });

  beforeEach(async () => {
    await truncateAllTables(testDb);
  });

  // ─── getCounter ─────────────────────────────────────────────────────────

  describe('getCounter', () => {
    it('returns 0 for a non-existent key', async () => {
      const value = await getCounter('non_existent_key');
      expect(value).toBe(0);
    });
  });

  // ─── incrementCounter ──────────────────────────────────────────────────

  describe('incrementCounter', () => {
    it('increments from 0 to 1 on first call', async () => {
      const value = await incrementCounter('test_counter');
      expect(value).toBe(1);
    });

    it('increments from 1 to 2 on second call', async () => {
      await incrementCounter('test_counter');
      const value = await incrementCounter('test_counter');
      expect(value).toBe(2);
    });

    it('creates the key if it does not exist', async () => {
      await incrementCounter('new_counter');

      const value = await getCounter('new_counter');
      expect(value).toBe(1);
    });
  });

  // ─── resetCounter ─────────────────────────────────────────────────────

  describe('resetCounter', () => {
    it('resets an incremented counter back to 0', async () => {
      await incrementCounter('reset_me');
      await incrementCounter('reset_me');
      await incrementCounter('reset_me');

      // Verify it was incremented
      const before = await getCounter('reset_me');
      expect(before).toBe(3);

      await resetCounter('reset_me');

      const after = await getCounter('reset_me');
      expect(after).toBe(0);
    });

    it('works on a non-existent key (creates it with value 0)', async () => {
      await resetCounter('does_not_exist');

      const value = await getCounter('does_not_exist');
      expect(value).toBe(0);
    });
  });

  // ─── getAllCounters ───────────────────────────────────────────────────

  describe('getAllCounters', () => {
    it('returns an empty object when no counters exist', async () => {
      const counters = await getAllCounters();
      expect(counters).toEqual({});
    });

    it('returns all counters after incrementing several', async () => {
      await incrementCounter('alpha');
      await incrementCounter('alpha');
      await incrementCounter('beta');
      await incrementCounter('gamma');
      await incrementCounter('gamma');
      await incrementCounter('gamma');

      const counters = await getAllCounters();
      expect(counters).toEqual({
        alpha: 2,
        beta: 1,
        gamma: 3,
      });
    });
  });

  // ─── Persistence across calls ─────────────────────────────────────────

  describe('counter persistence', () => {
    it('values accumulate across multiple increment calls', async () => {
      for (let i = 1; i <= 5; i++) {
        const value = await incrementCounter('accumulator');
        expect(value).toBe(i);
      }

      const finalValue = await getCounter('accumulator');
      expect(finalValue).toBe(5);
    });
  });
});
