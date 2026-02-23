'use client';

import { m } from 'motion/react';

/* ------------------------------------------------------------------ */
/*  Animated icon bullets for "shared song inbox" section              */
/* ------------------------------------------------------------------ */

const ICON_DRAW_S = 0.55;
const TEXT_FALL_S = 0.3;
const ITEM_GAP_S = 0.15;
const ITEM_TOTAL_S = ICON_DRAW_S + TEXT_FALL_S + ITEM_GAP_S;
const BULLETS_INITIAL_DELAY = 0.35;

function AnimatedPlus({ inView, delay }: { inView: boolean; delay: number }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <m.line
        x1="12"
        y1="5"
        x2="12"
        y2="19"
        initial={{ pathLength: 0, opacity: 0 }}
        animate={inView ? { pathLength: 1, opacity: 1 } : {}}
        transition={{ duration: ICON_DRAW_S * 0.55, delay, ease: 'easeOut' }}
      />
      <m.line
        x1="5"
        y1="12"
        x2="19"
        y2="12"
        initial={{ pathLength: 0, opacity: 0 }}
        animate={inView ? { pathLength: 1, opacity: 1 } : {}}
        transition={{
          duration: ICON_DRAW_S * 0.55,
          delay: delay + ICON_DRAW_S * 0.35,
          ease: 'easeOut',
        }}
      />
    </svg>
  );
}

function AnimatedHeart({ inView, delay }: { inView: boolean; delay: number }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <m.path
        d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"
        initial={{ pathLength: 0, opacity: 0 }}
        animate={inView ? { pathLength: 1, opacity: 1 } : {}}
        transition={{ duration: ICON_DRAW_S, delay, ease: 'easeOut' }}
      />
    </svg>
  );
}

function AnimatedArchive({ inView, delay }: { inView: boolean; delay: number }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <m.rect
        width="20"
        height="5"
        x="2"
        y="3"
        rx="1"
        initial={{ pathLength: 0, opacity: 0 }}
        animate={inView ? { pathLength: 1, opacity: 1 } : {}}
        transition={{ duration: ICON_DRAW_S * 0.45, delay, ease: 'easeOut' }}
      />
      <m.path
        d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"
        initial={{ pathLength: 0, opacity: 0 }}
        animate={inView ? { pathLength: 1, opacity: 1 } : {}}
        transition={{
          duration: ICON_DRAW_S * 0.45,
          delay: delay + ICON_DRAW_S * 0.35,
          ease: 'easeOut',
        }}
      />
      <m.path
        d="M10 12h4"
        initial={{ pathLength: 0, opacity: 0 }}
        animate={inView ? { pathLength: 1, opacity: 1 } : {}}
        transition={{
          duration: ICON_DRAW_S * 0.25,
          delay: delay + ICON_DRAW_S * 0.7,
          ease: 'easeOut',
        }}
      />
    </svg>
  );
}

const INBOX_BULLETS = [
  { key: 'add', text: 'Everyone adds their picks to the Swaplist' },
  { key: 'react', text: 'Swipe right on bangers, left on skips' },
  { key: 'archive', text: 'Liked tracks to Spotify, skips to Outcasts' },
] as const;

