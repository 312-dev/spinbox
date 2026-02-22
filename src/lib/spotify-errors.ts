import { NextResponse } from 'next/server';
import { SpotifyRateLimitError, AppInvalidError, TokenInvalidError } from '@/lib/spotify-core';

/**
 * Map a known Spotify error to an appropriate JSON response.
 * Returns a NextResponse for handled errors, or null if the error is unrecognized.
 */
export function handleSpotifyError(err: unknown): NextResponse | null {
  if (err instanceof SpotifyRateLimitError) {
    return NextResponse.json(
      {
        error: 'Spotify is a bit busy right now. Please try again in a minute.',
        rateLimited: true,
      },
      { status: 429 }
    );
  }
  if (err instanceof AppInvalidError) {
    return NextResponse.json(
      { error: "This circle's Spotify app is no longer responding.", appInvalid: true },
      { status: 503 }
    );
  }
  if (err instanceof TokenInvalidError) {
    return NextResponse.json(
      { error: 'Your Spotify session has expired. Please reconnect.', needsReauth: true },
      { status: 401 }
    );
  }
  return null;
}
