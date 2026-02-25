'use client';

import { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { m } from 'motion/react';
import { springs, STAGGER_DELAY } from '@/lib/motion';
import { subscribeToPush } from '@/lib/push-client';
import type { Icon } from '@phosphor-icons/react';
import {
  BellIcon,
  EnvelopeIcon,
  MusicNoteIcon,
  UsersIcon,
  HeartIcon,
  UserPlusIcon,
  VinylRecordIcon,
  PlaylistIcon,
  StarIcon,
  ArrowCounterClockwiseIcon,
  ActivityIcon,
} from '@phosphor-icons/react';
import {
  NOTIFICATION_TYPES,
  NOTIFICATION_TYPE_LABELS,
  DEFAULT_NOTIFICATION_PREFS,
  parseNotificationPrefs,
  type NotificationType,
  type NotificationPrefs,
} from '@/lib/notification-prefs';
import { SectionHeader, ToggleRow, MiniToggle } from './ProfileToggle';
import { updatePreference, updateNotificationPref, resetNotificationPrefs } from './profile-api';
import EmailSection from './EmailSection';

/** Map notification types to distinctive icons */
const NOTIFICATION_ICONS: Record<NotificationType, Icon> = {
  newTrack: MusicNoteIcon,
  newSpinbox: PlaylistIcon,
  memberJoined: UserPlusIcon,
  reactions: HeartIcon,
  trackRemoved: VinylRecordIcon,
  circleJoined: UsersIcon,
  playlistFollowed: StarIcon,
  circleHealth: ActivityIcon,
  trackApproved: HeartIcon,
  trackRejected: ArrowCounterClockwiseIcon,
  voteNeeded: BellIcon,
};

interface NotificationSettingsProps {
  user: {
    email: string | null;
    pendingEmail: string | null;
    notifyPush: boolean;
    notifyEmail: boolean;
    notificationPrefs: string | null;
  };
  initialEmailVerified: boolean;
  initialEmailError: string | null;
}

export default function NotificationSettings({
  user,
  initialEmailVerified,
  initialEmailError,
}: NotificationSettingsProps) {
  const [prefs, setPrefs] = useState<NotificationPrefs>(() =>
    parseNotificationPrefs(user.notificationPrefs)
  );
  const [pushMaster, setPushMaster] = useState(user.notifyPush);
  const [emailMaster, setEmailMaster] = useState(user.notifyEmail);
  const [browserPushState, setBrowserPushState] = useState<
    'granted' | 'denied' | 'default' | 'unsupported' | null
  >(null);

  // Detect browser notification permission and sync push toggle
  useEffect(() => {
    if (!('Notification' in window) || !('serviceWorker' in navigator)) {
      setBrowserPushState('unsupported');
      if (pushMaster) setPushMaster(false);
      return;
    }
    const perm = Notification.permission;
    setBrowserPushState(perm);
    if (perm !== 'granted' && pushMaster) {
      setPushMaster(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handlePushMasterToggle(enabled: boolean): Promise<boolean> {
    if (enabled) {
      if (!('Notification' in window) || !('serviceWorker' in navigator)) {
        toast.error('Push notifications are not supported in this browser');
        return false;
      }

      if (Notification.permission === 'default') {
        const result = await Notification.requestPermission();
        setBrowserPushState(result);
        if (result !== 'granted') {
          toast.error('Notification permission denied');
          return false;
        }
        await subscribeToPush();
      } else if (Notification.permission === 'denied') {
        toast.error('Notifications are blocked. Enable them in your browser settings.');
        return false;
      } else if (Notification.permission === 'granted') {
        await subscribeToPush();
      }
    }

    const success = await updatePreference('notifyPush', enabled);
    if (success) setPushMaster(enabled);
    return success;
  }

  async function handleEmailMasterToggle(enabled: boolean): Promise<boolean> {
    const success = await updatePreference('notifyEmail', enabled);
    if (success) setEmailMaster(enabled);
    return success;
  }

  async function handleTypePrefToggle(
    type: NotificationType,
    channel: 'push' | 'email',
    value: boolean
  ) {
    const prev = prefs[type][channel];
    setPrefs((p) => ({
      ...p,
      [type]: { ...p[type], [channel]: value },
    }));

    const success = await updateNotificationPref(type, channel, value);
    if (!success) {
      setPrefs((p) => ({
        ...p,
        [type]: { ...p[type], [channel]: prev },
      }));
    }
  }

  async function handleReset() {
    const success = await resetNotificationPrefs();
    if (success) {
      setPrefs({ ...DEFAULT_NOTIFICATION_PREFS });
      toast.info('Notification preferences reset to defaults');
    }
  }

  return (
    <m.div
      className="surface-card overflow-hidden"
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ ...springs.gentle, delay: STAGGER_DELAY * 8 }}
    >
      <SectionHeader label="Notifications" />
      <div className="px-4 pb-4 space-y-3">
        <div>
          <ToggleRow
            icon={<BellIcon className="w-[18px] h-[18px] text-brand" />}
            label="push notifications"
            description="Browser & mobile push alerts"
            enabled={pushMaster}
            onChange={handlePushMasterToggle}
          />
          {browserPushState === 'denied' && (
            <p className="text-xs text-amber-400 mt-1.5 ml-9">
              Notifications are blocked in your browser. Enable them in your browser/OS settings to
              use push.
            </p>
          )}
          {browserPushState === 'unsupported' && (
            <p className="text-xs text-text-tertiary mt-1.5 ml-9">
              Push notifications are not supported in this browser.
            </p>
          )}
        </div>

        <div className="h-px bg-[var(--c-border)]" />

        <div>
          <ToggleRow
            icon={<EnvelopeIcon className="w-[18px] h-[18px] text-brand" />}
            label="email notifications"
            description="Email updates about your playlists"
            enabled={emailMaster}
            onChange={handleEmailMasterToggle}
          />

          {/* Email address management */}
          <EmailSection
            user={user}
            initialEmailVerified={initialEmailVerified}
            initialEmailError={initialEmailError}
          />
        </div>

        {/* Per-type toggles */}
        <div className="pt-1">
          <div className="flex items-center gap-3 my-3">
            <div className="h-px flex-1 bg-[var(--c-surface)]" />
            <span className="text-[11px] font-medium uppercase tracking-widest text-text-tertiary">
              By type
            </span>
            <button
              onClick={handleReset}
              className="flex items-center gap-1 text-[11px] text-text-tertiary hover:text-text-secondary transition-colors"
            >
              <ArrowCounterClockwiseIcon className="w-2.5 h-2.5" />
              reset
            </button>
            <div className="h-px flex-1 bg-[var(--c-surface)]" />
          </div>

          {/* Column headers */}
          <div className="flex items-center justify-end gap-3 mb-2 pr-0.5">
            <span className="text-[11px] font-medium uppercase tracking-widest text-text-tertiary w-10 text-center">
              Push
            </span>
            <span className="text-[11px] font-medium uppercase tracking-widest text-text-tertiary w-10 text-center">
              Email
            </span>
          </div>

          <div className="space-y-1">
            {NOTIFICATION_TYPES.map((type, i) => {
              const Icon = NOTIFICATION_ICONS[type];
              return (
                <m.div
                  key={type}
                  className="flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 -mx-3 hover:bg-overlay-subtle transition-colors"
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ ...springs.gentle, delay: STAGGER_DELAY * 10 + i * 0.04 }}
                >
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-[var(--c-surface)] flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4 text-text-secondary" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-text-primary">
                        {NOTIFICATION_TYPE_LABELS[type].label}
                      </p>
                      <p className="text-xs text-text-tertiary truncate">
                        {NOTIFICATION_TYPE_LABELS[type].description}
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-3 shrink-0">
                    <MiniToggle
                      enabled={prefs[type].push}
                      disabled={!pushMaster}
                      onChange={(v) => handleTypePrefToggle(type, 'push', v)}
                      label={`${NOTIFICATION_TYPE_LABELS[type].label} push`}
                    />
                    <MiniToggle
                      enabled={prefs[type].email}
                      disabled={!emailMaster}
                      onChange={(v) => handleTypePrefToggle(type, 'email', v)}
                      label={`${NOTIFICATION_TYPE_LABELS[type].label} email`}
                    />
                  </div>
                </m.div>
              );
            })}
          </div>
        </div>
      </div>
    </m.div>
  );
}
