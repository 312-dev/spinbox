import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getIronSession } from 'iron-session';
import { SessionData, sessionOptions } from '@/lib/session';
import { getSpotifyProfile } from '@/lib/spotify';
import { encrypt } from '@/lib/crypto';
import { db } from '@/db';
import {
  users,
  circles,
  circleMembers,
  circleInvites,
  playlists,
  playlistMembers,
} from '@/db/schema';
import { and, eq, sql } from 'drizzle-orm';
import { generateId, generateInviteCode } from '@/lib/utils';
import type { SpotifyTokenResponse } from '@/types/spotify';
import { logger } from '@/lib/logger';
import { spotifyConfig } from '@/lib/spotify-config';

// ─── Types ──────────────────────────────────────────────────────────────────

/** Encrypted token data ready for DB storage. */
interface EncryptedTokens {
  accessToken: string;
  refreshToken: string | null;
  tokenExpiresAt: number;
}

/** Successful circle resolution — used to set session fields. */
interface CircleResult {
  circleId: string;
  circleName: string;
}

/** Redirect signal from a handler — means we should abort and redirect. */
interface RedirectResult {
  redirectTo: string;
}

function isRedirect(result: CircleResult | RedirectResult): result is RedirectResult {
  return 'redirectTo' in result;
}

// ─── Helpers ────────────────────────────────────────────────────────────────

/** Encrypt tokens from the Spotify token response. */
function encryptTokens(tokenData: SpotifyTokenResponse): EncryptedTokens {
  return {
    accessToken: encrypt(tokenData.access_token),
    refreshToken: tokenData.refresh_token ? encrypt(tokenData.refresh_token) : null,
    tokenExpiresAt: Math.floor(Date.now() / 1000) + tokenData.expires_in,
  };
}

/** Upsert user profile (no tokens — those live in circle_members). Returns userId and whether user is new. */
async function upsertUserProfile(
  spotifyId: string,
  displayName: string,
  avatarUrl: string | null
): Promise<{ userId: string; isNewUser: boolean }> {
  const existingUser = await db.query.users.findFirst({
    where: eq(users.spotifyId, spotifyId),
  });

  if (existingUser) {
    await db.update(users).set({ displayName, avatarUrl }).where(eq(users.id, existingUser.id));
    return { userId: existingUser.id, isNewUser: false };
  }

  const userId = generateId();
  await db.insert(users).values({
    id: userId,
    spotifyId,
    displayName,
    avatarUrl,
  });
  return { userId, isNewUser: true };
}

/** Count circle members for a given circle. */
async function getCircleMemberCount(circleId: string): Promise<number> {
  const result = await db
    .select({ count: sql<number>`count(*)` })
    .from(circleMembers)
    .where(eq(circleMembers.circleId, circleId));
  return result[0]?.count ?? 0;
}

// ─── Scenario Handlers ─────────────────────────────────────────────────────

/** Scenario 1: Create a new circle (first login or "Create Circle" flow). */
async function handleCreateCircle(
  userId: string,
  isNewUser: boolean,
  displayName: string,
  spotifyClientId: string,
  tokens: EncryptedTokens,
  rawRefreshToken: string | undefined
): Promise<CircleResult | RedirectResult> {
  // Prevent duplicate circles for the same Spotify client ID
  const existingCircle = await db.query.circles.findFirst({
    where: eq(circles.spotifyClientId, spotifyClientId),
  });
  if (existingCircle) {
    logger.warn(
      { spotifyClientId, circleId: existingCircle.id },
      '[Spinbox] Client ID already registered to circle'
    );
    return { redirectTo: '/welcome?error=client_id_taken' };
  }

  // Dev mode: cap check across all circles using this Spotify client ID
  if (spotifyConfig.devMode && isNewUser) {
    const result = await db
      .select({ count: sql<number>`count(*)` })
      .from(circleMembers)
      .innerJoin(circles, eq(circleMembers.circleId, circles.id))
      .where(eq(circles.spotifyClientId, spotifyClientId));
    const memberCount = result[0]?.count ?? 0;
    if (memberCount >= spotifyConfig.maxUsers) {
      logger.warn(
        { spotifyClientId, memberCount, maxUsers: spotifyConfig.maxUsers },
        '[Spinbox] Dev mode user limit reached for client'
      );
      return { redirectTo: '/welcome?error=dev_mode_user_limit' };
    }
  }

  const circleId = generateId();
  const circleName = `${displayName}'s Circle`;

  await db.insert(circles).values({
    id: circleId,
    name: circleName,
    spotifyClientId,
    hostUserId: userId,
    inviteCode: generateInviteCode(),
    maxMembers: spotifyConfig.devMode ? 5 : 6,
  });

  await db.insert(circleMembers).values({
    id: generateId(),
    circleId,
    userId,
    role: 'host',
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken ?? encrypt(rawRefreshToken!),
    tokenExpiresAt: tokens.tokenExpiresAt,
  });

  return { circleId, circleName };
}

