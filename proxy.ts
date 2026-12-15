import { NextResponse, type NextRequest } from 'next/server';
// This only avoids unnecessary rendering; every private page and API verifies the session in the database.
export function proxy(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith('/dashboard') && !request.cookies.has('bookmark_session')) {
    const base = process.env.APP_URL || request.nextUrl.origin;
    return NextResponse.redirect(new URL('/', base));
  }
  const response = NextResponse.next();
  response.headers.set('Cache-Control', 'private, no-store');
  return response;
}
export const config = { matcher: ['/dashboard/:path*', '/api/:path*', '/auth/:path*'] };
