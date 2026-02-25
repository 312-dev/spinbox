'use client';

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en" className="dark">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '1.5rem',
          textAlign: 'center',
          fontFamily: 'system-ui, -apple-system, sans-serif',
          background: 'radial-gradient(ellipse at 50% 0%, #1e2830 0%, #12171c 40%, #0a0a0a 100%)',
          color: '#ffffff',
        }}
      >
        <h1
          style={{
            fontSize: '1.5rem',
            fontWeight: 600,
            marginBottom: '0.75rem',
          }}
        >
          Something went wrong
        </h1>
        <p
          style={{
            color: '#c4c4c4',
            marginBottom: '2rem',
            maxWidth: '20rem',
          }}
        >
          A critical error occurred. Please try again.
        </p>
        <button
          onClick={reset}
          style={{
            background: '#386890',
            color: '#ffffff',
            border: 'none',
            borderRadius: '10px',
            padding: '0.75rem 2rem',
            fontSize: '1rem',
            fontWeight: 500,
            cursor: 'pointer',
          }}
        >
          Try again
        </button>
      </body>
    </html>
  );
}