/** Auto-enroll a new circle member in all existing circle playlists.
 *  Inserts playlist_members rows and fires follow calls on Spotify (best-effort).
 */
async function enrollNewMemberInCirclePlaylists(userId: string, circleId: string): Promise<void> {
  const { followPlaylist } = await import('@/lib/spotify');
  const circlePlaylists = await db.query.playlists.findMany({
    where: eq(playlists.circleId, circleId),
    columns: { id: true, spotifyPlaylistId: true },
  });

  for (const pl of circlePlaylists) {
    // Insert playlist_members row (ignore conflict — may already exist from a previous join)
    await db
      .insert(playlistMembers)
      .values({ id: generateId(), playlistId: pl.id, userId })
      .onConflictDoNothing();

    // Follow on Spotify (fire-and-forget per playlist)
    followPlaylist(userId, circleId, pl.spotifyPlaylistId).catch(() => {});
  }
}

/** Scenario 2: Join an existing circle. */
async function handleJoinCircle(
  userId: string,
  pendingCircleId: string,
  tokens: EncryptedTokens,
  rawRefreshToken: string | undefined
): Promise<CircleResult | RedirectResult> {
  const circle = await db.query.circles.findFirst({
    where: eq(circles.id, pendingCircleId),
  });

  if (!circle) {
    logger.error({ circleId: pendingCircleId }, '[Spinbox] Join failed: circle not found');
    return { redirectTo: '/welcome?error=circle_not_found' };
  }

  if (circle.hostUserId === userId) {
    return { redirectTo: '/dashboard?error=own_circle' };
  }

  const currentMembers = await getCircleMemberCount(pendingCircleId);

  if (currentMembers >= circle.maxMembers) {
    logger.warn(
      { circleId: pendingCircleId, currentMembers, maxMembers: circle.maxMembers },
      '[Spinbox] Circle is full'
    );
    return { redirectTo: '/welcome?error=circle_full' };
  }

  if (spotifyConfig.devMode && currentMembers >= spotifyConfig.maxUsers) {
    logger.warn(
      { circleId: pendingCircleId, currentMembers, maxUsers: spotifyConfig.maxUsers },
      '[Spinbox] Dev mode user limit reached for circle'
    );
    return { redirectTo: '/welcome?error=dev_mode_user_limit' };
  }

  // Check for existing membership (rejoin scenario)
  const existingMembership = await db.query.circleMembers.findFirst({
    where: and(eq(circleMembers.circleId, pendingCircleId), eq(circleMembers.userId, userId)),
  });

  if (existingMembership) {
    await db
      .update(circleMembers)
      .set({
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken ?? existingMembership.refreshToken,
        tokenExpiresAt: tokens.tokenExpiresAt,
        tokenStatus: 'healthy',
      })
      .where(eq(circleMembers.id, existingMembership.id));
  } else {
    await db.insert(circleMembers).values({
      id: generateId(),
      circleId: pendingCircleId,
      userId,
      role: 'member',
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken ?? encrypt(rawRefreshToken!),
      tokenExpiresAt: tokens.tokenExpiresAt,
    });

    // Auto-enroll the new member in all existing circle playlists (fire-and-forget)
    enrollNewMemberInCirclePlaylists(userId, pendingCircleId).catch(() => {});

    // Notify existing circle members (fire-and-forget)
    const newMember = await db.query.users.findFirst({
      where: eq(users.id, userId),
    });
    if (newMember) {
      import('@/lib/notifications').then(({ notifyCircleMembers }) => {
        notifyCircleMembers(
          pendingCircleId,
          userId,
          {
            title: 'New Circle member',
            body: `${newMember.displayName} joined your Circle`,
            url: `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/spinbox`,
          },
          'circleJoined'
        );
      });
    }
  }

  return { circleId: circle.id, circleName: circle.name };
}

