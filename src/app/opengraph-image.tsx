import { ImageResponse } from 'next/og';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

export const alt = 'Spinbox — Swap songs with friends';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function Image() {
  const calSansData = await readFile(
    join(process.cwd(), 'node_modules/cal-sans/fonts/webfonts/CalSans-SemiBold.ttf')
  );
  const iconSvgData = await readFile(join(process.cwd(), 'public/icons/spinbox-logo.svg'), 'utf8');

  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'linear-gradient(160deg, #12171c 0%, #0d0f11 60%, #12171c 100%)',
        position: 'relative',
      }}
    >
      {/* Radial glow behind logo */}
      <div
        style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -55%)',
          width: 500,
          height: 500,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(56,104,144,0.12) 0%, transparent 70%)',
          display: 'flex',
        }}
      />

      {/* Logo */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: 32,
        }}
      >
        <img
          src={`data:image/svg+xml,${encodeURIComponent(iconSvgData)}`}
          width={120}
          height={120}
          alt=""
        />
      </div>

      {/* Title */}
      <div
        style={{
          display: 'flex',
          fontSize: 64,
          fontFamily: 'CalSans',
          color: '#ffffff',
          letterSpacing: '-1px',
          marginBottom: 16,
        }}
      >
        Spinbox
      </div>

      {/* Tagline */}
      <div
        style={{
          display: 'flex',
          fontSize: 26,
          color: '#386890',
          fontFamily: 'CalSans',
          letterSpacing: '0.5px',
        }}
      >
        Swap songs with friends
      </div>

      {/* Subtitle */}
      <div
        style={{
          display: 'flex',
          fontSize: 18,
          color: 'rgba(255,255,255,0.5)',
          marginTop: 16,
          maxWidth: 600,
          textAlign: 'center',
          lineHeight: 1.5,
        }}
      >
        A shared playlist that clears as you listen
      </div>

      {/* Bottom border accent */}
      <div
        style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          height: 4,
          background: 'linear-gradient(90deg, #386890, #90C888, #386890)',
          display: 'flex',
        }}
      />
    </div>,
    {
      ...size,
      fonts: [
        {
          name: 'CalSans',
          data: calSansData,
          style: 'normal',
          weight: 600,
        },
      ],
    }
  );
}
