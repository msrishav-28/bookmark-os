import { ImageResponse } from 'next/og';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

export const alt = 'BookmarkOS — Private AI workspace for X bookmarks';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function OpenGraphImage() {
  const [interRegular, interSemiBold, geistMono] = await Promise.all([
    readFile(join(process.cwd(), 'node_modules', '@fontsource', 'inter', 'files', 'inter-latin-400-normal.woff')),
    readFile(join(process.cwd(), 'node_modules', '@fontsource', 'inter', 'files', 'inter-latin-600-normal.woff')),
    readFile(join(process.cwd(), 'node_modules', '@fontsource', 'geist-mono', 'files', 'geist-mono-latin-500-normal.woff')),
  ]);

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          background: '#040506',
          color: '#f5f5f6',
          padding: '54px 64px',
          position: 'relative',
          fontFamily: 'Inter',
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: -120,
            right: -60,
            width: 720,
            height: 520,
            borderRadius: 999,
            background: 'radial-gradient(circle, rgba(20, 60, 163, 0.45) 0%, rgba(2, 25, 59, 0.18) 52%, rgba(4, 5, 6, 0) 75%)',
          }}
        />
        <div
          style={{
            position: 'absolute',
            top: 90,
            right: 120,
            width: 440,
            height: 300,
            borderRadius: 999,
            background: 'radial-gradient(circle, rgba(255, 99, 99, 0.25) 0%, rgba(4, 5, 6, 0) 72%)',
          }}
        />

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '14px 22px',
            borderRadius: 14,
            border: '1px solid #303238',
            background: 'rgba(17, 18, 20, 0.85)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div
              style={{
                width: 22,
                height: 22,
                borderRadius: 5,
                background: 'linear-gradient(135deg, #ff8f8f 0%, #ff6363 100%)',
                transform: 'rotate(-45deg)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <div style={{ width: 8, height: 10, borderRadius: 2, background: '#07080a', transform: 'rotate(45deg)' }} />
            </div>
            <span style={{ fontSize: 20, fontWeight: 600, color: '#ffffff' }}>BookmarkOS</span>
          </div>
          <span style={{ fontFamily: 'Geist Mono', fontSize: 13, letterSpacing: '0.12em', color: '#9c9c9d' }}>
            PRIVATE WORKSPACE
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 48 }}>
          <div style={{ display: 'flex', flexDirection: 'column', maxWidth: 620 }}>
            <div style={{ fontSize: 56, fontWeight: 600, lineHeight: 1.12, color: '#ffffff', display: 'flex', flexDirection: 'column' }}>
              <span>Saved for later.</span>
              <span style={{ color: '#9c9c9d' }}>Ready for what&rsquo;s next.</span>
            </div>
            <p style={{ fontSize: 22, lineHeight: 1.5, color: '#b7b7ba', marginTop: 22 }}>
              Sync X bookmarks incrementally, extract Roles, Hackathons, Tools &amp; Resources with AI, and search by meaning.
            </p>
          </div>

          <div
            style={{
              width: 390,
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
              padding: 24,
              borderRadius: 18,
              border: '1px solid #363739',
              background: 'linear-gradient(155deg, #111214 0%, #07080a 100%)',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '12px 16px',
                borderRadius: 12,
                border: '1px solid #363739',
                background: '#0b0c0e',
              }}
            >
              <span style={{ fontSize: 16, color: '#e6e6e6' }}>Find something saved</span>
              <span
                style={{
                  fontFamily: 'Geist Mono',
                  fontSize: 12,
                  color: '#ff9898',
                  border: '1px solid #593234',
                  background: '#261416',
                  borderRadius: 6,
                  padding: '4px 10px',
                }}
              >
                Cmd+K
              </span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 4px', borderBottom: '1px solid #242528' }}>
              <span style={{ fontSize: 16, fontWeight: 600, color: '#ffffff' }}>01 · Roles &amp; Hackathons</span>
              <span style={{ fontFamily: 'Geist Mono', fontSize: 12, color: '#ff8a8a' }}>TRACKED</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 4px', borderBottom: '1px solid #242528' }}>
              <span style={{ fontSize: 16, fontWeight: 600, color: '#ffffff' }}>02 · Tools &amp; Resources</span>
              <span style={{ fontFamily: 'Geist Mono', fontSize: 12, color: '#63a1ff' }}>INDEXED</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 4px' }}>
              <span style={{ fontSize: 16, fontWeight: 600, color: '#ffffff' }}>03 · Hybrid Search</span>
              <span style={{ fontFamily: 'Geist Mono', fontSize: 12, color: '#9c9c9d' }}>PGVECTOR</span>
            </div>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderTop: '1px solid #242528',
            paddingTop: 18,
            fontFamily: 'Geist Mono',
            fontSize: 14,
            color: '#8f9094',
          }}
        >
          <span>Open-source · Single-owner workspace</span>
          <span>Next.js · Neon PostgreSQL · Gemini / OpenAI</span>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: 'Inter', data: interRegular, style: 'normal', weight: 400 },
        { name: 'Inter', data: interSemiBold, style: 'normal', weight: 600 },
        { name: 'Geist Mono', data: geistMono, style: 'normal', weight: 500 },
      ],
    },
  );
}
