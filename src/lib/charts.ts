import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import { logger } from '@/lib/logger';

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

export interface ChartAlbum {
  name: string;
  artist: string;
  artworkUrl: string;
}

interface ChartCache {
  albums: ChartAlbum[];
  fetchedAt: number;
}

/* ------------------------------------------------------------------ */
/*  Constants                                                          */
/* ------------------------------------------------------------------ */

const CACHE_TTL = 86_400_000; // 24 hours
const CACHE_DIR = join(process.cwd(), 'data');
const CACHE_PATH = join(CACHE_DIR, 'charts-cache.json');
const DEEZER_CHART_URL = 'https://api.deezer.com/chart/0/albums?limit=100';

/* ------------------------------------------------------------------ */
/*  Hardcoded fallback — stable Apple Music artwork URLs               */
/* ------------------------------------------------------------------ */

const FALLBACK_ALBUMS: ChartAlbum[] = [
  {
    name: 'Ca$ino',
    artist: 'Baby Keem',
    artworkUrl:
      'https://is1-ssl.mzstatic.com/image/thumb/Music221/v4/86/97/c7/8697c7d8-2565-118e-b461-bfcc22193cfe/196874126554.jpg/300x300bb.jpg',
  },
  {
    name: 'Cloud 9',
    artist: 'Megan Moroney',
    artworkUrl:
      'https://is1-ssl.mzstatic.com/image/thumb/Music221/v4/9f/2a/b9/9f2ab9c5-1f4a-3c09-a976-87b4d33f8ffe/196873772851.jpg/300x300bb.jpg',
  },
  {
    name: 'OCTANE',
    artist: 'Don Toliver',
    artworkUrl:
      'https://is1-ssl.mzstatic.com/image/thumb/Music221/v4/e8/e5/c6/e8e5c690-a958-622e-eb62-0dce6059300e/075679599360.jpg/300x300bb.jpg',
  },
  {
    name: 'The Fall-Off',
    artist: 'J. Cole',
    artworkUrl:
      'https://is1-ssl.mzstatic.com/image/thumb/Music221/v4/de/94/4b/de944b82-ef5a-2f5b-4af7-e30c05ae1eac/26UMGIM15402.rgb.jpg/300x300bb.jpg',
  },
  {
    name: 'DeBi TiRAR MaS FOToS',
    artist: 'Bad Bunny',
    artworkUrl:
      'https://is1-ssl.mzstatic.com/image/thumb/Music221/v4/90/5e/7e/905e7ed5-a8fa-a8f3-cd06-0028fdf3afaa/199066342442.jpg/300x300bb.jpg',
  },
  {
    name: 'Wuthering Heights',
    artist: 'Charli xcx',
    artworkUrl:
      'https://is1-ssl.mzstatic.com/image/thumb/Music211/v4/a8/e6/66/a8e6669b-9028-900c-adb9-05d4ddee4625/075679591906.jpg/300x300bb.jpg',
  },
  {
    name: 'The Life of a Showgirl',
    artist: 'Taylor Swift',
    artworkUrl:
      'https://is1-ssl.mzstatic.com/image/thumb/Music221/v4/58/8f/a9/588fa9a2-7cc5-f02c-9ce6-c986e0dc1c15/25UM1IM19577.rgb.jpg/300x300bb.jpg',
  },
  {
    name: 'Prizefighter',
    artist: 'Mumford & Sons',
    artworkUrl:
      'https://is1-ssl.mzstatic.com/image/thumb/Music211/v4/54/e8/32/54e8324f-9ae0-f39c-687c-2ea6d2c77f44/199806246184.jpg/300x300bb.jpg',
  },
  {
    name: 'The Leaks',
    artist: 'Lil Baby',
    artworkUrl:
      'https://is1-ssl.mzstatic.com/image/thumb/Music221/v4/16/7c/97/167c975e-7d67-fa90-f48b-3c10ac030815/25UM1IM19008.rgb.jpg/300x300bb.jpg',
  },
  {
    name: 'DINASTÍA',
    artist: 'Peso Pluma',
    artworkUrl:
      'https://is1-ssl.mzstatic.com/image/thumb/Music211/v4/e3/47/a9/e347a9c6-1cf0-6154-3976-b9dd615e2a83/199806514993.jpg/300x300bb.jpg',
  },
  {
    name: 'Do You Still Love Me?',
    artist: 'Ella Mai',
    artworkUrl:
      'https://is1-ssl.mzstatic.com/image/thumb/Music211/v4/d7/c8/92/d7c892de-1bbb-e97d-bb5f-a67769b1ecf0/25UM1IM74003.rgb.jpg/300x300bb.jpg',
  },
  {
    name: 'The Art of Loving',
    artist: 'Olivia Dean',
    artworkUrl:
      'https://is1-ssl.mzstatic.com/image/thumb/Music221/v4/08/e2/21/08e22164-7c0b-1522-818f-e0e74f62dc49/25UMGIM69703.rgb.jpg/300x300bb.jpg',
  },
  {
    name: 'Dandelion',
    artist: 'Ella Langley',
    artworkUrl:
      'https://is1-ssl.mzstatic.com/image/thumb/Music211/v4/a1/ba/64/a1ba6484-f462-1b88-ddff-d4c014d5f265/196874018361.jpg/300x300bb.jpg',
  },
  {
    name: 'Slime Cry',
    artist: 'YoungBoy Never Broke Again',
    artworkUrl:
      'https://is1-ssl.mzstatic.com/image/thumb/Music211/v4/c7/3e/bb/c73ebb27-88f6-f5bd-a351-aa3adffc1ef3/25UM1IM66731.rgb.jpg/300x300bb.jpg',
  },
  {
    name: 'luck... or something',
    artist: 'Hilary Duff',
    artworkUrl:
      'https://is1-ssl.mzstatic.com/image/thumb/Music211/v4/35/ba/b4/35bab486-d3f1-b122-2433-73bed423a0db/075679591654.jpg/300x300bb.jpg',
  },
  {
    name: 'Spiral Staircases',
    artist: 'Larry June',
    artworkUrl:
      'https://is1-ssl.mzstatic.com/image/thumb/Music211/v4/2e/cd/9e/2ecd9e15-a563-6804-49d3-2c129cc246e1/199316450293_cover.jpg/300x300bb.jpg',
  },
  {
    name: 'Da Realest',
    artist: 'Babyfxce E',
    artworkUrl:
      'https://is1-ssl.mzstatic.com/image/thumb/Music211/v4/28/9b/02/289b02e2-3de7-c588-4441-3797a91b9962/075679591999.jpg/300x300bb.jpg',
  },
];

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

