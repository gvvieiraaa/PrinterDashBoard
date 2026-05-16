import { NextResponse, type NextRequest } from 'next/server';
import { jwtVerify } from 'jose';

import { SESSION_COOKIE } from '@/lib/auth/constants';

const PUBLIC_PATHS = ['/login', '/api/auth/login', '/api/auth/logout'];
const CONNECTOR_PREFIX = '/api/connectors';
const MARKETPLACE_PREFIX = '/api/marketplace';

async function isAuthenticated(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  try {
    const secret = new TextEncoder().encode(process.env.AUTH_SECRET ?? '');
    await jwtVerify(token, secret, { algorithms: ['HS256'] });
    return true;
  } catch {
    return false;
  }
}

export async function middleware(request: NextRequest): Promise<NextResponse> {
  const { pathname } = request.nextUrl;

  if (
    PUBLIC_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`)) ||
    pathname.startsWith(CONNECTOR_PREFIX) ||
    pathname.startsWith(MARKETPLACE_PREFIX) ||
    pathname.startsWith('/_next') ||
    pathname.startsWith('/favicon')
  ) {
    return NextResponse.next();
  }

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const authed = await isAuthenticated(token);

  if (authed) return NextResponse.next();

  if (pathname.startsWith('/api/')) {
    return NextResponse.json(
      { success: false, error: { code: 'UNAUTHORIZED', message: 'Authentication required' } },
      { status: 401 },
    );
  }

  const loginUrl = new URL('/login', request.url);
  loginUrl.searchParams.set('next', pathname);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
