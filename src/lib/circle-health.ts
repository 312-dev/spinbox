/**
 * Circle health state management.
 * Centralizes all circle-level and membership-level health transitions and notifications.
 */

import { db } from '@/db';
import { circles, circleMembers, users } from '@/db/schema';
import { eq, and, ne } from 'drizzle-orm';
import { logger } from '@/lib/logger';
import { sendEmail } from '@/lib/email';
import { clearCircleRateLimit } from '@/lib/spotify-budget';

const appUrl = () => process.env.NEXT_PUBLIC_APP_URL || 'https://spinbox.312.dev';

// ─── Circle-Level Health ────────────────────────────────────────────────────

/**
 * Mark a circle's Spotify app as invalid (deleted or broken).
 * Notifies the host (account-critical) and members (contextual severity).
 * Deduplicates: no-ops if circle is already invalid.
 */
export async function markCircleInvalid(circleId: string): Promise<void> {
  // Check current status to prevent duplicate notifications
  const circle = await db.query.circles.findFirst({
    where: eq(circles.id, circleId),
  });

  if (!circle || circle.appStatus !== 'active') {
    return; // Already invalid/migrating, or circle doesn't exist
  }

  // Mark circle as invalid
  await db
    .update(circles)
    .set({ appStatus: 'invalid', appInvalidatedAt: new Date() })
    .where(eq(circles.id, circleId));

  // Mark all members as needs_reauth
  await db
    .update(circleMembers)
    .set({ tokenStatus: 'needs_reauth' })
    .where(eq(circleMembers.circleId, circleId));

  logger.warn({ circleId, circleName: circle.name }, '[Spinbox] Circle marked as invalid');

  // Notify host (account-critical, bypasses prefs)
  const host = await db.query.users.findFirst({
    where: eq(users.id, circle.hostUserId),
  });

  if (host?.email) {
    await sendEmail(
      host.email,
      'Your Spotify app needs attention',
      `The Spotify developer app connected to your circle "${circle.name}" is no longer responding. Your circle has been paused and members can't track their listening. Go to Circle Settings to connect a new Spotify app.`,
      `${appUrl()}/circle/${circleId}/settings`,
      host.id,
      'Go to Settings'
    ).catch((err) => {
      logger.error(
        { error: err, circleId, userId: host.id },
        '[Spinbox] Failed to email host about invalid app'
      );
    });
  }

  // Notify non-host members with contextual severity
  const members = await db.query.circleMembers.findMany({
    where: and(eq(circleMembers.circleId, circleId), ne(circleMembers.userId, circle.hostUserId)),
  });

  for (const member of members) {
    try {
      // Check if this member has other healthy circles
      const otherHealthy = await db.query.circleMembers.findFirst({
        where: and(
          eq(circleMembers.userId, member.userId),
          ne(circleMembers.circleId, circleId),
          eq(circleMembers.tokenStatus, 'healthy'),
          ne(circleMembers.refreshToken, '')
        ),
        with: { circle: true },
      });

      const hasOtherCircles = otherHealthy && otherHealthy.circle.appStatus === 'active';
      const user = await db.query.users.findFirst({ where: eq(users.id, member.userId) });
      if (!user?.email) continue;

      if (hasOtherCircles) {
        // Non-critical: they can still use other circles
        const { notify } = await import('@/lib/notifications');
        await notify(
          member.userId,
          {
            title: 'Circle paused',
            body: `"${circle.name}" has been paused due to a Spotify app issue. Your other circles are unaffected.`,
            url: `${appUrl()}/dashboard`,
          },
          'circleHealth'
        );
      } else {
        // Critical: this is their only circle — send account-critical email
        await sendEmail(
          user.email,
          'Your circle has been paused',
          `"${circle.name}" has been paused because the host's Spotify app is no longer responding. You won't be able to use Spinbox until the host reconnects or you join another circle.`,
          `${appUrl()}/dashboard`,
          user.id,
          'Open Spinbox'
        );
      }
    } catch (err) {
      logger.error(
        { error: err, circleId, userId: member.userId },
        '[Spinbox] Failed to notify member about invalid circle'
      );
    }
  }
}