function readCache(): ChartCache | null {
  try {
    if (!existsSync(CACHE_PATH)) return null;
    const raw = readFileSync(CACHE_PATH, 'utf-8');
    return JSON.parse(raw) as ChartCache;
  } catch {
    return null;
  }
}

function writeCache(cache: ChartCache): void {
  try {
    if (!existsSync(CACHE_DIR)) mkdirSync(CACHE_DIR, { recursive: true });
    writeFileSync(CACHE_PATH, JSON.stringify(cache), 'utf-8');
  } catch (err) {
    logger.warn({ error: err }, 'Failed to write charts cache');
  }
}

/* ------------------------------------------------------------------ */
/*  Main export                                                        */
/* ------------------------------------------------------------------ */

export async function getTopAlbums(): Promise<ChartAlbum[]> {
  const cached = readCache();

  // Return fresh cache
  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL) {
    return shuffle(cached.albums);
  }

  // Fetch fresh data from Deezer charts
  try {
    const res = await fetch(DEEZER_CHART_URL);
    if (!res.ok) throw new Error(`Deezer chart responded ${res.status}`);

    const json = await res.json();
    const results = json?.data;
    if (!Array.isArray(results) || results.length === 0) {
      throw new Error('Empty results from Deezer chart');
    }

    const albums: ChartAlbum[] = results.map(
      (r: { title: string; artist: { name: string }; cover_big: string }) => ({
        name: r.title,
        artist: r.artist.name,
        artworkUrl: r.cover_big,
      })
    );

    writeCache({ albums, fetchedAt: Date.now() });
    return shuffle(albums);
  } catch (err) {
    logger.warn({ error: err }, 'Failed to fetch Deezer chart data');

    // Stale cache fallback
    if (cached) return shuffle(cached.albums);

    // Hardcoded fallback
    return shuffle(FALLBACK_ALBUMS);
  }
}
