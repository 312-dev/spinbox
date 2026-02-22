import { describe, it, expect, vi } from 'vitest';
import { createLimiter } from '../concurrency';

// ─── helpers ────────────────────────────────────────────────────────────────

/** Returns a promise + manual resolve/reject handles. */
function deferred<T = void>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

/** Creates a concurrency tracker that measures max simultaneous tasks for a given limiter. */
function createConcurrencyTracker(limit: <T>(fn: () => Promise<T>) => Promise<T>) {
  let running = 0;
  let maxRunning = 0;

  const makeTask = () =>
    limit(async () => {
      running++;
      maxRunning = Math.max(maxRunning, running);
      await new Promise((r) => setTimeout(r, 10));
      running--;
    });

  const getMaxRunning = () => maxRunning;

  return { makeTask, getMaxRunning };
}

/** Creates a task that records when it starts/finishes and can be resolved externally. */
function trackedTask(log: string[]) {
  const d = deferred();
  const fn = async () => {
    log.push('start');
    await d.promise;
    log.push('end');
    return 'done';
  };
  return { fn, resolve: d.resolve, reject: d.reject };
}

// ─── basic functionality ────────────────────────────────────────────────────

describe('createLimiter', () => {
  it('runs a single task and returns its value', async () => {
    const limit = createLimiter(1);
    const result = await limit(() => Promise.resolve(42));
    expect(result).toBe(42);
  });

  it('runs a single async task that resolves after a delay', async () => {
    const limit = createLimiter(1);
    const result = await limit(
      () => new Promise<string>((r) => setTimeout(() => r('delayed'), 10))
    );
    expect(result).toBe('delayed');
  });

  // ─── concurrency enforcement ────────────────────────────────────────────

  describe('concurrency enforcement', () => {
    it('respects concurrency=1 — runs tasks sequentially', async () => {
      const limit = createLimiter(1);
      const log: string[] = [];

      const t1 = trackedTask(log);
      const t2 = trackedTask(log);

      const p1 = limit(t1.fn);
      const p2 = limit(t2.fn);

      // Only t1 should have started
      await vi.waitFor(() => expect(log).toEqual(['start']));

      t1.resolve(undefined);
      await p1;

      // Now t2 should start
      await vi.waitFor(() => expect(log).toContain('start'));
      expect(log.filter((e) => e === 'start').length).toBe(2);

      t2.resolve(undefined);
      await p2;

      expect(log).toEqual(['start', 'end', 'start', 'end']);
    });

    it('respects concurrency=2 — at most 2 tasks run simultaneously', async () => {
      const limit = createLimiter(2);
      const { makeTask, getMaxRunning } = createConcurrencyTracker(limit);

      await Promise.all([makeTask(), makeTask(), makeTask(), makeTask(), makeTask()]);

      expect(getMaxRunning()).toBe(2);
    });

    it('respects concurrency=3 — at most 3 tasks run simultaneously', async () => {
      const limit = createLimiter(3);
      const { makeTask, getMaxRunning } = createConcurrencyTracker(limit);

      await Promise.all(Array.from({ length: 10 }, () => makeTask()));

      expect(getMaxRunning()).toBe(3);
    });
  });

  // ─── all tasks complete ─────────────────────────────────────────────────

  describe('all tasks complete', () => {
    it('processes all queued tasks beyond the concurrency limit', async () => {
      const limit = createLimiter(2);
      const results: number[] = [];

      const tasks = Array.from({ length: 6 }, (_, i) =>
        limit(async () => {
          await new Promise((r) => setTimeout(r, 5));
          results.push(i);
          return i;
        })
      );

      const values = await Promise.all(tasks);

      expect(values).toEqual([0, 1, 2, 3, 4, 5]);
      expect(results).toHaveLength(6);
    });

    it('drains the queue completely even with concurrency=1', async () => {
      const limit = createLimiter(1);
      const order: number[] = [];

      const tasks = Array.from({ length: 5 }, (_, i) =>
        limit(async () => {
          order.push(i);
          return i;
        })
      );

      const values = await Promise.all(tasks);

      expect(values).toEqual([0, 1, 2, 3, 4]);
      expect(order).toEqual([0, 1, 2, 3, 4]);
    });
  });

  // ─── error propagation ──────────────────────────────────────────────────

  describe('error propagation', () => {
    it('propagates a rejected promise to the caller', async () => {
      const limit = createLimiter(1);
      const error = new Error('task failed');

      await expect(limit(() => Promise.reject(error))).rejects.toThrow('task failed');
    });

    it('propagates a thrown error inside the task', async () => {
      const limit = createLimiter(1);

      await expect(
        limit(async () => {
          throw new Error('sync throw');
        })
      ).rejects.toThrow('sync throw');
    });

    it('continues processing queued tasks after an error', async () => {
      const limit = createLimiter(1);

      const p1 = limit(() => Promise.reject(new Error('fail')));
      const p2 = limit(() => Promise.resolve('ok'));

      await expect(p1).rejects.toThrow('fail');
      await expect(p2).resolves.toBe('ok');
    });

    it('one failure does not affect other concurrent tasks', async () => {
      const limit = createLimiter(2);

      const results = await Promise.allSettled([
        limit(() => Promise.resolve('a')),
        limit(() => Promise.reject(new Error('b'))),
        limit(() => Promise.resolve('c')),
      ]);

      expect(results[0]).toEqual({ status: 'fulfilled', value: 'a' });
      expect(results[1]).toEqual({
        status: 'rejected',
        reason: expect.objectContaining({ message: 'b' }),
      });
      expect(results[2]).toEqual({ status: 'fulfilled', value: 'c' });
    });
  });

  // ─── FIFO ordering ──────────────────────────────────────────────────────

  describe('FIFO ordering', () => {
    it('starts queued tasks in FIFO order', async () => {
      const limit = createLimiter(1);
      const startOrder: number[] = [];

      const tasks = Array.from({ length: 5 }, (_, i) =>
        limit(async () => {
          startOrder.push(i);
          return i;
        })
      );

      await Promise.all(tasks);

      // Tasks should have started in the order they were enqueued
      expect(startOrder).toEqual([0, 1, 2, 3, 4]);
    });

    it('with concurrency=2, queued tasks start in FIFO after initial batch', async () => {
      const limit = createLimiter(2);
      const log: string[] = [];

      const t1 = trackedTask(log);
      const t2 = trackedTask(log);
      const t3 = trackedTask(log);
      const t4 = trackedTask(log);

      const p1 = limit(t1.fn);
      const p2 = limit(t2.fn);
      const p3 = limit(t3.fn); // queued first
      const p4 = limit(t4.fn); // queued second

      // t1 and t2 should be running
      await vi.waitFor(() => expect(log.filter((e) => e === 'start').length).toBe(2));

      // Finish t1 — t3 should start next (FIFO), not t4
      t1.resolve(undefined);
      await p1;

      await vi.waitFor(() => expect(log.filter((e) => e === 'start').length).toBe(3));

      // Finish t2 — t4 should start next
      t2.resolve(undefined);
      await p2;

      await vi.waitFor(() => expect(log.filter((e) => e === 'start').length).toBe(4));

      t3.resolve(undefined);
      t4.resolve(undefined);
      await Promise.all([p3, p4]);

      // All 4 tasks started and ended
      expect(log.filter((e) => e === 'start').length).toBe(4);
      expect(log.filter((e) => e === 'end').length).toBe(4);
    });
  });

  // ─── Promise.allSettled usage pattern ───────────────────────────────────

  describe('Promise.allSettled usage pattern', () => {
    it('works as expected with Promise.allSettled — the primary usage', async () => {
      const limit = createLimiter(3);
      const items = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

      const results = await Promise.allSettled(
        items.map((item) =>
          limit(async () => {
            if (item % 3 === 0) throw new Error(`fail-${item}`);
            return item * 2;
          })
        )
      );

      const fulfilled = results.filter((r) => r.status === 'fulfilled');
      const rejected = results.filter((r) => r.status === 'rejected');

      // Items 3, 6, 9 should fail
      expect(rejected).toHaveLength(3);
      // Items 1, 2, 4, 5, 7, 8, 10 should succeed
      expect(fulfilled).toHaveLength(7);

      // Verify fulfilled values
      const values = fulfilled.map((r) => (r as PromiseFulfilledResult<number>).value);
      expect(values).toEqual([2, 4, 8, 10, 14, 16, 20]);
    });

    it('all tasks settle even when many fail', async () => {
      const limit = createLimiter(2);

      const results = await Promise.allSettled(
        Array.from({ length: 5 }, (_, i) =>
          limit(async () => {
            throw new Error(`error-${i}`);
          })
        )
      );

      expect(results).toHaveLength(5);
      expect(results.every((r) => r.status === 'rejected')).toBe(true);
    });

    it('all tasks settle when all succeed', async () => {
      const limit = createLimiter(2);

      const results = await Promise.allSettled(
        Array.from({ length: 5 }, (_, i) => limit(async () => i))
      );

      expect(results).toHaveLength(5);
      expect(results.every((r) => r.status === 'fulfilled')).toBe(true);

      const values = results.map((r) => (r as PromiseFulfilledResult<number>).value);
      expect(values).toEqual([0, 1, 2, 3, 4]);
    });
  });

  // ─── edge cases ─────────────────────────────────────────────────────────

  describe('edge cases', () => {
    it('handles high concurrency with few tasks', async () => {
      const limit = createLimiter(100);
      const result = await limit(() => Promise.resolve('only-one'));
      expect(result).toBe('only-one');
    });

    it('handles concurrency=1 with many rapid tasks', async () => {
      const limit = createLimiter(1);
      const results = await Promise.all(
        Array.from({ length: 20 }, (_, i) => limit(() => Promise.resolve(i)))
      );
      expect(results).toEqual(Array.from({ length: 20 }, (_, i) => i));
    });

    it('a limiter can be reused across separate batches', async () => {
      const limit = createLimiter(2);

      // First batch
      const batch1 = await Promise.all([
        limit(() => Promise.resolve('a')),
        limit(() => Promise.resolve('b')),
      ]);
      expect(batch1).toEqual(['a', 'b']);

      // Second batch — limiter should still work correctly
      const batch2 = await Promise.all([
        limit(() => Promise.resolve('c')),
        limit(() => Promise.resolve('d')),
        limit(() => Promise.resolve('e')),
      ]);
      expect(batch2).toEqual(['c', 'd', 'e']);
    });
  });
});
