'use client';

/**
 * Four decorative cards in a horizontal flex row with vivid palette colors
 * and floating emoji stickers. Cards bob via CSS keyframes f0-f3 in globals.css.
 */

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

interface TextProps {
  children: React.ReactNode;
  dark?: boolean;
}

function EyeLabel({ children, dark }: TextProps) {
  return (
    <span
      className="font-mono text-[11px] uppercase"
      style={{
        letterSpacing: '.10em',
        color: dark ? 'rgba(0,0,0,0.38)' : 'rgba(255,255,255,0.4)',
      }}
    >
      {children}
    </span>
  );
}

function Title({ children, dark }: TextProps) {
  return (
    <span
      className="font-display text-[15px] font-[800]"
      style={{
        letterSpacing: '-.02em',
        lineHeight: 1.2,
        color: dark ? '#111518' : '#ffffff',
      }}
    >
      {children}
    </span>
  );
}

function Sub({ children, dark }: TextProps) {
  return (
    <span
      className="text-[13px]"
      style={{
        letterSpacing: '.02em',
        color: dark ? 'rgba(0,0,0,0.48)' : 'rgba(255,255,255,0.45)',
      }}
    >
      {children}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/*  Card base style (flex row, no absolute positioning)                */
/* ------------------------------------------------------------------ */

const cardBase: React.CSSProperties = {
  borderRadius: 20,
  display: 'flex',
  flexDirection: 'column',
  justifyContent: 'space-between',
  padding: '18px 16px',
  flexShrink: 0,
};

/* ------------------------------------------------------------------ */
/*  Floating stickers                                                  */
/* ------------------------------------------------------------------ */

interface Sticker {
  emoji: string;
  size: number;
  anim: string;
  dur: string;
  delay: string;
  top?: number;
  bottom?: number;
  left?: number;
  right?: number;
}

const stickers: Sticker[] = [
  { emoji: '🔥', top: -10, left: 20, size: 28, anim: 'float-sticker-0', dur: '5.2s', delay: '0s' },
  {
    emoji: '👍',
    top: 50,
    right: -8,
    size: 24,
    anim: 'float-sticker-1',
    dur: '4.5s',
    delay: '0.8s',
  },
  {
    emoji: '🎵',
    bottom: 30,
    left: -5,
    size: 26,
    anim: 'float-sticker-2',
    dur: '6.1s',
    delay: '0.3s',
  },
  {
    emoji: '✨',
    top: -5,
    right: 40,
    size: 22,
    anim: 'float-sticker-3',
    dur: '4.8s',
    delay: '1.2s',
  },
  {
    emoji: '💿',
    bottom: -8,
    right: 20,
    size: 30,
    anim: 'float-sticker-4',
    dur: '5.7s',
    delay: '0.5s',
  },
];

/* ------------------------------------------------------------------ */
/*  Card 1 — Vote / Spinbox (primary blue, white text)                */
/* ------------------------------------------------------------------ */
function VoteCard() {
  return (
    <div
      style={{
        ...cardBase,
        background: 'var(--c-primary)',
        width: 150,
        height: 210,
        rotate: '-2.5deg',
        animation: 'f0 4.3s ease-in-out infinite',
      }}
    >
      <div className="flex flex-col gap-1.5">
        <EyeLabel>spinbox</EyeLabel>
        <Title>Midnight City</Title>
        <Sub>M83 &middot; Hurry Up, We&apos;re Dreaming</Sub>
      </div>

      {/* Vote buttons — filled background style */}
      <div className="flex items-center gap-2">
        <span
          className="flex h-7 w-7 items-center justify-center rounded-full text-[15px]"
          style={{ background: 'rgba(255,255,255,0.12)' }}
          aria-hidden="true"
        >
          👎
        </span>
        <span
          className="flex h-7 w-7 items-center justify-center rounded-full text-[15px]"
          style={{ background: 'rgba(255,255,255,0.12)' }}
          aria-hidden="true"
        >
          👍
        </span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Card 2 — Stats (tertiary amber, white text, tallest)              */
/* ------------------------------------------------------------------ */
function StatsCard() {
  return (
    <div
      style={{
        ...cardBase,
        background: 'var(--c-tertiary)',
        width: 178,
        height: 260,
        rotate: '1.5deg',
        animation: 'f1 3.8s ease-in-out infinite .6s',
        zIndex: 2,
      }}
    >
      <div className="flex flex-col gap-1.5">
        <EyeLabel>stats</EyeLabel>
        <Title>Weekend Vibes</Title>
      </div>

      <div className="flex flex-col gap-2">
        {/* Big stat number */}
        <span className="font-display" style={{ fontSize: 26, fontWeight: 800, color: '#ffffff' }}>
          4/5
        </span>

        {/* Progress bar */}
        <div
          className="w-full overflow-hidden rounded-full"
          style={{ height: 3, background: 'rgba(255,255,255,0.18)' }}
        >
          <div className="h-full rounded-full" style={{ width: '80%', background: '#ffffff' }} />
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Card 3 — Approved (secondary celadon, dark text)                  */
/* ------------------------------------------------------------------ */
function ApprovedCard() {
  return (
    <div
      style={{
        ...cardBase,
        background: 'var(--c-secondary)',
        width: 168,
        height: 245,
        rotate: '-1deg',
        animation: 'f2 4.7s ease-in-out infinite 1.2s',
        zIndex: 1,
      }}
    >
      <div className="flex flex-col gap-1.5">
        <EyeLabel dark>approved</EyeLabel>
        <Title dark>Electric Feel</Title>
        <Sub dark>MGMT</Sub>
      </div>

      {/* Unanimous pill */}
      <span
        className="font-mono self-start rounded-full px-2.5 py-0.5 text-xs"
        style={{
          background: 'rgba(0,0,0,0.12)',
          color: '#111518',
          fontWeight: 600,
        }}
      >
        unanimous
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Card 4 — Activity (quaternary violet, white text)                 */
/* ------------------------------------------------------------------ */
function ActivityCard() {
  return (
    <div
      style={{
        ...cardBase,
        background: 'var(--c-quaternary)',
        width: 150,
        height: 210,
        rotate: '2deg',
        animation: 'f3 3.5s ease-in-out infinite .3s',
      }}
    >
      <div className="flex flex-col gap-1.5">
        <EyeLabel>activity</EyeLabel>
        <Title>new track added</Title>
        <div className="flex items-center gap-1.5">
          {/* Green dot */}
          <span
            className="inline-block h-[6px] w-[6px] rounded-full"
            style={{ background: 'var(--c-secondary)' }}
            aria-hidden="true"
          />
          <Sub>Grayson &middot; 2m ago</Sub>
        </div>
      </div>

      <div />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Deck container                                                     */
/* ------------------------------------------------------------------ */
export default function FloatingCardDeck() {
  return (
    <div
      className="relative"
      style={{ display: 'flex', gap: 12, alignItems: 'center', flexShrink: 0, padding: '10px 0' }}
      aria-hidden="true"
    >
      <VoteCard />
      <StatsCard />
      <ApprovedCard />
      <ActivityCard />

      {/* Floating emoji stickers */}
      {stickers.map((s, i) => (
        <span
          key={i}
          aria-hidden="true"
          style={{
            position: 'absolute',
            pointerEvents: 'none',
            userSelect: 'none',
            zIndex: 10,
            fontSize: s.size,
            lineHeight: 1,
            animation: `${s.anim} ${s.dur} ease-in-out ${s.delay} infinite`,
            top: s.top,
            bottom: s.bottom,
            left: s.left,
            right: s.right,
          }}
        >
          {s.emoji}
        </span>
      ))}
    </div>
  );
}