/** Scenario 3: Re-authenticate tokens for an existing circle membership. */
async function handleReauth(
  userId: string,
  pendingCircleId: string,
  tokens: EncryptedTokens
): Promise<CircleResult | RedirectResult> {
  const membership = await db.query.circleMembers.findFirst({
    where: and(eq(circleMembers.circleId, pendingCircleId), eq(circleMembers.userId, userId)),
  });

  if (!membership) {
    logger.error(
      { userId, circleId: pendingCircleId },
      '[Spinbox] Reauth failed: no membership for user in circle'
    );
    return { redirectTo: '/welcome?error=no_membership' };
  }

  await db
    .update(circleMembers)
    .set({
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken ?? membership.refreshToken,
      tokenExpiresAt: tokens.tokenExpiresAt,
    })
    .where(eq(circleMembers.id, membership.id));

  const circle = await db.query.circles.findFirst({
    where: eq(circles.id, pendingCircleId),
  });

  // Update health status
  const { markMemberHealthy, completeCircleMigration } = await import('@/lib/circle-health');
  await markMemberHealthy(userId, pendingCircleId);

  // If circle is migrating and this is the host re-authenticating, complete migration
  if (circle?.appStatus === 'migrating' && circle.hostUserId === userId) {
    await completeCircleMigration(pendingCircleId);
  }

  return { circleId: pendingCircleId, circleName: circle?.name ?? 'Circle' };
}

// ─── Dispatcher ─────────────────────────────────────────────────────────────

/** Options for resolving which circle action to perform in the callback. */
interface ResolveCircleOptions {
  userId: string;
  isNewUser: boolean;
  displayName: string;
  spotifyClientId: string;
  pendingAction: string | undefined;
  pendingCircleId: string | undefined;
  tokens: EncryptedTokens;
  rawRefreshToken: string | undefined;
}

/** Route the callback to the correct handler based on pendingCircleAction. */
async function resolveCircle(opts: ResolveCircleOptions): Promise<CircleResult | RedirectResult> {
  const { pendingAction, pendingCircleId } = opts;

  if (!pendingAction || pendingAction === 'create') {
    return handleCreateCircle(
      opts.userId,
      opts.isNewUser,
      opts.displayName,
      opts.spotifyClientId,
      opts.tokens,
      opts.rawRefreshToken
    );
  }

  if (pendingAction === 'join' && pendingCircleId) {
    return handleJoinCircle(opts.userId, pendingCircleId, opts.tokens, opts.rawRefreshToken);
  }

  if (pendingAction === 'reauth' && pendingCircleId) {
    return handleReauth(opts.userId, pendingCircleId, opts.tokens);
  }

  logger.error({ pendingAction, pendingCircleId }, '[Spinbox] Unknown callback state');
  return { redirectTo: '/welcome?error=invalid_callback_state' };
}

// ─── Access Denied Handler ──────────────────────────────────────────────────

/** Look up the circle by pending circle ID or client ID. */
async function lookupCircleForAccessDenied(
  pendingCircleId: string | undefined,
  spotifyClientId: string | undefined
) {
  if (pendingCircleId) {
    return db.query.circles.findFirst({
      where: eq(circles.id, pendingCircleId),
      with: { host: true },
    });
  }
  if (spotifyClientId) {
    return db.query.circles.findFirst({
      where: eq(circles.spotifyClientId, spotifyClientId),
      with: { host: true },
    });
  }
  return null;
}

/** Clear all transient OAuth session fields. */
function clearTransientSessionFields(session: SessionData) {
  session.codeVerifier = undefined;
  session.spotifyClientId = undefined;
  session.pendingCircleId = undefined;
  session.pendingCircleAction = undefined;
  session.pendingInviteToken = undefined;
  session.returnTo = undefined;
}

/** Handle Spotify access_denied error — user not on app's authorized user list. */
async function handleAccessDenied(baseUrl: string): Promise<NextResponse> {
  const cookieStore = await cookies();
  const session = await getIronSession<SessionData>(cookieStore, sessionOptions);
  const { spotifyClientId, pendingCircleId } = session;

  let hostName = '';
  let clientId = spotifyClientId || '';

  const circle = await lookupCircleForAccessDenied(pendingCircleId, spotifyClientId);
  if (circle) {
    hostName = circle.host.displayName.split(' ')[0] ?? circle.host.displayName;
    clientId = circle.spotifyClientId;
  }

  clearTransientSessionFields(session);
  await session.save();

  const params = new URLSearchParams({ error: 'not_authorized' });
  if (hostName) params.set('hostName', hostName);
  if (clientId) params.set('clientId', clientId);

  return NextResponse.redirect(new URL(`/welcome?${params}`, baseUrl));
}

// ─── Invite Token Processing ────────────────────────────────────────────────

