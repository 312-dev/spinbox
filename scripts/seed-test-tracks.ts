/**
 * One-off script: seed the "Test" swaplist with real-looking tracks
 * attributed to a second user. Run with: npx tsx scripts/seed-test-tracks.ts
 */
import { PGlite } from '@electric-sql/pglite';
import { nanoid } from 'nanoid';

const db = new PGlite('./data/swapify-pg');

async function main() {
  // 1. Find the Test playlist
  const playlists = await db.query<{ id: string; name: string; circle_id: string }>(
    `SELECT id, name, circle_id FROM playlists ORDER BY created_at`
  );
  console.log(
    'Playlists:',
    playlists.rows.map((r) => `${r.name} (${r.id})`)
  );

  const testPlaylist =
    playlists.rows.find((p) => p.name.toLowerCase().includes('test')) ?? playlists.rows[0];

  if (!testPlaylist) {
    console.error('No playlist found!');
    process.exit(1);
  }
  console.log(`\nUsing playlist: "${testPlaylist.name}" (${testPlaylist.id})`);

  // 2. Find existing users
  const users = await db.query<{ id: string; display_name: string }>(
    `SELECT id, display_name FROM users ORDER BY created_at`
  );
  console.log(
    'Users:',
    users.rows.map((r) => `${r.display_name} (${r.id})`)
  );

  let addedByUserId = users.rows[1]?.id ?? users.rows[0]?.id;
  if (!addedByUserId) {
    console.error('No users found!');
    process.exit(1);
  }

  // If only one user exists, create a fake second user
  if (users.rows.length < 2) {
    const fakeId = nanoid();
    await db.query(
      `INSERT INTO users (id, spotify_id, display_name, email, notify_push, notify_email,
        auto_negative_reactions, has_completed_tour, created_at)
       VALUES ($1, $2, $3, $4, false, false, true, true, NOW())
       ON CONFLICT DO NOTHING`,
      [fakeId, 'test_friend_spotify', 'Alex Rivera', 'alex@example.com']
    );
    // Also make them a member of the same circle
    const circleId = testPlaylist.circle_id;
    await db.query(
      `INSERT INTO circle_members (id, circle_id, user_id, role, access_token, refresh_token, token_expires_at, joined_at)
       VALUES ($1, $2, $3, 'member', 'placeholder', 'placeholder', 0, NOW())
       ON CONFLICT DO NOTHING`,
      [nanoid(), circleId, fakeId]
    );
    // And a member of the playlist
    await db.query(
      `INSERT INTO playlist_members (id, playlist_id, user_id, joined_at)
       VALUES ($1, $2, $3, NOW())
       ON CONFLICT DO NOTHING`,
      [nanoid(), testPlaylist.id, fakeId]
    );
    addedByUserId = fakeId;
    console.log(`\nCreated fake user: Alex Rivera (${fakeId})`);
  } else {
    const addedBy = users.rows.find((u) => u.id !== users.rows[0]?.id) ?? users.rows[0]!;
    addedByUserId = addedBy.id;
    console.log(
      `\nUsing existing user as track adder: ${users.rows.find((u) => u.id === addedByUserId)?.display_name}`
    );
  }

  // 3. Real Spotify tracks to insert (well-known tracks)
  const tracks = [
    {
      uri: 'spotify:track:4iV5W9uYEdYUVa79Axb7Rh',
      id: '4iV5W9uYEdYUVa79Axb7Rh',
      name: 'Mr. Brightside',
      artist: 'The Killers',
      album: 'Hot Fuss',
      imageUrl: 'https://i.scdn.co/image/ab67616d0000b273a7db07a6c0d2aeaa8a6b6d74',
      durationMs: 222973,
    },
    {
      uri: 'spotify:track:1301WleyT98MSxVHPZCA6M',
      id: '1301WleyT98MSxVHPZCA6M',
      name: 'Redbone',
      artist: 'Childish Gambino',
      album: 'Awaken, My Love!',
      imageUrl: 'https://i.scdn.co/image/ab67616d0000b2738dc0d801766a5aa4e4de8c29',
      durationMs: 326933,
    },
    {
      uri: 'spotify:track:7KXjTSCq5nL1LoYtL7XAwS',
      id: '7KXjTSCq5nL1LoYtL7XAwS',
      name: 'HUMBLE.',
      artist: 'Kendrick Lamar',
      album: 'DAMN.',
      imageUrl: 'https://i.scdn.co/image/ab67616d0000b273e367efa38deab9bb9c4c3f1c',
      durationMs: 177000,
    },
    {
      uri: 'spotify:track:3n3Ppam7vgaVa1iaRUIOKE',
      id: '3n3Ppam7vgaVa1iaRUIOKE',
      name: 'Shape of You',
      artist: 'Ed Sheeran',
      album: '÷ (Divide)',
      imageUrl: 'https://i.scdn.co/image/ab67616d0000b27399571024e2f85b8e36d59cac',
      durationMs: 233713,
    },
    {
      uri: 'spotify:track:6habFhsOp2NvshLv26DqMb',
      id: '6habFhsOp2NvshLv26DqMb',
      name: 'Starboy',
      artist: 'The Weeknd',
      album: 'Starboy',
      imageUrl: 'https://i.scdn.co/image/ab67616d0000b273a048415db06a5b6fa7ec4e1a',
      durationMs: 230453,
    },
    {
      uri: 'spotify:track:2RlgNHKcydI9sayD2Df2xp',
      id: '2RlgNHKcydI9sayD2Df2xp',
      name: "Don't Stop Me Now",
      artist: 'Queen',
      album: 'Jazz',
      imageUrl: 'https://i.scdn.co/image/ab67616d0000b2736ea9f3c78e23df4a27e02e3c',
      durationMs: 209906,
    },
    {
      uri: 'spotify:track:0VjIjW4GlUZAMYd2vXMi3b',
      id: '0VjIjW4GlUZAMYd2vXMi3b',
      name: 'Blinding Lights',
      artist: 'The Weeknd',
      album: 'After Hours',
      imageUrl: 'https://i.scdn.co/image/ab67616d0000b2738863bc11d2aa12b54f5aeb36',
      durationMs: 200040,
    },
  ];

  // 4. Insert tracks (skip if already exists)
  let inserted = 0;
  let skipped = 0;
  for (const track of tracks) {
    try {
      await db.query(
        `INSERT INTO playlist_tracks
          (id, playlist_id, spotify_track_uri, spotify_track_id, track_name, artist_name,
           album_name, album_image_url, duration_ms, added_by_user_id, added_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW() - (random() * interval '2 days'))
         ON CONFLICT DO NOTHING`,
        [
          nanoid(),
          testPlaylist.id,
          track.uri,
          track.id,
          track.name,
          track.artist,
          track.album,
          track.imageUrl,
          track.durationMs,
          addedByUserId,
        ]
      );
      console.log(`  ✓ ${track.name} — ${track.artist}`);
      inserted++;
    } catch {
      console.log(`  ↷ Skipped (conflict): ${track.name}`);
      skipped++;
    }
  }

  console.log(`\nDone: ${inserted} inserted, ${skipped} skipped.`);
  await db.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
