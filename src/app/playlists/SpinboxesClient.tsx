'use client';

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { PlusIcon, DownloadSimpleIcon, ArrowsDownUpIcon } from '@phosphor-icons/react';
import { m } from 'motion/react';
import { springs } from '@/lib/motion';
import ReauthOverlay from '@/components/ReauthOverlay';
import type { SpinboxesClientProps, SortField, SortDir } from './spinboxes-types';
import SpinboxGrid from './SpinboxGrid';
import DiscoverSection from './DiscoverSection';
import SpinboxesEmptyState from './SpinboxesEmptyState';
import CreateSpinboxDialog from './CreateSpinboxDialog';
import ImportDrawer from './ImportDrawer';
import SpinboxesHelpBanner from './SpinboxesHelpBanner';

export default function SpinboxesClient({
  myPlaylists,
  otherPlaylists,
  spotifyId,
  activeCircle,
  helpBannerDismissed,
}: SpinboxesClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  // View mode -- grid or list, persisted in localStorage
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  useEffect(() => {
    const saved = localStorage.getItem('swaplist_view_mode');
    if (saved === 'list' || saved === 'grid') setViewMode(saved);
  }, []);

  // Sort controls
  const [sortField, setSortField] = useState<SortField>('modified');
  const [sortDir, setSortDir] = useState<SortDir>('desc');

  // Dialog/drawer visibility
  const [showCreate, setShowCreate] = useState(false);
  const [showImport, setShowImport] = useState(false);

  // Auto-open create/import from ?action= deep link
  useEffect(() => {
    const action = searchParams.get('action');
    if (action === 'create') setShowCreate(true);
    else if (action === 'import') setShowImport(true);
    if (action) router.replace('/playlists', { scroll: false });
  }, [searchParams, router]);

  // Reauth state
  const [needsReauth, setNeedsReauth] = useState(false);

  // Join state
  const [joiningPlaylistId, setJoiningPlaylistId] = useState<string | null>(null);

  async function handleJoinCirclePlaylist(playlistId: string) {
    setJoiningPlaylistId(playlistId);
    try {
      const res = await fetch(`/api/playlists/${playlistId}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ circleJoin: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.needsReauth) {
          setNeedsReauth(true);
          return;
        }
        throw new Error(data.error || 'Failed to join');
      }
      toast.success('Joined playlist!');
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to join');
    } finally {
      setJoiningPlaylistId(null);
    }
  }

  // Sort playlists
  const sortedPlaylists = [...myPlaylists].sort((a, b) => {
    const valA =
      sortField === 'created' ? new Date(a.createdAt ?? 0) : new Date(a.lastUpdatedAt ?? 0);
    const valB =
      sortField === 'created' ? new Date(b.createdAt ?? 0) : new Date(b.lastUpdatedAt ?? 0);
    return sortDir === 'desc' ? valB.getTime() - valA.getTime() : valA.getTime() - valB.getTime();
  });

  const hasPlaylists = myPlaylists.length > 0 || otherPlaylists.length > 0;

  return (
    <div className="min-h-screen relative">
      {/* Reauth overlay */}
      {needsReauth && (
        <ReauthOverlay
          spotifyClientId={activeCircle?.spotifyClientId}
          circleId={activeCircle?.id}
        />
      )}

      {/* Page header */}
      <m.div
        className="px-5 pt-8 pb-2"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ ...springs.gentle, delay: 0.05 }}
      >
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold text-text-primary">playlists</h1>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowImport(true)}
              className="w-9 h-9 rounded-full bg-(--c-surface) border border-(--c-border) flex items-center justify-center hover:bg-(--c-surface-raised) transition-colors"
              aria-label="Import from Spotify"
            >
              <DownloadSimpleIcon className="w-4.5 h-4.5 text-text-secondary" />
            </button>
            <button
              onClick={() => setShowCreate(true)}
              className="w-9 h-9 rounded-full bg-brand flex items-center justify-center"
              aria-label="Create a playlist"
            >
              <PlusIcon className="w-4.5 h-4.5 text-white" strokeWidth={2.5} />
            </button>
          </div>
        </div>
      </m.div>

      <SpinboxesHelpBanner dismissed={helpBannerDismissed} />

      {/* Sort + View controls */}
      <SortViewControls
        sortField={sortField}
        sortDir={sortDir}
        viewMode={viewMode}
        onSortFieldChange={setSortField}
        onSortDirToggle={() => setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'))}
        onViewModeChange={(mode) => {
          setViewMode(mode);
          localStorage.setItem('swaplist_view_mode', mode);
        }}
      />

      {/* Main content */}
      {!hasPlaylists ? (
        <SpinboxesEmptyState
          onCreateClick={() => setShowCreate(true)}
          onImportClick={() => setShowImport(true)}
        />
      ) : (
        <div className="space-y-8 pb-8">
          <SpinboxGrid playlists={sortedPlaylists} viewMode={viewMode} />
          <DiscoverSection
            playlists={otherPlaylists}
            viewMode={viewMode}
            onJoin={handleJoinCirclePlaylist}
            joiningId={joiningPlaylistId}
          />
        </div>
      )}

      {/* Create Playlist Dialog */}
      <CreateSpinboxDialog
        open={showCreate}
        onOpenChange={setShowCreate}
        activeCircle={activeCircle}
        onNeedsReauth={() => setNeedsReauth(true)}
      />

      {/* Import Bottom Sheet */}
      <ImportDrawer
        open={showImport}
        onClose={() => setShowImport(false)}
        spotifyId={spotifyId}
        onNeedsReauth={() => setNeedsReauth(true)}
      />
    </div>
  );
}

/* ---- Sort + View mode controls ---- */

function SortViewControls({
  sortField,
  sortDir,
  viewMode,
  onSortFieldChange,
  onSortDirToggle,
  onViewModeChange,
}: {
  sortField: SortField;
  sortDir: SortDir;
  viewMode: 'grid' | 'list';
  onSortFieldChange: (field: SortField) => void;
  onSortDirToggle: () => void;
  onViewModeChange: (mode: 'grid' | 'list') => void;
}) {
  return (
    <m.div
      className="px-5 py-3 flex items-center justify-between"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ ...springs.gentle, delay: 0.08 }}
    >
      {/* Sort pills */}
      <div className="flex items-center gap-1.5">
        <button
          onClick={() => onSortFieldChange('modified')}
          className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
            sortField === 'modified'
              ? 'bg-(--c-surface-raised) text-foreground'
              : 'bg-(--c-surface) text-text-tertiary hover:text-text-secondary'
          }`}
        >
          last active
        </button>
        <button
          onClick={() => onSortFieldChange('created')}
          className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
            sortField === 'created'
              ? 'bg-(--c-surface-raised) text-foreground'
              : 'bg-(--c-surface) text-text-tertiary hover:text-text-secondary'
          }`}
        >
          date created
        </button>
        <button
          onClick={onSortDirToggle}
          className="p-1.5 rounded-full text-text-tertiary hover:text-text-secondary transition-colors"
          aria-label={sortDir === 'desc' ? 'Sort ascending' : 'Sort descending'}
        >
          <ArrowsDownUpIcon
            className={`w-3.5 h-3.5 transition-transform ${sortDir === 'asc' ? 'rotate-180' : ''}`}
          />
        </button>
      </div>

      {/* View mode toggle */}
      <div className="flex items-center rounded-lg bg-(--c-surface) p-0.5">
        <button
          onClick={() => onViewModeChange('list')}
          className={`relative p-1.5 rounded-md transition-colors ${viewMode === 'list' ? 'bg-(--c-surface-raised) text-foreground' : 'text-text-tertiary hover:text-text-secondary'}`}
          aria-label="List view"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          >
            <line x1="1" y1="3" x2="15" y2="3" />
            <line x1="1" y1="8" x2="15" y2="8" />
            <line x1="1" y1="13" x2="15" y2="13" />
          </svg>
        </button>
        <button
          onClick={() => onViewModeChange('grid')}
          className={`relative p-1.5 rounded-md transition-colors ${viewMode === 'grid' ? 'bg-(--c-surface-raised) text-foreground' : 'text-text-tertiary hover:text-text-secondary'}`}
          aria-label="Grid view"
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
            <rect x="1" y="1" width="6" height="6" rx="1.5" />
            <rect x="9" y="1" width="6" height="6" rx="1.5" />
            <rect x="1" y="9" width="6" height="6" rx="1.5" />
            <rect x="9" y="9" width="6" height="6" rx="1.5" />
          </svg>
        </button>
      </div>
    </m.div>
  );
}