export function InboxBullets({ inView }: { inView: boolean }) {
  return (
    <div className="space-y-3">
      {INBOX_BULLETS.map((item, i) => {
        const iconDelay = BULLETS_INITIAL_DELAY + i * ITEM_TOTAL_S;
        const textDelay = iconDelay + ICON_DRAW_S;
        return (
          <div key={item.key} className="flex items-center gap-3">
            <span className="w-6 shrink-0 flex items-center justify-center text-brand">
              {item.key === 'add' && <AnimatedPlus inView={inView} delay={iconDelay} />}
              {item.key === 'react' && <AnimatedHeart inView={inView} delay={iconDelay} />}
              {item.key === 'archive' && <AnimatedArchive inView={inView} delay={iconDelay} />}
            </span>
            <m.span
              className="text-sm text-white/45"
              initial={{ opacity: 0, y: 8 }}
              animate={inView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: TEXT_FALL_S, delay: textDelay, ease: 'easeOut' }}
            >
              {item.text}
            </m.span>
          </div>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Playlist panel mockup                                               */
/* ------------------------------------------------------------------ */

export default function PlaylistPanelMockup() {
  return (
    <div className="relative select-none">
      <div className="absolute -inset-12 bg-accent-green/[0.04] rounded-full blur-3xl pointer-events-none" />
      <div className="relative glass rounded-2xl overflow-hidden">
        <div className="flex items-center gap-3 p-4 pb-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/mockup/weekend-vibes.svg"
            alt=""
            className="w-10 h-10 rounded-lg object-cover shrink-0"
          />
          <div className="flex-1 min-w-0">
            <p className="text-[13px] font-semibold text-white">Weekend Vibes</p>
            <div className="flex items-center gap-1.5 mt-0.5">
              <div className="flex -space-x-1">
                {[
                  '/images/mockup/member-1.jpg',
                  '/images/mockup/member-2.jpg',
                  '/images/mockup/member-3.jpg',
                ].map((src, i) => (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    key={i}
                    src={src}
                    alt=""
                    className="w-3.5 h-3.5 rounded-full border border-[#0a0a0a] object-cover"
                  />
                ))}
              </div>
              <span className="text-[9px] text-white/35">3 members &middot; 8 tracks</span>
            </div>
          </div>
        </div>
        <div className="flex mx-3 gap-1 mb-2.5">
          {[
            { label: 'Swaplist', count: 5, active: true, icon: 'music' },
            { label: 'Liked', count: 2, active: false, icon: 'thumbsUp' },
            { label: 'Outcasts', count: 1, active: false, icon: 'thumbsDown' },
          ].map((tab) => (
            <div
              key={tab.label}
              className={`px-2.5 py-1.5 rounded-full text-[10px] font-medium flex items-center justify-center gap-1 ${
                tab.active
                  ? 'bg-accent-lime text-black font-semibold'
                  : 'bg-white/[0.06] text-white/40 border border-white/[0.06]'
              }`}
            >
              {tab.icon === 'music' && (
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  className="w-2.5 h-2.5"
                >
                  <path d="M9 18V5l12-2v13" />
                  <circle cx="6" cy="18" r="3" />
                  <circle cx="18" cy="16" r="3" />
                </svg>
              )}
              {tab.icon === 'thumbsUp' && (
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  className="w-2.5 h-2.5"
                >
                  <path d="M7 10v12" />
                  <path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z" />
                </svg>
              )}
              {tab.icon === 'thumbsDown' && (
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  className="w-2.5 h-2.5"
                >
                  <path d="M17 14V2" />
                  <path d="M9 18.12 10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.76a2 2 0 0 0-1.79 1.11L14 22a3.13 3.13 0 0 1-3-3.88Z" />
                </svg>
              )}
              {tab.label}
              {tab.count > 0 && (
                <span
                  className={`text-[8px] font-bold rounded-full px-0.5 min-w-[10px] inline-flex items-center justify-center ${tab.active ? 'bg-black/30 text-accent-lime' : 'bg-white/10 text-white/40'}`}
                >
                  {tab.count}
                </span>
              )}
            </div>
          ))}
        </div>
        <div className="px-3 pb-3 space-y-1">
          <div className="flex items-center gap-2 p-2 rounded-xl bg-white/[0.03]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/mockup/future-nostalgia.jpg"
              alt=""
              className="w-10 h-10 rounded-lg shrink-0 object-cover"
            />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1">
                <p className="text-[11px] font-medium text-white truncate">Levitating</p>
                <span className="text-[10px]">{'\uD83D\uDD25'}</span>
              </div>
              <p className="text-[9px] text-white/35">Dua Lipa &middot; 2h</p>
            </div>
            <div className="w-6 h-6 rounded-full border-2 border-brand flex items-center justify-center shrink-0">
              <svg
                className="w-3 h-3 text-brand"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
              >
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
          </div>
          <div className="relative rounded-xl">
            <div className="flex items-center gap-2 p-2 bg-white/[0.03] rounded-xl">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/mockup/after-hours.jpg"
                alt=""
                className="w-10 h-10 rounded-lg shrink-0 object-cover"
              />
              <div className="flex-1 min-w-0">
                <p className="text-[11px] font-medium text-white truncate">Blinding Lights</p>
                <p className="text-[9px] text-white/35">The Weeknd &middot; 1h</p>
              </div>
              <div className="w-6 h-6 shrink-0 relative">
                <svg viewBox="0 0 24 24" className="w-6 h-6 -rotate-90">
                  <circle
                    cx="12"
                    cy="12"
                    r="10"
                    fill="none"
                    stroke="rgba(255,255,255,0.1)"
                    strokeWidth="2.5"
                  />
                  <circle
                    cx="12"
                    cy="12"
                    r="10"
                    fill="none"
                    stroke="#38BDF8"
                    strokeWidth="2.5"
                    strokeDasharray="42 63"
                    strokeLinecap="round"
                  />
                </svg>
                <span className="absolute inset-0 flex items-center justify-center text-[6px] text-white/50 font-medium">
                  2/3
                </span>
              </div>
            </div>
            <div className="absolute inset-0 flex items-center justify-center rounded-xl bg-black/40">
              <div className="glass-elevated rounded-full px-2.5 py-1.5 flex gap-2 shadow-lg shadow-black/60">
                {[
                  '\uD83D\uDC4D',
                  '\uD83D\uDC4E',
                  '\uD83D\uDD25',
                  '\u2764\uFE0F',
                  '\uD83C\uDFB5',
                ].map((e) => (
                  <span key={e} className="text-[11px] leading-none">
                    {e}
                  </span>
                ))}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 p-2 rounded-xl bg-white/[0.03]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/mockup/espresso.jpg"
              alt=""
              className="w-10 h-10 rounded-lg shrink-0 object-cover"
            />
            <div className="flex-1 min-w-0">
              <p className="text-[11px] font-medium text-white truncate">Espresso</p>
              <p className="text-[9px] text-white/35">Sabrina Carpenter &middot; 30m</p>
            </div>
            <div className="w-6 h-6 rounded-full border-2 border-white/15 flex items-center justify-center shrink-0">
              <span className="text-[6px] text-white/30 font-medium">0/3</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
