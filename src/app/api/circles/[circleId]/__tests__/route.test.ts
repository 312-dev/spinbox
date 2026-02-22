import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

// ─── Mocks ──────────────────────────────────────────────────────────────────

const mockSession = {
  activeCircleId: undefined as string | undefined,
  activeCircleName: undefined as string | undefined,
  save: vi.fn(),
};

vi.mock('@/lib/auth', () => ({
  requireAuth: vi.fn(),
  getSession: vi.fn(() => mockSession),
}));

const mockWhere = vi.fn();
const mockSet = vi.fn(() => ({ where: mockWhere }));

vi.mock('@/db', () => ({
  db: {
    query: {
      circleMembers: { findFirst: vi.fn() },
      circles: { findFirst: vi.fn() },
    },
    update: vi.fn(() => ({ set: mockSet })),
    delete: vi.fn(() => ({ where: vi.fn() })),
  },
}));

vi.mock('@/db/schema', () => ({
  circles: { id: 'circles.id', $inferInsert: {} },
  circleMembers: { circleId: 'circleMembers.circleId', userId: 'circleMembers.userId' },
  playlists: { circleId: 'playlists.circleId' },
}));

vi.mock('drizzle-orm', () => ({
  eq: vi.fn((...args: unknown[]) => args),
  and: vi.fn((...args: unknown[]) => args),
}));

vi.mock('@/lib/circle-health', () => ({
  beginCircleMigration: vi.fn(),
}));

// ─── Helpers ────────────────────────────────────────────────────────────────

const mockUser = {
  id: 'user-1',
  spotifyId: 'spotify-user-1',
  displayName: 'Test User',
  avatarUrl: 'https://img.example.com/user1.jpg',
};

const mockHostUser = {
  id: 'user-1',
  displayName: 'Test User',
  avatarUrl: 'https://img.example.com/user1.jpg',
};

const mockMemberUser = {
  id: 'user-2',
  displayName: 'Other User',
  avatarUrl: 'https://img.example.com/user2.jpg',
};

function makeCircle(overrides: Record<string, unknown> = {}) {
  return {
    id: 'circle-1',
    name: 'Test Circle',
    spotifyClientId: 'client-123',
    inviteCode: 'INV123',
    maxMembers: 5,
    appStatus: 'active',
    appInvalidatedAt: null,
    createdAt: '2025-01-01T00:00:00.000Z',
    hostUserId: 'user-1',
    host: mockHostUser,
    members: [
      { user: mockHostUser, role: 'host', joinedAt: '2025-01-01T00:00:00.000Z' },
      { user: mockMemberUser, role: 'member', joinedAt: '2025-01-02T00:00:00.000Z' },
    ],
    ...overrides,
  };
}

function makeRequest(method: string, body?: Record<string, unknown>) {
  const url = 'https://test.swapify.app/api/circles/circle-1';
  const init: { method: string; headers?: Record<string, string>; body?: string } = { method };
  if (body) {
    init.headers = { 'Content-Type': 'application/json' };
    init.body = JSON.stringify(body);
  }
  return new NextRequest(url, init);
}

const routeParams = { params: Promise.resolve({ circleId: 'circle-1' }) };

// ─── Setup ──────────────────────────────────────────────────────────────────

beforeEach(() => {
  vi.clearAllMocks();
  mockSession.activeCircleId = undefined;
  mockSession.activeCircleName = undefined;
  mockSession.save.mockReset();
});

// ─── GET Tests ──────────────────────────────────────────────────────────────