/** Auto-verify email from a pending invite token (fire-and-forget semantics). */
async function processInviteToken(inviteToken: string, userId: string): Promise<void> {
  try {
    const invite = await db.query.circleInvites.findFirst({
      where: eq(circleInvites.inviteToken, inviteToken),
    });

    const isValidInvite = invite && !invite.usedAt && invite.expiresAt >= Date.now();
    if (!isValidInvite) return;

    // Only auto-set email if user doesn't already have one
    const currentUser = await db.query.users.findFirst({
      where: eq(users.id, userId),
    });
    if (currentUser && !currentUser.email) {
      await db
        .update(users)
        .set({
          email: invite.recipientEmail,
          pendingEmail: null,
          emailVerifyToken: null,
          emailVerifyExpiresAt: null,
        })
        .where(eq(users.id, userId));
    }

    // Mark invite as used
    await db
      .update(circleInvites)
      .set({ usedAt: new Date(), usedByUserId: userId })
      .where(eq(circleInvites.id, invite.id));
  } catch (err) {
    logger.error({ error: err }, '[Spinbox] Failed to process invite token auto-verify');
  }
}

// ─── Route Handler ──────────────────────────────────────────────────────────

export async function GET(request: NextRequest) {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || request.url;
  const code = request.nextUrl.searchParams.get('code');
  const error = request.nextUrl.searchParams.get('error');

  if (error === 'access_denied') {
    return handleAccessDenied(baseUrl);
  }

  if (error || !code) {
    return NextResponse.redirect(new URL(`/welcome?error=${error || 'no_code'}`, baseUrl));
  }

  const cookieStore = await cookies();
  const session = await getIronSession<SessionData>(cookieStore, sessionOptions);

  if (!session.codeVerifier) {
    return NextResponse.redirect(new URL('/welcome?error=no_verifier', baseUrl));
  }

  if (!session.spotifyClientId) {
    return NextResponse.redirect(new URL('/welcome?error=no_client_id', baseUrl));
  }

  // Exchange authorization code for tokens
  const tokenData = await exchangeCodeForTokens(
    code,
    session.spotifyClientId,
    session.codeVerifier
  );

  if (!tokenData) {
    return NextResponse.redirect(new URL('/welcome?error=token_exchange', baseUrl));
  }

  // Get user profile from Spotify
  const profile = await getSpotifyProfile(tokenData.access_token);
  // Pick the largest available profile image (Spotify doesn't guarantee sort order)
  const avatarUrl =
    profile.images?.sort(
      (a: { width?: number }, b: { width?: number }) => (b.width ?? 0) - (a.width ?? 0)
    )[0]?.url ?? null;

  // Upsert user profile (no tokens — those live in circle_members)
  const { userId, isNewUser } = await upsertUserProfile(
    profile.id,
    profile.display_name,
    avatarUrl
  );

  // Encrypt tokens for DB storage
  const tokens = encryptTokens(tokenData);

  // Capture transient fields before clearing
  const { pendingCircleAction, pendingCircleId, returnTo, spotifyClientId, pendingInviteToken } =
    session;

  // Resolve the circle based on the pending action
  const result = await resolveCircle({
    userId,
    isNewUser,
    displayName: profile.display_name,
    spotifyClientId,
    pendingAction: pendingCircleAction,
    pendingCircleId,
    tokens,
    rawRefreshToken: tokenData.refresh_token,
  });

  if (isRedirect(result)) {
    return NextResponse.redirect(new URL(result.redirectTo, baseUrl));
  }

  // Auto-verify email from invite token
  if (pendingInviteToken) {
    await processInviteToken(pendingInviteToken, userId);
  }

  // Set session with circle context
  session.userId = userId;
  session.spotifyId = profile.id;
  session.displayName = profile.display_name;
  session.avatarUrl = avatarUrl ?? undefined;
  session.activeCircleId = result.circleId;
  session.activeCircleName = result.circleName;

  // Clear transient OAuth fields
  clearTransientSessionFields(session);
  await session.save();

  return NextResponse.redirect(new URL(returnTo || '/dashboard', baseUrl));
}

// ─── Token Exchange ─────────────────────────────────────────────────────────

/** Exchange an authorization code for Spotify tokens. Returns null on failure. */
async function exchangeCodeForTokens(
  code: string,
  clientId: string,
  codeVerifier: string
): Promise<SpotifyTokenResponse | null> {
  const redirectUri = `${process.env.NEXT_PUBLIC_APP_URL}/api/auth/callback`;

  const tokenRes = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri,
      client_id: clientId,
      code_verifier: codeVerifier,
    }),
  });

  if (!tokenRes.ok) {
    const err = await tokenRes.text();
    logger.error(`Token exchange failed: ${err}`);
    return null;
  }

  return tokenRes.json();
}
