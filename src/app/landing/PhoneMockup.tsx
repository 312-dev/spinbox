'use client';

import { useEffect, useMemo, useState } from 'react';
import { m, AnimatePresence } from 'motion/react';
import { Music } from 'lucide-react';
import { springs, fade } from '@/lib/motion';
import { useAlbumColors } from '@/hooks/useAlbumColors';
import type { MockupPhase } from './types';
import { MOCKUP_TRACKS } from './types';
import { MockupProgressRing, MockupNotification } from './MockupParts';

function PhoneMockupInner({
  phase,
  listenProgress,
  showOverlay,
  selectedEmoji,
  espressoVisible,
}: {
  phase: MockupPhase;
  listenProgress: number;
  showOverlay: boolean;
  selectedEmoji: string | null;
  espressoVisible: boolean;
}) {
  const coverUrl = '/images/mockup/weekend-vibes.jpg';
  const albumColors = useAlbumColors(coverUrl);

  // Live clock for status bar
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);
  const timeStr = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

  // Derive inbox count from phase
  const inboxCount = useMemo(() => {
    switch (phase) {
      case 'resting':
      case 'reset':
        return 2;
      case 'song-added':
        return 3;
      case 'listening':
        return Math.max(1, 3 - listenProgress);
      case 'reaction':
      case 'archive':
        return 1;
    }
  }, [phase, listenProgress]);

  // Track visibility
  const visibleTracks = useMemo(() => {
    const base = MOCKUP_TRACKS.slice(0, 2);
    if (espressoVisible) return [MOCKUP_TRACKS[2], ...base];
    return base;
  }, [espressoVisible]);

  // Espresso-specific states
  const espressoListened = phase === 'archive' ? 3 : phase === 'listening' ? listenProgress : 0;
  const espressoComplete = phase === 'archive';
  const showEspressoReaction = phase === 'reaction' && !showOverlay && selectedEmoji !== null;
  const isEspressoArchiving = phase === 'archive';

  return (
    <div className="relative mx-auto w-[290px] select-none">
      {/* Frame */}
      <div className="rounded-[2.5rem] border-[3px] border-white/[0.12] bg-black p-3 shadow-2xl shadow-black/60">
        {/* Screen */}
        <div
          className="rounded-[2rem] overflow-hidden relative"
          style={{
            height: 540,
            backgroundColor: '#0a0a0a',
            backgroundImage: albumColors.isExtracted
              ? albumColors.backgroundImage
              : 'linear-gradient(to bottom, #081420, #0a0a0a)',
          }}
        >
          {/* iOS notification banner */}
          <MockupNotification phase={phase} />

          {/* Status bar */}
          <div className="flex justify-between items-center px-6 pt-4 pb-1 text-[10px]">
            <span className="font-semibold text-white/70" suppressHydrationWarning>
              {timeStr}
            </span>
            <div className="flex items-center gap-1 text-white/50">
              <div className="flex items-end gap-[2px]">
                {[3, 5, 7, 10].map((h) => (
                  <div key={h} className="w-[3px] rounded-sm bg-white/60" style={{ height: h }} />
                ))}
              </div>
              <div className="w-4 h-2.5 rounded-sm border border-white/50 ml-1">
                <div className="w-2.5 h-1.5 bg-white/50 rounded-sm m-px" />
              </div>
            </div>
          </div>

          {/* Playlist header */}
          <div className="px-5 pt-2 pb-3 text-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/mockup/weekend-vibes.jpg"
              alt="Weekend Vibes"
              className="w-16 h-16 mx-auto rounded-xl mb-2 shadow-lg object-cover"
            />
            <h3 className="text-sm font-bold text-white">Weekend Vibes</h3>
            <div className="flex items-center justify-center gap-1.5 mt-1">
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
                    alt={`Member ${i + 1}`}
                    className="w-4 h-4 rounded-full border border-[#081420] object-cover"
                  />
                ))}
              </div>
              <span className="text-[9px] text-white/40">3 members &middot; 8 tracks</span>
            </div>
          </div>

          {/* Tab bar */}
          <div className="flex mx-3 gap-1 mb-2">
            <div className="px-2 py-1 rounded-full bg-accent-lime text-black text-[8px] font-semibold flex items-center justify-center gap-0.5">
              <Music className="w-2 h-2" />
              <span>Swaplist</span>
              <span className="bg-black/30 text-accent-lime text-[6px] font-bold rounded-full px-0.5 min-w-[10px] inline-flex items-center justify-center">
                {inboxCount}
              </span>
            </div>
            <div className="px-2 py-1 rounded-full bg-white/[0.06] border border-white/[0.06] text-white/40 text-[8px] flex items-center justify-center gap-0.5">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="w-2 h-2"
              >
                <path d="M7 10v12" />
                <path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z" />
              </svg>
              <span>Liked</span>
              <span className="bg-white/10 text-[6px] rounded-full px-0.5 min-w-[10px] inline-flex items-center justify-center">
                2
              </span>
            </div>
            <div className="px-2 py-1 rounded-full bg-white/[0.06] border border-white/[0.06] text-white/40 text-[8px] flex items-center justify-center gap-0.5">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="w-2 h-2"
              >
                <path d="M17 14V2" />
                <path d="M9 18.12 10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.76a2 2 0 0 0-1.79 1.11L14 22a3.13 3.13 0 0 1-3-3.88Z" />
              </svg>
              <span>Outcasts</span>
              <span className="bg-white/10 text-[6px] rounded-full px-0.5 min-w-[10px] inline-flex items-center justify-center">
                1
              </span>
            </div>
          </div>

          {/* Track rows */}
          <div className="px-3 space-y-1">
            <AnimatePresence mode="popLayout">
              {visibleTracks.map((track) => {
                if (!track) return null;
                const isLevitating = track.id === 'levitating';
                const isBlinding = track.id === 'blinding';
                const isEspresso = track.id === 'espresso';
                return (
                  <m.div
                    key={track.id}
                    layout
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: 40, transition: { duration: 0.3 } }}
                    transition={springs.gentle}
                  >
                    <m.div
                      className="relative rounded-xl overflow-hidden"
                      animate={isEspresso && phase === 'reaction' ? { x: [0, 15, 0] } : { x: 0 }}
                      transition={
                        isEspresso && phase === 'reaction'
                          ? { duration: 0.6, times: [0, 0.4, 1], ease: 'easeInOut' }
                          : { duration: 0 }
                      }
                    >
                      {isEspresso && (
                        <m.div
                          className="absolute inset-0 bg-gradient-to-r from-accent-green/30 to-accent-green/10 rounded-xl"
                          animate={phase === 'reaction' ? { opacity: [0, 0.6, 0] } : { opacity: 0 }}
                          transition={
                            phase === 'reaction'
                              ? { duration: 0.6, times: [0, 0.3, 1] }
                              : { duration: 0 }
                          }
                        />
                      )}
                      <div
                        className={`flex items-center gap-2 p-2 rounded-xl bg-white/[0.03] relative ${
                          isLevitating || (isEspressoArchiving && isEspresso) ? 'opacity-50' : ''
                        }`}
                      >
                        <div className="relative w-10 h-10 rounded-lg shrink-0 overflow-hidden">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={track.src}
                            alt={track.title}
                            className="w-10 h-10 rounded-lg object-cover"
                          />
                          {isEspresso && phase === 'listening' && (
                            <div className="absolute inset-0 bg-black/40 rounded-lg flex items-end justify-center gap-[2px] pb-1.5">
                              {[0, 200, 400].map((delay) => (
                                <span
                                  key={delay}
                                  className="equalizer-bar w-[3px] rounded-full bg-brand"
                                  style={{ animationDelay: `${delay}ms` }}
                                />
                              ))}
                            </div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1">
                            <p className="text-[11px] font-medium text-white truncate">
                              {track.title}
                            </p>
                            {isLevitating && <span className="text-[10px]">{'\uD83D\uDD25'}</span>}
                            {isEspresso && showEspressoReaction && (
                              <m.span
                                className="text-[10px]"
                                initial={{ scale: 0 }}
                                animate={{ scale: 1 }}
                                transition={springs.snappy}
                              >
                                {'\uD83D\uDD25'}
                              </m.span>
                            )}
                            {isEspresso && phase === 'song-added' && (
                              <svg
                                className="w-3 h-3 text-brand shrink-0 pending-reaction-pulse"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                              >
                                <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
                              </svg>
                            )}
                          </div>
                          <p className="text-[9px] text-white/35">
                            {isEspresso && phase === 'listening' ? (
                              <span className="text-accent-green">Listening...</span>
                            ) : (
                              <>
                                {track.artist} &middot; {track.time}
                              </>
                            )}
                          </p>
                        </div>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={track.addedBy}
                          alt=""
                          className="w-4 h-4 rounded-full object-cover shrink-0"
                        />
                        {isLevitating && <MockupProgressRing listened={3} total={3} isComplete />}
                        {isBlinding && (
                          <MockupProgressRing listened={2} total={3} isComplete={false} />
                        )}
                        {isEspresso && (
                          <MockupProgressRing
                            listened={espressoListened}
                            total={3}
                            isComplete={espressoComplete}
                          />
                        )}
                      </div>
                      <AnimatePresence>
                        {isEspresso && showOverlay && (
                          <m.div
                            className="absolute inset-0 flex items-center justify-center rounded-xl bg-black/40 z-10"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            transition={fade}
                          >
                            <m.div
                              className="rounded-2xl bg-white/10 backdrop-blur-xl border border-white/[0.12] px-2.5 py-1.5 flex gap-2 shadow-lg shadow-black/60"
                              initial={{ scale: 0.6, opacity: 0 }}
                              animate={{ scale: 1, opacity: 1 }}
                              exit={{ scale: 0.6, opacity: 0 }}
                              transition={springs.snappy}
                            >
                              {[
                                '\uD83D\uDC4D',
                                '\uD83D\uDC4E',
                                '\uD83D\uDD25',
                                '\u2764\uFE0F',
                                '\uD83C\uDFB5',
                              ].map((emoji) => (
                                <m.span
                                  key={emoji}
                                  className={`text-[11px] p-1 rounded-xl leading-none transition-all ${selectedEmoji === emoji ? 'bg-white/15 ring-1 ring-white/20' : ''}`}
                                  animate={selectedEmoji === emoji ? { scale: 1.1 } : { scale: 1 }}
                                  transition={springs.snappy}
                                >
                                  {emoji}
                                </m.span>
                              ))}
                            </m.div>
                          </m.div>
                        )}
                      </AnimatePresence>
                    </m.div>
                  </m.div>
                );
              })}
            </AnimatePresence>
          </div>

          {/* Bottom nav */}
          <div className="absolute bottom-3 left-3 right-3">
            <div className="flex justify-around items-center py-2.5 rounded-2xl bg-black/80 backdrop-blur-sm border-t border-white/[0.08]">
              <div className="flex flex-col items-center gap-0.5">
                <svg
                  className="w-4 h-4 text-white/30"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                  <polyline points="9 22 9 12 15 12 15 22" />
                </svg>
                <span className="text-[8px] text-white/30">Home</span>
              </div>
              <div className="flex flex-col items-center gap-0.5">
                <svg
                  className="w-4 h-4 text-accent-lime"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="M21 15V6" />
                  <path d="M18.5 18a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z" />
                  <path d="M12 12H3" />
                  <path d="M16 6H3" />
                  <path d="M12 18H3" />
                </svg>
                <span className="text-[8px] text-accent-lime font-medium">Swaplists</span>
              </div>
              <div className="flex flex-col items-center gap-0.5">
                <svg
                  className="w-4 h-4 text-white/30"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
                </svg>
                <span className="text-[8px] text-white/30">Activity</span>
              </div>
              <div className="flex flex-col items-center gap-0.5">
                <svg
                  className="w-4 h-4 text-white/30"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <circle cx="12" cy="8" r="4" />
                  <path d="M20 21a8 8 0 1 0-16 0" />
                </svg>
                <span className="text-[8px] text-white/30">Profile</span>
              </div>
            </div>
          </div>
        </div>
      </div>
      {/* Glow */}
      <div className="absolute -inset-16 -z-10 bg-brand/12 rounded-full blur-3xl hidden lg:block" />
    </div>
  );
}

export default function AnimatedPhoneSection({
  phase,
  listenProgress,
  showOverlay,
  selectedEmoji,
  espressoVisible,
}: {
  phase: MockupPhase;
  listenProgress: number;
  showOverlay: boolean;
  selectedEmoji: string | null;
  espressoVisible: boolean;
}) {
  return (
    <div className="relative">
      <div className="origin-top rotate-0 scale-[1.15] sm:scale-[1.05] lg:rotate-[3deg] lg:scale-[1.55] translate-y-[5%]">
        <PhoneMockupInner
          phase={phase}
          listenProgress={listenProgress}
          showOverlay={showOverlay}
          selectedEmoji={selectedEmoji}
          espressoVisible={espressoVisible}
        />
      </div>
    </div>
  );
}
