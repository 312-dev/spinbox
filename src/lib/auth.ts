import { cookies } from 'next/headers';
import { getIronSession } from 'iron-session';
import { redirect } from 'next/navigation';
import { SessionData, sessionOptions } from './session';
import { db } from '@/db';
import { users, circleMembers } from '@/db/schema';
import { eq, and } from 'drizzle-orm';

export async function getSession() {
  const cookieStore = await cookies();
  return getIronSession<SessionData>(cookieStore, sessionOptions);
}

export async function getCurrentUser() {
  const session = await getSession();
  if (!session.userId) return null;

  const user = await db.query.users.findFirst({
    where: eq(users.id, session.userId),
  });

  return user ?? null;
}

export async function requireAuth() {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/welcome');
  }
  return user;
}

/**
 * Require an authenticated user with a verified email.
 * Redirects to /verify-email if the user hasn't verified their email yet.
 */
export async function requireVerifiedEmail() {
  const user = await requireAuth();
  if (!user.email) {
    redirect('/verify-email');
  }
  return user;
}

/**
 * Get the current user's membership in their active circle.
 * Returns the circle_members row with the circle relation (includes spotifyClientId, name, host),
 * or null if no active circle is set or the user is not a member.
 */
export async function getActiveCircleMembership() {
  const session = await getSession();
  if (!session.userId || !session.activeCircleId) return null;

  const membership = await db.query.circleMembers.findFirst({
    where: and(
      eq(circleMembers.userId, session.userId),
      eq(circleMembers.circleId, session.activeCircleId)
    ),
    with: {
      circle: {
        with: {
          host: true,
        },
      },
    },
  });

  return membership ?? null;
}

/**
 * Like requireCircle, but falls back to the user's first circle membership
 * if no activeCircleId is set in the session (e.g. for API routes called
 * before the dashboard has had a chance to sync the active circle).
 * Returns { user, membership } or 401/404 JSON if not resolvable.
 */
export async function requireAnyCircle() {
  const user = await requireAuth();
  const session = await getSession();

  // Try active circle first
  if (session.activeCircleId) {
    const membership = await db.query.circleMembers.findFirst({
      where: and(
        eq(circleMembers.userId, user.id),
        eq(circleMembers.circleId, session.activeCircleId)
      ),
    });
    if (membership) return { user, membership };
  }

  // Fall back to first circle membership
  const membership = await db.query.circleMembers.findFirst({
    where: eq(circleMembers.userId, user.id),
  });

  if (!membership) return null;
  return { user, membership };
}

/**
 * Require an authenticated user with an active circle membership.
 * Redirects to /login if not authenticated, or /dashboard if no active circle.
 * Returns { user, membership } where membership includes the circle relation.
 */
export async function requireCircle() {
  const user = await requireAuth();
  const membership = await getActiveCircleMembership();

  if (!membership) {
    redirect('/dashboard');
  }

  return { user, membership };
}

/**
 * Resolve the active circle for a user: prefer the session's activeCircleId
 * (if the user is actually a member), otherwise fall back to the user's first
 * circle membership.
 *
 * Returns `{ circleId: string }` or `null` if the user has no memberships.
 */
export async function getActiveOrDefaultCircleId(
  userId: string
): Promise<{ circleId: string } | null> {
  const session = await getSession();
  const activeId = session.activeCircleId ?? null;

  if (activeId) {
    const membership = await db.query.circleMembers.findFirst({
      where: and(eq(circleMembers.userId, userId), eq(circleMembers.circleId, activeId)),
    });
    if (membership) return { circleId: activeId };
  }

  // Fall back to first circle membership
  const first = await db.query.circleMembers.findFirst({
    where: eq(circleMembers.userId, userId),
  });
  return first ? { circleId: first.circleId } : null;
}

/**
 * Get all circle memberships for a given user, including circle details and host info.
 */
export async function getUserCircles(userId: string) {
  const memberships = await db.query.circleMembers.findMany({
    where: eq(circleMembers.userId, userId),
    with: {
      circle: {
        with: {
          host: true,
          members: {
            with: { user: true },
          },
        },
      },
    },
  });

  return memberships;
}
