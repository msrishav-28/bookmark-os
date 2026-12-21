import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'BookmarkOS',
    short_name: 'BookmarkOS',
    description: 'A private workspace for your saved X opportunities, tools, hackathons, and resources.',
    start_url: '/',
    display: 'standalone',
    background_color: '#040506',
    theme_color: '#040506',
    icons: [
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
      },
      {
        src: '/apple-icon',
        sizes: '180x180',
        type: 'image/png',
      },
    ],
  };
}
