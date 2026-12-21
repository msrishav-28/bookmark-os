import type { Metadata, Viewport } from 'next';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/geist-mono/400.css';
import '@fontsource/geist-mono/500.css';
import './globals.css';

function metadataOrigin(): URL {
  const candidate =
    process.env.APP_URL ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined) ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : undefined) ||
    'http://localhost:3000';
  try {
    return new URL(candidate);
  } catch {
    return new URL('http://localhost:3000');
  }
}

export const viewport: Viewport = {
  themeColor: '#040506',
  colorScheme: 'dark',
};

export const metadata: Metadata = {
  metadataBase: metadataOrigin(),
  applicationName: 'BookmarkOS',
  title: { default: 'BookmarkOS', template: '%s · BookmarkOS' },
  description: 'A private workspace for your saved opportunities, tools, hackathons, and resources.',
  openGraph: {
    type: 'website',
    url: '/',
    siteName: 'BookmarkOS',
    title: 'BookmarkOS — Saved for later. Ready for what’s next.',
    description: 'A private workspace for your saved X bookmarks with AI classification, deadline tracking, and hybrid search.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'BookmarkOS — Saved for later. Ready for what’s next.',
    description: 'A private workspace for your saved X bookmarks with AI classification, deadline tracking, and hybrid search.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#main">Skip to content</a>
        {children}
      </body>
    </html>
  );
}