/**
 * Begin migrating a circle to a new Spotify Client ID.
 * Called when the host enters a new Client ID in circle settings.
 */
export async function beginCircleMigration(circleId: string, newClientId: string): Promise<void> {
  // Clear any Spotify rate limit for this circle — rate limits are per Client ID,
  // so the old limit doesn't apply to the new Client ID.
  clearCircleRateLimit(circleId);

  await db
    .update(circles)
    .set({ spotifyClientId: newClientId, appStatus: 'migrating' })
    .where(eq(circles.id, circleId));

  logger.info({ circleId, newClientId }, '[Spinbox] Circle migration started — rate limit cleared');
}

/**
 * Complete circle migration after host successfully re-authenticates.
 * Sets circle active, invalidates all non-host member tokens, notifies members.
 */
export async function completeCircleMigration(circleId: string): Promise<void> {
  const circle = await db.query.circles.findFirst({
    where: eq(circles.id, circleId),
  });

  if (!circle) return;

  // Set circle active
  await db
    .update(circles)
    .set({ appStatus: 'active', appInvalidatedAt: null })
    .where(eq(circles.id, circleId));

  // Invalidate all non-host members' tokens (old Client ID tokens won't work)
  await db
    .update(circleMembers)
    .set({ tokenStatus: 'needs_reauth', refreshToken: '' })
    .where(and(eq(circleMembers.circleId, circleId), ne(circleMembers.userId, circle.hostUserId)));

  logger.info({ circleId, circleName: circle.name }, '[Spinbox] Circle migration completed');

  // Notify non-host members to re-auth
  const members = await db.query.circleMembers.findMany({
    where: and(eq(circleMembers.circleId, circleId), ne(circleMembers.userId, circle.hostUserId)),
  });

  for (const member of members) {
    try {
      // Check if they have other healthy circles
      const otherHealthy = await db.query.circleMembers.findFirst({
        where: and(
          eq(circleMembers.userId, member.userId),
          ne(circleMembers.circleId, circleId),
          eq(circleMembers.tokenStatus, 'healthy'),
          ne(circleMembers.refreshToken, '')
        ),
        with: { circle: true },
      });

      const hasOtherCircles = otherHealthy && otherHealthy.circle.appStatus === 'active';
      const user = await db.query.users.findFirst({ where: eq(users.id, member.userId) });
      if (!user?.email) continue;

      if (hasOtherCircles) {
        const { notify } = await import('@/lib/notifications');
        await notify(
          member.userId,
          {
            title: 'Circle reconnected',
            body: `"${circle.name}" is back online. Reconnect your Spotify to resume.`,
            url: `${appUrl()}/dashboard`,
          },
          'circleHealth'
        );
      } else {
        // Account-critical: they need to re-auth to use Spinbox at all
        await sendEmail(
          user.email,
          `${circle.name} is back online`,
          `The host of "${circle.name}" has reconnected the Spotify app. Please log in to Spinbox and reconnect your account to resume tracking your listening.`,
          `${appUrl()}/dashboard`,
          user.id,
          'Reconnect'
        );
      }
    } catch (err) {
      logger.error(
        { error: err, circleId, userId: member.userId },
        '[Spinbox] Failed to notify member about migration completion'
      );
    }
  }
}

// ─── Member-Level Health ────────────────────────────────────────────────────

/**
 * Mark a single membership as needing re-authentication.
 * Clears the refresh token so polling skips this membership.
 */
export async function markMemberNeedsReauth(userId: string, circleId: string): Promise<void> {
  await db
    .update(circleMembers)
    .set({ tokenStatus: 'needs_reauth', refreshToken: '' })
    .where(and(eq(circleMembers.userId, userId), eq(circleMembers.circleId, circleId)));

  logger.info({ userId, circleId }, '[Spinbox] Member marked as needs_reauth');
}

/**
 * Mark a membership as healthy (e.g., after successful re-authentication).
 */
export async function markMemberHealthy(userId: string, circleId: string): Promise<void> {
  await db
    .update(circleMembers)
    .set({ tokenStatus: 'healthy' })
    .where(and(eq(circleMembers.userId, userId), eq(circleMembers.circleId, circleId)));
}
