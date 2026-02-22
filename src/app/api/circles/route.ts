import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, getUserCircles, getSession } from '@/lib/auth';

// GET /api/circles — list user's circles with active circle info
export async function GET() {
  const user = await requireAuth();
  const session = await getSession();

  const memberships = await getUserCircles(user.id);

  const circles = memberships.map((m) => ({
    id: m.circle.id,
    name: m.circle.name,
    imageUrl: m.circle.imageUrl ?? null,
    spotifyClientId: m.circle.spotifyClientId,
    inviteCode: m.circle.inviteCode,
    maxMembers: m.circle.maxMembers,
    appStatus: m.circle.appStatus,
    role: m.role,
    tokenStatus: m.tokenStatus,
    memberCount: m.circle.members.length,
    members: m.circle.members.map((cm) => ({
      id: cm.user.id,
      displayName: cm.user.displayName,
      avatarUrl: cm.user.avatarUrl ?? null,
      role: cm.role,
      joinedAt: cm.joinedAt.toISOString(),
    })),
  }));

  return NextResponse.json({
    circles,
    activeCircleId: session.activeCircleId ?? null,
  });
}

// POST /api/circles — create a new circle
// Circle creation requires OAuth with the circle's Spotify client ID.
// Use the OAuth login flow instead (GET /api/auth/login?action=create).
export async function POST(_request: NextRequest) {
  await requireAuth();

  return NextResponse.json(
    {
      error:
        'Use the OAuth flow to create a circle. Redirect to /login?action=create with the Spotify client ID.',
    },
    { status: 400 }
  );
}
