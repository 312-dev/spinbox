import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { db } from '@/db';
import { users } from '@/db/schema';
import { eq } from 'drizzle-orm';
import {
  NOTIFICATION_TYPES,
  parseNotificationPrefs,
  type NotificationPrefs,
} from '@/lib/notification-prefs';

/** Validate and return trimmed display name, or an error response. */
function validateDisplayName(raw: string): { name: string } | { error: NextResponse } {
  const name = raw.trim();
  if (name.length === 0 || name.length > 50) {
    return {
      error: NextResponse.json({ error: 'Name must be 1-50 characters' }, { status: 400 }),
    };
  }
  return { name };
}

/** Extract master toggle updates from the request body. */
function extractToggles(body: Record<string, unknown>, updates: Record<string, boolean | string>) {
  if (body.notifyPush !== undefined) updates.notifyPush = !!body.notifyPush;
  if (body.notifyEmail !== undefined) updates.notifyEmail = !!body.notifyEmail;
  if (body.autoNegativeReactions !== undefined)
    updates.autoNegativeReactions = !!body.autoNegativeReactions;
  if (body.helpBannerDismissed !== undefined)
    updates.helpBannerDismissed = !!body.helpBannerDismissed;
}

/** Merge incoming granular notification preferences with current DB state. */
async function mergeNotificationPrefs(
  userId: string,
  incoming: Partial<NotificationPrefs>
): Promise<string> {
  const currentUser = await db.query.users.findFirst({ where: eq(users.id, userId) });
  const current = parseNotificationPrefs(currentUser?.notificationPrefs);

  for (const type of NOTIFICATION_TYPES) {
    const entry = incoming[type];
    if (!entry) continue;
    if (typeof entry.push === 'boolean') current[type].push = entry.push;
    if (typeof entry.email === 'boolean') current[type].email = entry.email;
  }

  return JSON.stringify(current);
}

export async function PATCH(request: NextRequest) {
  const user = await requireAuth();
  const body = await request.json();

  const updates: Record<string, boolean | string> = {};

  // Display name
  if (typeof body.displayName === 'string') {
    const result = validateDisplayName(body.displayName);
    if ('error' in result) return result.error;
    updates.displayName = result.name;
  }

  // Master toggles
  extractToggles(body, updates);

  // Granular notification prefs
  if (body.notificationPrefs && typeof body.notificationPrefs === 'object') {
    updates.notificationPrefs = await mergeNotificationPrefs(user.id, body.notificationPrefs);
  }

  // Reset to defaults
  if (body.resetNotificationPrefs) {
    updates.notificationPrefs = JSON.stringify(null);
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: 'No valid fields' }, { status: 400 });
  }

  await db.update(users).set(updates).where(eq(users.id, user.id));
  return NextResponse.json({ success: true });
}
