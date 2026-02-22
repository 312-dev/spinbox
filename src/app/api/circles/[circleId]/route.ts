import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, getSession } from '@/lib/auth';
import { db } from '@/db';
import { circles, circleMembers, playlists } from '@/db/schema';
import { eq, and } from 'drizzle-orm';

// ─── Helpers ────────────────────────────────────────────────────────────────

/** Verify the user is the host of the circle. Returns error response or null. */
async function requireCircleHost(circleId: string, userId: string) {
  const circle = await db.query.circles.findFirst({
    where: eq(circles.id, circleId),
  });
  if (!circle) {
    return {
      error: NextResponse.json({ error: 'Circle not found' }, { status: 404 }),
      circle: null,
    };
  }
  if (circle.hostUserId !== userId) {
    return { error: NextResponse.json({ error: 'Not the host' }, { status: 403 }), circle: null };
  }
  return { error: null, circle };
}

/** Handle Client ID migration request. Returns a response if handled, or null to continue. */
async function handleClientIdMigration(
  newClientId: unknown,
  circleId: string,
  appStatus: string
): Promise<NextResponse | null> {
  if (!newClientId || typeof newClientId !== 'string') return null;

  if (appStatus === 'migrating') {
    return NextResponse.json({ error: 'A migration is already in progress' }, { status: 400 });
  }

  const { beginCircleMigration } = await import('@/lib/circle-health');
  const trimmedClientId = newClientId.trim();
  await beginCircleMigration(circleId, trimmedClientId);
  const returnPath = '/circle/' + circleId + '/settings';
  return NextResponse.json({
    migrating: true,
    reauthUrl: `/api/auth/login?clientId=${encodeURIComponent(trimmedClientId)}&circleAction=reauth&circleId=${encodeURIComponent(circleId)}&returnTo=${encodeURIComponent(returnPath)}`,
  });
}

/** Validate and apply name field. Returns error response or null. */
function validateName(
  name: unknown,
  updates: Partial<typeof circles.$inferInsert>
): NextResponse | null {
  if (name === undefined) return null;
  if (typeof name !== 'string' || name.trim().length === 0) {
    return NextResponse.json({ error: 'Name must be a non-empty string' }, { status: 400 });
  }
  updates.name = name.trim();
  return null;
}

/** Validate and apply maxMembers field. Returns error response or null. */
function validateMaxMembers(
  maxMembers: unknown,
  updates: Partial<typeof circles.$inferInsert>
): NextResponse | null {
  if (maxMembers === undefined) return null;
  const parsed = Number(maxMembers);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 6) {
    return NextResponse.json({ error: 'maxMembers must be between 1 and 6' }, { status: 400 });
  }
  updates.maxMembers = parsed;
  return null;
}

/** Validate and apply imageBase64 field. Returns error response or null. */
function validateImage(
  imageBase64: unknown,
  updates: Partial<typeof circles.$inferInsert>
): NextResponse | null {
  if (imageBase64 === undefined) return null;
  if (imageBase64 === null) {
    updates.imageUrl = null;
    return null;
  }
  if (typeof imageBase64 === 'string' && imageBase64.length > 0) {
    if (imageBase64.length > 350_000) {
      return NextResponse.json({ error: 'Image must be under 256KB' }, { status: 400 });
    }
    updates.imageUrl = `data:image/jpeg;base64,${imageBase64}`;
  }
  return null;
}

/** Update session circle name if it matches the active circle. */
async function syncSessionCircleName(circleId: string, newName: string): Promise<void> {
  const session = await getSession();
  if (session.activeCircleId === circleId) {
    session.activeCircleName = newName;
    await session.save();
  }
}

// ─── Route Handlers ─────────────────────────────────────────────────────────

// GET /api/circles/[circleId] — get circle details
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ circleId: string }> }
) {
  const user = await requireAuth();
  const { circleId } = await params;

  // Verify membership
  const membership = await db.query.circleMembers.findFirst({
    where: and(eq(circleMembers.circleId, circleId), eq(circleMembers.userId, user.id)),
  });
  if (!membership) {
    return NextResponse.json({ error: 'Not a member' }, { status: 403 });
  }

  const circle = await db.query.circles.findFirst({
    where: eq(circles.id, circleId),
    with: {
      host: true,
      members: {
        with: { user: true },
      },
    },
  });

  if (!circle) {
    return NextResponse.json({ error: 'Circle not found' }, { status: 404 });
  }

  return NextResponse.json({
    id: circle.id,
    name: circle.name,
    spotifyClientId: circle.spotifyClientId,
    inviteCode: circle.inviteCode,
    maxMembers: circle.maxMembers,
    appStatus: circle.appStatus,
    appInvalidatedAt: circle.appInvalidatedAt,
    createdAt: circle.createdAt,
    isHost: circle.hostUserId === user.id,
    host: {
      id: circle.host.id,
      displayName: circle.host.displayName,
      avatarUrl: circle.host.avatarUrl,
    },
    members: circle.members.map((m) => ({
      id: m.user.id,
      displayName: m.user.displayName,
      avatarUrl: m.user.avatarUrl,
      role: m.role,
      joinedAt: m.joinedAt,
    })),
  });
}

// PATCH /api/circles/[circleId] — update circle settings (host only)
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ circleId: string }> }
) {
  const user = await requireAuth();
  const { circleId } = await params;

  const { error: hostError, circle } = await requireCircleHost(circleId, user.id);
  if (hostError) return hostError;

  const body = await request.json();
  const { name, maxMembers, imageBase64, newClientId } = body;

  // Handle Client ID migration (allowed from active or invalid state)
  const migrationResponse = await handleClientIdMigration(newClientId, circleId, circle.appStatus);
  if (migrationResponse) return migrationResponse;

  const updates: Partial<typeof circles.$inferInsert> = {};

  const nameError = validateName(name, updates);
  if (nameError) return nameError;

  const maxMembersError = validateMaxMembers(maxMembers, updates);
  if (maxMembersError) return maxMembersError;

  const imageError = validateImage(imageBase64, updates);
  if (imageError) return imageError;

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: 'No valid fields to update' }, { status: 400 });
  }

  await db.update(circles).set(updates).where(eq(circles.id, circleId));

  // If name was updated, also update the session if this is the active circle
  if (updates.name) {
    await syncSessionCircleName(circleId, updates.name);
  }

  const updated = await db.query.circles.findFirst({
    where: eq(circles.id, circleId),
    with: {
      host: true,
      members: { with: { user: true } },
    },
  });

  return NextResponse.json(updated);
}

// DELETE /api/circles/[circleId] — delete circle (host only)
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ circleId: string }> }
) {
  const user = await requireAuth();
  const { circleId } = await params;

  const { error: hostError } = await requireCircleHost(circleId, user.id);
  if (hostError) return hostError;

  // Delete playlists in this circle first (no cascade on playlists.circleId)
  await db.delete(playlists).where(eq(playlists.circleId, circleId));

  // Cascade delete handles circle_members (ON DELETE CASCADE)
  await db.delete(circles).where(eq(circles.id, circleId));

  // Clear active circle from session if it was this circle
  const session = await getSession();
  if (session.activeCircleId === circleId) {
    session.activeCircleId = undefined;
    session.activeCircleName = undefined;
    await session.save();
  }

  return NextResponse.json({ success: true });
}
