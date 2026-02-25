import type { Metadata, Viewport } from 'next';
import { Bricolage_Grotesque, Space_Mono, Unbounded } from 'next/font/google';
import './globals.css';
import ServiceWorkerRegister from '@/components/ServiceWorkerRegister';
import InstallPrompt from '@/components/InstallPrompt';
import LayoutShell from '@/components/LayoutShell';
import ThemeProvider from '@/components/ThemeProvider';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';

const displayFont = Bricolage_Grotesque({
  subsets: ['latin'],
  weight: ['400', '700', '800'],
  variable: '--font-display',
});

const logoFont = Unbounded({
  subsets: ['latin'],
  weight: ['900'],
  variable: '--font-logo',
});

const monoFont = Space_Mono({
  subsets: ['latin'],
  weight: ['400', '700'],
  variable: '--font-mono',
});

const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://spinbox.312.dev';
const description =
  'Drop tracks, let your crew vote, and only the bangers make the cut. Spinbox is the collaborative playlist app where every song earns its spot.';

export const metadata: Metadata = {
  title: {
    default: 'Spinbox',
    template: '%s | Spinbox',
  },
  description,
  manifest: '/manifest.json',
  metadataBase: new URL(appUrl),
  openGraph: {
    type: 'website',
    siteName: 'Spinbox',
    title: 'Spinbox — Swap songs with friends',
    description,
    url: appUrl,
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Spinbox — Swap songs with friends',
    description,
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Spinbox',
  },
  other: {
    'msapplication-TileColor': '#12171c',
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f5f7fa' },
    { media: '(prefers-color-scheme: dark)', color: '#12171c' },
  ],
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  viewportFit: 'cover',
  interactiveWidget: 'resizes-content',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="apple-touch-icon" href="/icons/icon-192.png" />
      </head>
      <body
        className={`${displayFont.variable} ${logoFont.variable} ${monoFont.variable} antialiased bg-background text-foreground min-h-screen grain-overlay`}
        style={{ fontFamily: 'var(--font-display), system-ui, sans-serif' }}
      >
        <ThemeProvider>
          <ServiceWorkerRegister />
          <InstallPrompt />
          <TooltipProvider>
            <LayoutShell>{children}</LayoutShell>
          </TooltipProvider>
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
