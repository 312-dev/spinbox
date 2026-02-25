import Link from 'next/link';

export default function PlaylistNotFound() {
  return (
    <div className="min-h-screen gradient-bg-radial flex flex-col items-center justify-center px-6 text-center">
      <div className="mb-6 flex items-center justify-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/icons/spinbox-logo.svg"
          alt=""
          width={36}
          height={36}
          className="shrink-0 drop-shadow-[0_0_14px_rgba(56,104,144,0.35)]"
          aria-hidden="true"
        />
        <span className="text-2xl font-display text-text-primary tracking-tight">Spinbox</span>
      </div>

      <h1 className="text-3xl font-display text-text-primary mb-3">playlist not found</h1>
      <p className="text-text-secondary mb-8 max-w-xs" style={{ textWrap: 'balance' }}>
        This playlist doesn&apos;t exist, or you don&apos;t have access to it.
      </p>

      <div className="flex flex-col items-center gap-3">
        <Link
          href="/dashboard"
          className="btn-pill btn-pill-primary text-base px-8 py-3 shadow-lg shadow-brand/20"
        >
          back to playlists
        </Link>
        <Link
          href="/"
          className="text-sm text-text-tertiary hover:text-text-secondary transition-colors"
        >
          go to homepage
        </Link>
      </div>
    </div>
  );
}