describe('GET /api/circles/[circleId]', () => {
  it('returns 403 when user is not a circle member', async () => {
    const { requireAuth } = await import('@/lib/auth');
    vi.mocked(requireAuth).mockResolvedValue(mockUser as any);

    const { db } = await import('@/db');
    vi.mocked(db.query.circleMembers.findFirst).mockResolvedValue(undefined);

    const { GET } = await import('../route');
    const response = await GET(makeRequest('GET'), routeParams);

    expect(response.status).toBe(403);
    const data = await response.json();
    expect(data.error).toBe('Not a member');
  });

  it('returns 404 when circle not found', async () => {
    const { requireAuth } = await import('@/lib/auth');
    vi.mocked(requireAuth).mockResolvedValue(mockUser as any);

    const { db } = await import('@/db');
    vi.mocked(db.query.circleMembers.findFirst).mockResolvedValue({ id: 'cm-1' } as any);
    vi.mocked(db.query.circles.findFirst).mockResolvedValue(undefined);

    const { GET } = await import('../route');
    const response = await GET(makeRequest('GET'), routeParams);

    expect(response.status).toBe(404);
    const data = await response.json();
    expect(data.error).toBe('Circle not found');
  });

  it('returns circle details with isHost=true for host', async () => {
    const { requireAuth } = await import('@/lib/auth');
    vi.mocked(requireAuth).mockResolvedValue(mockUser as any);

    const circle = makeCircle();
    const { db } = await import('@/db');
    vi.mocked(db.query.circleMembers.findFirst).mockResolvedValue({ id: 'cm-1' } as any);
    vi.mocked(db.query.circles.findFirst).mockResolvedValue(circle as any);

    const { GET } = await import('../route');
    const response = await GET(makeRequest('GET'), routeParams);

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.isHost).toBe(true);
    expect(data.id).toBe('circle-1');
    expect(data.name).toBe('Test Circle');
    expect(data.spotifyClientId).toBe('client-123');
    expect(data.inviteCode).toBe('INV123');
    expect(data.maxMembers).toBe(5);
    expect(data.host).toEqual({
      id: 'user-1',
      displayName: 'Test User',
      avatarUrl: 'https://img.example.com/user1.jpg',
    });
    expect(data.members).toHaveLength(2);
    expect(data.members[0]).toEqual({
      id: 'user-1',
      displayName: 'Test User',
      avatarUrl: 'https://img.example.com/user1.jpg',
      role: 'host',
      joinedAt: '2025-01-01T00:00:00.000Z',
    });
    expect(data.members[1]).toEqual({
      id: 'user-2',
      displayName: 'Other User',
      avatarUrl: 'https://img.example.com/user2.jpg',
      role: 'member',
      joinedAt: '2025-01-02T00:00:00.000Z',
    });
  });

  it('returns circle details with isHost=false for non-host member', async () => {
    const nonHostUser = { ...mockUser, id: 'user-2' };
    const { requireAuth } = await import('@/lib/auth');
    vi.mocked(requireAuth).mockResolvedValue(nonHostUser as any);

    const circle = makeCircle(); // hostUserId is still 'user-1'
    const { db } = await import('@/db');
    vi.mocked(db.query.circleMembers.findFirst).mockResolvedValue({ id: 'cm-2' } as any);
    vi.mocked(db.query.circles.findFirst).mockResolvedValue(circle as any);

    const { GET } = await import('../route');
    const response = await GET(makeRequest('GET'), routeParams);

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.isHost).toBe(false);
    expect(data.id).toBe('circle-1');
  });
});

// ─── PATCH Tests ────────────────────────────────────────────────────────────

