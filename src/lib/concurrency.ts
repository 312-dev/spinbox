/**
 * Zero-dependency concurrency limiter (p-limit equivalent).
 *
 * Used to parallelize polling across circles while controlling
 * the maximum number of concurrent operations.
 */

/**
 * Creates a concurrency limiter that allows at most `concurrency`
 * async operations to run simultaneously. Additional operations
 * are queued and started as slots become available.
 *
 * @example
 * const limit = createLimiter(5);
 * await Promise.allSettled(
 *   items.map(item => limit(() => processItem(item)))
 * );
 */
export function createLimiter(concurrency: number) {
  let active = 0;
  const queue: (() => void)[] = [];

  function next() {
    while (queue.length > 0 && active < concurrency) {
      active++;
      queue.shift()!();
    }
  }

  return async function limit<T>(fn: () => Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const run = async () => {
        try {
          resolve(await fn());
        } catch (e) {
          reject(e);
        } finally {
          active--;
          next();
        }
      };

      if (active < concurrency) {
        active++;
        run();
      } else {
        queue.push(run);
      }
    });
  };
}
