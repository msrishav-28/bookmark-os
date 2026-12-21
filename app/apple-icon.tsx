import { ImageResponse } from 'next/og';

export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'linear-gradient(145deg, #15171c 0%, #050608 100%)',
          borderRadius: 40,
          position: 'relative',
        }}
      >
        <div
          style={{
            position: 'absolute',
            width: 132,
            height: 132,
            borderRadius: 999,
            background: 'radial-gradient(circle, rgba(255,99,99,0.38) 0%, rgba(255,99,99,0) 70%)',
          }}
        />
        <div
          style={{
            width: 82,
            height: 82,
            borderRadius: 18,
            background: 'linear-gradient(135deg, #ff8f8f 0%, #ff6363 55%, #de3c3c 100%)',
            transform: 'rotate(-45deg)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 12px 30px rgba(255, 99, 99, 0.35)',
          }}
        >
          <div
            style={{
              width: 30,
              height: 36,
              background: '#07080a',
              borderRadius: 5,
              transform: 'rotate(45deg)',
            }}
          />
        </div>
      </div>
    ),
    { ...size },
  );
}
