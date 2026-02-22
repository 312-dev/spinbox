import { toast } from 'sonner';
import type { NotificationType } from '@/lib/notification-prefs';

export async function updatePreference(key: string, value: boolean): Promise<boolean> {
  try {
    const res = await fetch('/api/profile/preferences', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ [key]: value }),
    });
    if (!res.ok) throw new Error();
    return true;
  } catch {
    toast.error('Failed to save preference');
    return false;
  }
}

export async function updateNotificationPref(
  type: NotificationType,
  channel: 'push' | 'email',
  value: boolean
): Promise<boolean> {
  try {
    const res = await fetch('/api/profile/preferences', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        notificationPrefs: { [type]: { [channel]: value } },
      }),
    });
    if (!res.ok) throw new Error();
    return true;
  } catch {
    toast.error('Failed to save preference');
    return false;
  }
}

export async function resetNotificationPrefs(): Promise<boolean> {
  try {
    const res = await fetch('/api/profile/preferences', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ resetNotificationPrefs: true }),
    });
    if (!res.ok) throw new Error();
    return true;
  } catch {
    toast.error('Failed to reset preferences');
    return false;
  }
}
