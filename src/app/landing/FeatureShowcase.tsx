'use client';

import { useEffect, useRef } from 'react';
import { m, useInView } from 'motion/react';
import { PlayIcon } from '@phosphor-icons/react';
import { springs } from '@/lib/motion';
import SpotifyIcon from './SpotifyIcon';
import CircleMockup from './CircleMockup';
import PlaylistPanelMockup, { InboxBullets } from './PlaylistPanelMockup';
import RoleCardsMockup from './RoleCardsMockup';

export default function FeatureShowcase({ onGetStarted }: { onGetStarted: () => void }) {
  const b1Ref = useRef<HTMLDivElement>(null);
  const b1InView = useInView(b1Ref, { once: true, margin: '-80px' });
  const b2Ref = useRef<HTMLDivElement>(null);
  const b2InView = useInView(b2Ref, { once: true, margin: '-80px' });
  const b4Ref = useRef<HTMLDivElement>(null);
  const b4InView = useInView(b4Ref, { once: true, margin: '-80px' });
  const ctaRef = useRef<HTMLDivElement>(null);
  const ctaInView = useInView(ctaRef, { once: true, margin: '-80px' });

  const ctaVideoRef = useRef<HTMLVideoElement>(null);
  const ctaVideoInView = useInView(ctaRef, { margin: '-60px' });

  useEffect(() => {
    const video = ctaVideoRef.current;
    if (!video) return;
    if (ctaVideoInView) {
      video.currentTime = 0;
      video.play().catch(() => {});
    } else {
      video.pause();
    }
  }, [ctaVideoInView]);

  return (
    <section id="how-it-works" className="relative px-5 py-20 sm:py-28">
      <div className="absolute inset-0 aurora-accent opacity-50" />

      <div className="relative max-w-5xl mx-auto space-y-20 sm:space-y-28">
        {/* Block 1: All your circles in one app */}
        <m.div
          ref={b1Ref}
          initial={{ opacity: 0, y: 40 }}
          animate={b1InView ? { opacity: 1, y: 0 } : {}}
          transition={springs.gentle}
          className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-16 items-center"
        >
          <div>
            <h3 className="font-heading text-2xl sm:text-3xl font-bold text-white mb-4">
              All your circles in one app
            </h3>
            <p className="text-base text-white/50 leading-relaxed">
              Different crews, different energy. Create a circle for each group and start
              discovering music together.
            </p>
          </div>
          <CircleMockup isInView={b1InView} />
        </m.div>

        {/* Block 2: A shared song inbox (flipped) */}
        <m.div
          ref={b2Ref}
          initial={{ opacity: 0, y: 40 }}
          animate={b2InView ? { opacity: 1, y: 0 } : {}}
          transition={springs.gentle}
          className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-16 items-center"
        >
          <div className="lg:order-2">
            <h3 className="font-heading text-2xl sm:text-3xl font-bold text-white mb-4">
              A shared musical inbox
            </h3>
            <p className="text-base text-white/50 leading-relaxed mb-6">
              Think of a Swaplist as your group&apos;s musical inbox — your friends are the
              algorithm. Add picks, leave reactions, and find music you&apos;d never have discovered
              alone. Tracks you love sync to your Spotify. Skips land in Outcasts, not the trash.
            </p>
            <InboxBullets inView={b2InView} />
          </div>
          <div className="lg:order-1">
            <PlaylistPanelMockup />
          </div>
        </m.div>

        {/* Block 3: Everyone plays a part */}
        <m.div
          ref={b4Ref}
          initial={{ opacity: 0, y: 40 }}
          animate={b4InView ? { opacity: 1, y: 0 } : {}}
          transition={springs.gentle}
          className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-16 items-center"
        >
          <div>
            <h3 className="font-heading text-2xl sm:text-3xl font-bold text-white mb-4">
              Everyone pl
              <PlayIcon
                weight="fill"
                className="inline-block w-[0.6em] h-[0.6em] relative top-[-0.05em]"
              />
              ys a part
            </h3>
            <p className="text-base text-white/50 leading-relaxed">
              Hosts set up the Swaplist and connect it to Spotify. Everyone adds picks and leaves
              reactions. Every voice shapes the vibe.
            </p>
          </div>
          <RoleCardsMockup isInView={b4InView} />
        </m.div>

        {/* Bottom CTA -- video spotlight */}
        <m.div
          ref={ctaRef}
          className="relative"
          initial={{ opacity: 0, y: 20 }}
          animate={ctaInView ? { opacity: 1, y: 0 } : {}}
          transition={{ ...springs.gentle, delay: 0.2 }}
        >
          <div
            className="relative overflow-hidden rounded-2xl animate-[aurora-pulse_6s_ease-in-out_infinite]"
            style={{
              boxShadow:
                '0 40px 120px 20px rgba(56, 189, 248, 0.15), 0 20px 60px 10px rgba(74, 222, 128, 0.10)',
            }}
          >
            <video
              ref={ctaVideoRef}
              className="absolute inset-0 w-full h-full object-cover pointer-events-none"
              src="/videos/cta-spotlight.mp4"
              muted
              playsInline
              preload="auto"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/40 to-black/50" />

            <div className="relative z-10 text-center py-20 sm:py-28 px-6">
              <p
                className="font-display text-2xl sm:text-3xl text-white mb-6"
                style={{ textShadow: '0 2px 16px rgba(0,0,0,0.7), 0 0 40px rgba(0,0,0,0.4)' }}
              >
                Share your picks. React to theirs. Save what slaps.
              </p>
              <button
                onClick={onGetStarted}
                className="btn-pill text-base sm:text-lg px-8 sm:px-10 py-3.5 sm:py-4 relative overflow-hidden bg-accent-green text-black hover:bg-accent-green/90 active:scale-[0.98] hover:scale-[1.02] transition-[transform,background-color] duration-200 font-heading glow-green btn-shimmer"
                style={{ textShadow: 'none' }}
              >
                <SpotifyIcon />
                Get Started
              </button>
            </div>
          </div>

          <div
            className="absolute left-1/2 -translate-x-1/2 -bottom-6 w-[70%] h-8 rounded-[100%] pointer-events-none"
            style={{
              background: 'radial-gradient(ellipse at center, rgba(0,0,0,0.5) 0%, transparent 70%)',
            }}
          />
        </m.div>
      </div>
    </section>
  );
}
