import { PGlite } from '@electric-sql/pglite';

const db = new PGlite('./data/swapify-pg');

async function main() {
  const u = await db.query<{ id: string }>(
    `SELECT id FROM users WHERE spotify_id = 'test_friend_spotify'`
  );
  const fakeUserId = u.rows[0]?.id;
  if (!fakeUserId) {
    console.log('No fake user found — nothing to clean up.');
    await db.close();
    return;
  }
  console.log('Fake user id:', fakeUserId);

  const dl = await db.query(
    `DELETE FROM track_listens WHERE spotify_track_id IN (
       SELECT spotify_track_id FROM playlist_tracks WHERE added_by_user_id = $1
     )`,
    [fakeUserId]
  );
  console.log('Deleted listens:', dl.rows.length, 'rows matched');

  const dr = await db.query(
    `DELETE FROM track_reactions WHERE spotify_track_id IN (
       SELECT spotify_track_id FROM playlist_tracks WHERE added_by_user_id = $1
     )`,
    [fakeUserId]
  );
  console.log('Deleted reactions:', dr.rows.length, 'rows matched');

  const dt = await db.query(`DELETE FROM playlist_tracks WHERE added_by_user_id = $1`, [
    fakeUserId,
  ]);
  console.log('Deleted tracks:', dt.rows.length, 'rows matched');

  await db.close();
  console.log('Done.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
