'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { MagnifyingGlassIcon, CaretRightIcon, CaretLeftIcon } from '@phosphor-icons/react';
import GlassDrawer from '@/components/ui/glass-drawer';
import Spinner from './Spinner';
import type { SpotifyPlaylistBrowseItem } from './spinboxes-types';

interface ImportDrawerProps {
  open: boolean;
  onClose: () => void;
  spotifyId: string;
  onNeedsReauth: () => void;
}

export default function ImportDrawer({
  open,
  onClose,
  spotifyId,
  onNeedsReauth,
}: ImportDrawerProps) {
  const router = useRouter();
  const [importStep, setImportStep] = useState<'browse' | 'confirm' | 'loading'>('browse');
  const [spotifyPlaylists, setSpotifyPlaylists] = useState<SpotifyPlaylistBrowseItem[]>([]);
  const [isLoadingPlaylists, setIsLoadingPlaylists] = useState(false);
  const [playlistFilter, setPlaylistFilter] = useState('');
  const [selectedPlaylist, setSelectedPlaylist] = useState<SpotifyPlaylistBrowseItem | null>(null);
  const [isImporting, setIsImporting] = useState(false);

  function resetImportState() {
    setImportStep('browse');
    setPlaylistFilter('');
    setSelectedPlaylist(null);
    setIsImporting(false);
  }

  // Load Spotify playlists when import opens
  useEffect(() => {
    if (open && spotifyPlaylists.length === 0 && !isLoadingPlaylists) {
      setIsLoadingPlaylists(true);
      fetch('/api/spotify/playlists')
        .then(async (res) => {
          const data = await res.json();
          if (data.needsReauth) {
            onNeedsReauth();
            onClose();
            return;
          }
          if (data.rateLimited) {
            toast.error(data.error || 'Spotify is busy. Try again soon.');
            onClose();
            return;
          }
          if (!res.ok) {
            toast.error(data.error || 'Failed to load playlists');
            return;
          }
          setSpotifyPlaylists(data.playlists ?? []);
        })
        .catch(() => toast.error('Could not reach the server.'))
        .finally(() => setIsLoadingPlaylists(false));
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  async function handleImport(mode: 'update' | 'duplicate') {
    if (!selectedPlaylist) return;
    setIsImporting(true);
    setImportStep('loading');
    try {
      const res = await fetch('/api/playlists', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          importSpotifyPlaylistId: selectedPlaylist.id,
          importMode: mode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.needsReauth) {
          onNeedsReauth();
          onClose();
          return;
        }
        throw new Error(data.error || 'Failed to import playlist');
      }
      router.push(`/playlist/${data.id}?share=1`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Something went wrong');
      setImportStep('confirm');
      setIsImporting(false);
    }
  }

  async function handleSelectPlaylist(playlist: SpotifyPlaylistBrowseItem) {
    if (playlist.alreadyImported) return;
    setSelectedPlaylist(playlist);
    setImportStep('confirm');
    try {
      const res = await fetch(`/api/spotify/playlists/${playlist.id}`);
      if (res.ok) {
        const details = await res.json();
        setSelectedPlaylist((prev) =>
          prev?.id === playlist.id
            ? {
                ...prev,
                trackCount: details.trackCount,
                collaborative: details.collaborative,
              }
            : prev
        );
      }
    } catch {
      /* Keep browse-list values */
    }
  }

  const filteredSpotify = spotifyPlaylists.filter((p) =>
    p.name.toLowerCase().includes(playlistFilter.toLowerCase())
  );

  function handleClose() {
    onClose();
    resetImportState();
  }

  return (
    <GlassDrawer isOpen={open} onClose={handleClose} title="import from Spotify" snapPoint="full">
      {importStep === 'browse' && (
        <BrowseStep
          playlistFilter={playlistFilter}
          onFilterChange={setPlaylistFilter}
          isLoading={isLoadingPlaylists}
          playlists={filteredSpotify}
          onSelect={handleSelectPlaylist}
        />
      )}

      {importStep === 'confirm' && selectedPlaylist && (
        <ConfirmStep
          playlist={selectedPlaylist}
          spotifyId={spotifyId}
          isImporting={isImporting}
          onBack={() => setImportStep('browse')}
          onImport={handleImport}
        />
      )}

      {importStep === 'loading' && (
        <LoadingStep isImporting={isImporting} isOwner={selectedPlaylist?.ownerId === spotifyId} />
      )}
    </GlassDrawer>
  );
}

/* ---- Browse step ---- */

function BrowseStep({
  playlistFilter,
  onFilterChange,
  isLoading,
  playlists,
  onSelect,
}: {
  playlistFilter: string;
  onFilterChange: (value: string) => void;
  isLoading: boolean;
  playlists: SpotifyPlaylistBrowseItem[];
  onSelect: (playlist: SpotifyPlaylistBrowseItem) => void;
}) {
  return (
    <div className="flex flex-col">
      <div className="sticky top-0 z-10 pb-3">
        <div className="relative">
          <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-tertiary pointer-events-none" />
          <input
            type="search"
            value={playlistFilter}
            onChange={(e) => onFilterChange(e.target.value)}
            placeholder="Filter playlists..."
            className="w-full input-glass backdrop-blur-xl"
            style={{ paddingLeft: '2.5rem' }}
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
          />
        </div>
      </div>

      {isLoading ? (
        <BrowseLoadingSkeleton />
      ) : playlists.length === 0 ? (
        <div className="py-12 text-center">
          <p className="text-text-tertiary">
            {playlistFilter ? 'no playlists match your search' : 'no playlists found'}
          </p>
        </div>
      ) : (
        <div className="space-y-1">
          {playlists.map((playlist) => (
            <BrowsePlaylistRow key={playlist.id} playlist={playlist} onSelect={onSelect} />
          ))}
        </div>
      )}
    </div>
  );
}

function BrowseLoadingSkeleton() {
  return (
    <div className="space-y-2">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 p-3 animate-pulse">
          <div className="w-12 h-12 rounded-lg bg-overlay-subtle" />
          <div className="flex-1 space-y-2">
            <div className="h-4 bg-overlay-subtle rounded w-3/4" />
            <div className="h-3 bg-overlay-subtle rounded w-1/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

function BrowsePlaylistRow({
  playlist,
  onSelect,
}: {
  playlist: SpotifyPlaylistBrowseItem;
  onSelect: (playlist: SpotifyPlaylistBrowseItem) => void;
}) {
  return (
    <button
      onClick={() => onSelect(playlist)}
      disabled={playlist.alreadyImported}
      className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-overlay-subtle transition-colors text-left disabled:opacity-40 disabled:cursor-not-allowed"
    >
      <div className="w-12 h-12 rounded-lg bg-overlay-subtle overflow-hidden shrink-0 relative">
        {playlist.imageUrl ? (
          <Image src={playlist.imageUrl} alt="" fill className="object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <svg className="w-5 h-5 text-text-tertiary" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6ZM10 19a2 2 0 1 1 0-4 2 2 0 0 1 0 4Z" />
            </svg>
          </div>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-base font-medium text-text-primary truncate">{playlist.name}</p>
        <p className="text-xs text-text-tertiary">
          {playlist.trackCount} {playlist.trackCount === 1 ? 'track' : 'tracks'}
          {playlist.alreadyImported && (
            <span className="ml-2 text-brand/70 text-xs font-medium">already a playlist</span>
          )}
        </p>
      </div>
      {!playlist.alreadyImported && (
        <CaretRightIcon className="w-4 h-4 text-text-tertiary shrink-0" />
      )}
    </button>
  );
}

/* ---- Confirm step ---- */

function ConfirmStep({
  playlist,
  spotifyId,
  isImporting,
  onBack,
  onImport,
}: {
  playlist: SpotifyPlaylistBrowseItem;
  spotifyId: string;
  isImporting: boolean;
  onBack: () => void;
  onImport: (mode: 'update' | 'duplicate') => void;
}) {
  const isOwner = playlist.ownerId === spotifyId;

  return (
    <div className="space-y-6">
      <button
        onClick={onBack}
        className="flex items-center gap-1.5 text-sm text-text-secondary hover:text-text-primary transition-colors"
      >
        <CaretLeftIcon className="w-4 h-4" />
        back
      </button>
      <div className="flex items-center gap-4">
        <div className="w-16 h-16 rounded-xl bg-overlay-subtle overflow-hidden shrink-0 relative">
          {playlist.imageUrl ? (
            <Image src={playlist.imageUrl} alt="" fill className="object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <svg className="w-6 h-6 text-text-tertiary" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6ZM10 19a2 2 0 1 1 0-4 2 2 0 0 1 0 4Z" />
              </svg>
            </div>
          )}
        </div>
        <div>
          <p className="text-lg font-semibold text-text-primary">{playlist.name}</p>
          <p className="text-sm text-text-secondary">
            {playlist.trackCount} {playlist.trackCount === 1 ? 'track' : 'tracks'}
          </p>
        </div>
      </div>
      {isOwner && !playlist.collaborative && (
        <p className="text-xs text-yellow-200/80 leading-relaxed">
          This playlist isn&apos;t collaborative yet. Importing will make it collaborative on
          Spotify.
        </p>
      )}
      <div className="space-y-3">
        {isOwner && (
          <button
            onClick={() => onImport('update')}
            disabled={isImporting}
            className="btn-pill btn-pill-primary w-full disabled:opacity-50"
          >
            use this playlist
          </button>
        )}
        <button
          onClick={() => onImport('duplicate')}
          disabled={isImporting}
          className={`btn-pill w-full disabled:opacity-50 ${
            isOwner ? 'btn-pill-secondary' : 'btn-pill-primary'
          }`}
        >
          duplicate as new playlist
        </button>
        {!isOwner && (
          <p className="text-xs text-text-tertiary text-center">
            You don&apos;t own this playlist, so a copy will be created in your Spotify account.
          </p>
        )}
      </div>
    </div>
  );
}

/* ---- Loading step ---- */

function LoadingStep({ isImporting, isOwner }: { isImporting: boolean; isOwner: boolean }) {
  let message = 'preparing...';
  if (isImporting) {
    message = isOwner ? 'setting up your playlist...' : 'duplicating playlist...';
  }

  return (
    <div className="flex flex-col items-center justify-center py-16">
      <Spinner />
      <p className="text-text-secondary mt-4">{message}</p>
    </div>
  );
}