describe('PATCH /api/circles/[circleId]', () => {
  it('returns 404 when circle not found', async () => {
    const { requireAuth } = await import('@/lib/auth');
    vi.mocked(requireAuth).mockResolvedValue(mockUser as any);

    const { db } = await import('@/db');
    vi.mocked(db.query.circles.findFirst).mockResolvedValue(undefined);

    const { PATCH } = await import('../route');
    const response = await PATCH(makeRequest('PATCH', { name: 'New Name' }), routeParams);

    expect(response.status).toBe(404);
    const data = await response.json();
    expect(data.error).toBe('Circle not found');
  });

  it('returns 403 when user is not the host', async () => {
    const nonHostUser = { ...mockUser, id: 'user-2' };
    const { requireAuth } = await import('@/lib/auth');
    vi.mocked(requireAuth).mockResolvedValue(nonHostUser as any);

    const { db } = await import('@/db');
    vi.mocked(db.query.circles.findFirst).mockResolvedValue(makeCircle() as any);

    const { PATCH } = await import('../route');
    const response = await PATCH(makeRequest('PATCH', { name: 'New Name' }), routeParams);

    expect(response.status).toBe(403);
    const data = await response.json();
    expect(data.error).toBe('Not the host');
  });

  it('returns 400 for empty name', async () => {
    const { requireAuth } = await import('@/lib/auth');
    vi.mocked(requireAuth).mockResolvedValue(mockUser as any);

    const { db } = await import('@/db');
    vi.mocked(db.query.circles.findFirst).mockResolvedValue(makeCircle() as any);

    const { PATCH } = await import('../route');
    const response = await PATCH(makeRequest('PATCH', { name: '   ' }), routeParams);

    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error).toBe('Name must be a non-empty string');
  });

  it('returns 400 for invalid maxMembers', async () => {
    const { requireAuth } = await import('@/lib/auth');
    vi.mocked(requireAuth).mockResolvedValue(mockUser as any);

    const { db } = await import('@/db');
    vi.mocked(db.query.circles.findFirst).mockResolvedValue(makeCircle() as any);

    const { PATCH } = await import('../route');

    // Too high
    const response1 = await PATCH(makeRequest('PATCH', { maxMembers: 7 }), routeParams);
    expect(response1.status).toBe(400);
    const data1 = await response1.json();
    expect(data1.error).toBe('maxMembers must be between 1 and 6');

    // Too low
    const response2 = await PATCH(makeRequest('PATCH', { maxMembers: 0 }), routeParams);
    expect(response2.status).toBe(400);
    const data2 = await response2.json();
    expect(data2.error).toBe('maxMembers must be between 1 and 6');

    // Non-integer
    const response3 = await PATCH(makeRequest('PATCH', { maxMembers: 3.5 }), routeParams);
    expect(response3.status).toBe(400);
    const data3 = await response3.json();
    expect(data3.error).toBe('maxMembers must be between 1 and 6');
  });

  it('returns 400 for oversized image', async () => {
    const { requireAuth } = await import('@/lib/auth');
    vi.mocked(requireAuth).mockResolvedValue(mockUser as any);

    const { db } = await import('@/db');
    vi.mocked(db.query.circles.findFirst).mockResolvedValue(makeCircle() as any);

    const { PATCH } = await import('../route');
    const oversizedImage = 'x'.repeat(350_001);
    const response = await PATCH(
      makeRequest('PATCH', { imageBase64: oversizedImage }),
      routeParams
    );

    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error).toBe('Image must be under 256KB');
  });

  it('returns 400 when no valid fields to update', async () => {
    const { requireAuth } = await import('@/lib/auth');
    vi.mocked(requireAuth).mockResolvedValue(mockUser as any);

    const { db } = await import('@/db');
    vi.mocked(db.query.circles.findFirst).mockResolvedValue(makeCircle() as any);

    const { PATCH } = await import('../route');
    // Send body with no recognized update fields
    const response = await PATCH(makeRequest('PATCH', { unknownField: 'value' }), routeParams);

    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error).toBe('No valid fields to update');
  });

  it('successfully updates name and calls session.save when active circle', async () => {
    const { requireAuth } = await import('@/lib/auth');
    vi.mocked(requireAuth).mockResolvedValue(mockUser as any);

    const updatedCircle = makeCircle({ name: 'Updated Circle' });
    const { db } = await import('@/db');
    // First call: initial lookup. Second call: after update.
    vi.mocked(db.query.circles.findFirst)
      .mockResolvedValueOnce(makeCircle() as any)
      .mockResolvedValueOnce(updatedCircle as any);

    // Set session to have this circle as active
    mockSession.activeCircleId = 'circle-1';
    mockSession.activeCircleName = 'Test Circle';

    const { PATCH } = await import('../route');
    const response = await PATCH(makeRequest('PATCH', { name: 'Updated Circle' }), routeParams);

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.name).toBe('Updated Circle');

    // Verify db.update was called
    expect(db.update).toHaveBeenCalled();
    expect(mockSet).toHaveBeenCalledWith({ name: 'Updated Circle' });

    // Verify session was updated
    expect(mockSession.activeCircleName).toBe('Updated Circle');
    expect(mockSession.save).toHaveBeenCalled();
  });

  it('handles newClientId migration and returns migrating + reauthUrl', async () => {
    const { requireAuth } = await import('@/lib/auth');
    vi.mocked(requireAuth).mockResolvedValue(mockUser as any);

    const { db } = await import('@/db');
    vi.mocked(db.query.circles.findFirst).mockResolvedValue(
      makeCircle({ appStatus: 'active' }) as any
    );

    const { beginCircleMigration } = await import('@/lib/circle-health');

    const { PATCH } = await import('../route');
    const response = await PATCH(
      makeRequest('PATCH', { newClientId: ' new-client-id ' }),
      routeParams
    );

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.migrating).toBe(true);
    expect(data.reauthUrl).toContain('/api/auth/login');
    expect(data.reauthUrl).toContain('clientId=new-client-id');
    expect(data.reauthUrl).toContain('circleAction=reauth');
    expect(data.reauthUrl).toContain('circleId=circle-1');

    // Verify beginCircleMigration was called with trimmed client ID
    expect(beginCircleMigration).toHaveBeenCalledWith('circle-1', 'new-client-id');
  });

  it('returns 400 when migration already in progress', async () => {
    const { requireAuth } = await import('@/lib/auth');
    vi.mocked(requireAuth).mockResolvedValue(mockUser as any);

    const { db } = await import('@/db');
    vi.mocked(db.query.circles.findFirst).mockResolvedValue(
      makeCircle({ appStatus: 'migrating' }) as any
    );

    const { PATCH } = await import('../route');
    const response = await PATCH(
      makeRequest('PATCH', { newClientId: 'new-client-id' }),
      routeParams
    );

    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error).toBe('A migration is already in progress');
  });
});

