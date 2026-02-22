import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

// ─── Hoisted mocks (available before vi.mock factories run) ──────────────────

const { mockSet, mockUpdate, mockFindFirst } = vi.hoisted(() => {
  const mockWhere = vi.fn().mockResolvedValue(undefined);
  const mockSet = vi.fn(() => ({ where: mockWhere }));
  const mockUpdate = vi.fn(() => ({ set: mockSet }));
  const mockFindFirst = vi.fn().mockResolvedValue(null);
  return { mockSet, mockUpdate, mockFindFirst };
});

// ─── Module mocks ────────────────────────────────────────────────────────────

vi.mock('@/lib/auth', () => ({
  requireAuth: vi.fn().mockResolvedValue({
    id: 'user-1',
    spotifyId: 'spotify-user-1',
    displayName: 'Test User',
    avatarUrl: null,
  }),
}));

vi.mock('@/db', () => ({
  db: {
    query: {
      users: { findFirst: mockFindFirst },
    },
    update: mockUpdate,
  },
}));

vi.mock('@/db/schema', () => ({ users: { id: 'id' } }));
vi.mock('drizzle-orm', () => ({ eq: vi.fn((a, b) => ({ field: a, value: b })) }));

// Do NOT mock notification-prefs — import real module for actual merge logic

import { PATCH } from '../route';
import { DEFAULT_NOTIFICATION_PREFS } from '@/lib/notification-prefs';

// ─── Helpers ─────────────────────────────────────────────────────────────────

function makeRequest(body: Record<string, unknown>): NextRequest {
  return new NextRequest('http://localhost:3000/api/profile/preferences', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('PATCH /api/profile/preferences', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFindFirst.mockResolvedValue(null);
  });

  it('returns 400 when no valid fields provided (empty body)', async () => {
    const res = await PATCH(makeRequest({}));
    const json = await res.json();

    expect(res.status).toBe(400);
    expect(json.error).toBe('No valid fields');
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it('returns 400 for empty display name', async () => {
    const res = await PATCH(makeRequest({ displayName: '   ' }));
    const json = await res.json();

    expect(res.status).toBe(400);
    expect(json.error).toBe('Name must be 1-50 characters');
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it('returns 400 for display name over 50 characters', async () => {
    const longName = 'A'.repeat(51);
    const res = await PATCH(makeRequest({ displayName: longName }));
    const json = await res.json();

    expect(res.status).toBe(400);
    expect(json.error).toBe('Name must be 1-50 characters');
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it('successfully updates display name', async () => {
    const res = await PATCH(makeRequest({ displayName: '  Cool Name  ' }));
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(mockUpdate).toHaveBeenCalled();
    expect(mockSet).toHaveBeenCalledWith(expect.objectContaining({ displayName: 'Cool Name' }));
  });

  it('successfully updates notifyPush toggle', async () => {
    const res = await PATCH(makeRequest({ notifyPush: false }));
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(mockSet).toHaveBeenCalledWith(expect.objectContaining({ notifyPush: false }));
  });

  it('successfully updates notifyEmail toggle', async () => {
    const res = await PATCH(makeRequest({ notifyEmail: true }));
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(mockSet).toHaveBeenCalledWith(expect.objectContaining({ notifyEmail: true }));
  });

  it('successfully updates autoNegativeReactions toggle', async () => {
    const res = await PATCH(makeRequest({ autoNegativeReactions: true }));
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(mockSet).toHaveBeenCalledWith(expect.objectContaining({ autoNegativeReactions: true }));
  });

  it('successfully merges granular notification prefs', async () => {
    // Simulate user with existing custom prefs (reactions push disabled)
    const existingPrefs = { ...DEFAULT_NOTIFICATION_PREFS };
    existingPrefs.reactions = { push: false, email: false };

    mockFindFirst.mockResolvedValue({
      id: 'user-1',
      notificationPrefs: JSON.stringify(existingPrefs),
    });

    // Send partial update: enable reactions.push, change newTrack.email to false
    const res = await PATCH(
      makeRequest({
        notificationPrefs: {
          reactions: { push: true },
          newTrack: { email: false },
        },
      })
    );
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);

    // Verify the merged prefs passed to db.update
    expect(mockSet).toHaveBeenCalledTimes(1);
    const setArg = (mockSet.mock.calls[0] as unknown as [Record<string, string>])[0];
    const savedPrefs = JSON.parse(setArg!.notificationPrefs!);

    // reactions.push should now be true (was false, updated to true)
    expect(savedPrefs.reactions.push).toBe(true);
    // reactions.email should remain false (not updated)
    expect(savedPrefs.reactions.email).toBe(false);
    // newTrack.email should be false (updated)
    expect(savedPrefs.newTrack.email).toBe(false);
    // newTrack.push should remain true (not updated, kept from existing)
    expect(savedPrefs.newTrack.push).toBe(true);
    // Other types should retain their existing/default values
    expect(savedPrefs.memberJoined).toEqual(DEFAULT_NOTIFICATION_PREFS.memberJoined);
  });

  it('resets notification prefs when resetNotificationPrefs is true', async () => {
    const res = await PATCH(makeRequest({ resetNotificationPrefs: true }));
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(mockSet).toHaveBeenCalledWith(
      expect.objectContaining({ notificationPrefs: JSON.stringify(null) })
    );
  });

  it('updates multiple fields at once', async () => {
    const res = await PATCH(
      makeRequest({
        displayName: 'New Name',
        notifyPush: true,
        notifyEmail: false,
        autoNegativeReactions: true,
      })
    );
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(mockSet).toHaveBeenCalledWith(
      expect.objectContaining({
        displayName: 'New Name',
        notifyPush: true,
        notifyEmail: false,
        autoNegativeReactions: true,
      })
    );
  });
});
