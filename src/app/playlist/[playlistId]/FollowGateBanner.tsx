'use client';

interface FollowGateBannerProps {
  isFollowing: boolean | null;
  followLoading: boolean;
  onFollow: () => void;
}

export default function FollowGateBanner({
  isFollowing,
  followLoading,
  onFollow,
}: FollowGateBannerProps) {
  if (isFollowing !== false) return null;

  return (
    <div className="mx-4 mt-4 glass rounded-2xl p-5 text-center">
      <svg
        className="w-8 h-8 mx-auto mb-2 text-accent-green"
        viewBox="0 0 24 24"
        fill="currentColor"
      >
        <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z" />
      </svg>
      <p className="text-base font-semibold text-text-primary mb-1">
        Follow this playlist on Spotify
      </p>
      <p className="text-sm text-text-secondary mb-4">
        You need to follow this playlist in your Spotify library to add tracks and react.
      </p>
      <button
        onClick={onFollow}
        disabled={followLoading}
        className="btn-pill text-sm px-6 py-2.5 bg-accent-green text-black hover:bg-accent-green/90 disabled:opacity-50"
      >
        {followLoading ? 'Following...' : 'Follow on Spotify'}
      </button>
    </div>
  );
}
