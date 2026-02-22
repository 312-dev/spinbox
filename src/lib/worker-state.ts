/**
 * Persistent worker state stored in the database.
 *
 * Replaces in-memory cycle counters (savedCheckCycleCount, auditCycleCount, etc.)
 * that were lost on every server restart. The worker_state table stores simple
 * key-value pairs (counter name → integer value) that survive restarts and deploys.
 */

import { db } from '@/db';
import { workerState } from '@/db/schema';
import { eq, sql } from 'drizzle-orm';

/** Get a counter's current value. Returns 0 if the key doesn't exist. */
export async function getCounter(key: string): Promise<number> {
  const row = await db.query.workerState.findFirst({
    where: eq(workerState.key, key),
  });
  return row?.valueInt ?? 0;
}

/**
 * Increment a counter by 1 and return the new value.
 * Creates the key with value 1 if it doesn't exist.
 */
export async function incrementCounter(key: string): Promise<number> {
  const result = await db
    .insert(workerState)
    .values({ key, valueInt: 1, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: workerState.key,
      set: {
        valueInt: sql`${workerState.valueInt} + 1`,
        updatedAt: new Date(),
      },
    })
    .returning({ valueInt: workerState.valueInt });

  return result[0]?.valueInt ?? 0;
}

/** Reset a counter to 0. */
export async function resetCounter(key: string): Promise<void> {
  await db
    .insert(workerState)
    .values({ key, valueInt: 0, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: workerState.key,
      set: { valueInt: 0, updatedAt: new Date() },
    });
}

/** Get all counters as a map. */
export async function getAllCounters(): Promise<Record<string, number>> {
  const rows = await db.query.workerState.findMany({});
  const result: Record<string, number> = {};
  for (const row of rows) {
    result[row.key] = row.valueInt;
  }
  return result;
}
