export type EmailType =
  | 'playlist-invite'
  | 'circle-invite'
  | 'email-verify'
  | 'disconnect'
  | 'circle-paused-host'
  | 'circle-paused-member'
  | 'circle-online'
  | 'notification';

export interface TemplateData {
  /** Bold heading text (HTML supported for accent spans) */
  title: string;
  /** Body paragraph (supports <strong> tags) */
  body: string;
  /** CTA button URL */
  url?: string;
  /** CTA button text (default: "Open Swapify") */
  buttonLabel?: string;
  /** Button icon key (default: 'play') */
  buttonIcon?: 'play' | 'check' | 'sliders' | 'link' | 'headphones';
  /** Unsubscribe URL (auto-generated from userId if not provided) */
  unsubUrl?: string | null;
  /** Show "How it works" feature rows (invite emails only) */
  showFeatureRows?: boolean;
  /** Italic aside text below CTA (e.g. "(don't leave them hanging)") */
  aside?: string;
  /** Primary accent color (hex, e.g. "#38BDF8") */
  accentColor?: string;
  /** Secondary/lighter accent for gradients */
  accentColorLight?: string;
  /** Small uppercase badge text above heading (e.g. "SWAPLIST INVITE") */
  badge?: string;
  /** Badge background color (10% opacity version auto-computed in template) */
  badgeColor?: string;
}