// ─── DELETE Tests ───────────────────────────────────────────────────────────

describe('DELETE /api/circles/[circleId]', () => {
  it('returns 404 when circle not found', async () => {
    const { requireAuth } = await import('@/lib/auth');
    vi.mocked(requireAuth).mockResolvedValue(mockUser as any);

    const { db } = await import('@/db');
    vi.mocked(db.query.circles.findFirst).mockResolvedValue(undefined);

    const { DELETE } = await import('../route');
    const response = await DELETE(makeRequest('DELETE'), routeParams);

    expect(response.status).toBe(404);
    const data = await response.json();
    expect(data.error).toBe('Circle not found');
  });

  it('returns 403 when user is not the host', async () => {
    const nonHostUser = { ...mockUser, id: 'user-2' };
    const { requireAuth } = await import('@/lib/auth');
    vi.mocked(requireAuth).mockResolvedValue(nonHostUser as any);

    const { db } = await import('@/db');
    vi.mocked(db.query.circles.findFirst).mockResolvedValue(makeCircle() as any);

    const { DELETE } = await import('../route');
    const response = await DELETE(makeRequest('DELETE'), routeParams);

    expect(response.status).toBe(403);
    const data = await response.json();
    expect(data.error).toBe('Not the host');
  });

  it('successfully deletes circle and clears active session', async () => {
    const { requireAuth } = await import('@/lib/auth');
    vi.mocked(requireAuth).mockResolvedValue(mockUser as any);

    const { db } = await import('@/db');
    vi.mocked(db.query.circles.findFirst).mockResolvedValue(makeCircle() as any);

    // Set session to have this circle as active
    mockSession.activeCircleId = 'circle-1';
    mockSession.activeCircleName = 'Test Circle';

    const { DELETE } = await import('../route');
    const response = await DELETE(makeRequest('DELETE'), routeParams);

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.success).toBe(true);

    // Verify db.delete was called twice (playlists first, then circles)
    expect(db.delete).toHaveBeenCalledTimes(2);

    // Verify session was cleared
    expect(mockSession.activeCircleId).toBeUndefined();
    expect(mockSession.activeCircleName).toBeUndefined();
    expect(mockSession.save).toHaveBeenCalled();
  });
});
