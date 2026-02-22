import { PGlite } from '@electric-sql/pglite';

const db = new PGlite('./data/swapify-pg');

async function main() {
  // Playlists + circle_id
  const playlists = await db.query<{
    id: string;
    name: string;
    circle_id: string;
    owner_id: string;
  }>(`SELECT id, name, circle_id, owner_id FROM playlists ORDER BY created_at`);
  console.log('\n--- Playlists ---');
  playlists.rows.forEach((p) =>
    console.log(`  "${p.name}" id:${p.id} circle_id:${p.circle_id} owner:${p.owner_id}`)
  );

  // Raw track count
  const tc = await db.query<{ n: string }>(
    `SELECT COUNT(*) as n FROM playlist_tracks WHERE removed_at IS NULL`
  );
  console.log('\nActive tracks total:', tc.rows[0]?.n);

  // Tracks with their playlist's circle_id
  const tracks = await db.query<{
    track_name: string;
    added_by_user_id: string;
    playlist_name: string;
    circle_id: string;
  }>(
    `SELECT pt.track_name, pt.added_by_user_id, p.name as playlist_name, p.circle_id
     FROM playlist_tracks pt
     INNER JOIN playlists p ON p.id = pt.playlist_id
     WHERE pt.removed_at IS NULL`
  );
  console.log('\n--- Active tracks with circle ---');
  tracks.rows.forEach((t) =>
    console.log(`  "${t.track_name}" playlist:"${t.playlist_name}" circle_id:${t.circle_id}`)
  );

  // Playlist members
  const members = await db.query<{
    user_id: string;
    playlist_id: string;
    name: string;
    display_name: string;
  }>(
    `SELECT pm.user_id, pm.playlist_id, p.name, u.display_name
     FROM playlist_members pm
     INNER JOIN playlists p ON p.id = pm.playlist_id
     INNER JOIN users u ON u.id = pm.user_id`
  );
  console.log('\n--- Playlist members ---');
  members.rows.forEach((m) => console.log(`  ${m.display_name} → "${m.name}"`));

  await db.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
