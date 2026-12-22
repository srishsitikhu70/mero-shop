import { NextResponse, type NextRequest } from 'next/server';

const ACCESS_TOKEN_COOKIE = 'accessToken';
const AUTH_PAGES = new Set(['/login', '/register']);

interface TokenPayload {
  role?: string;
  exp?: number;
}

function decodeJwtPayload(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 3 || !parts[1]) {
    return null;
  }

  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    const json = atob(padded);
    return JSON.parse(json) as TokenPayload;
  } catch {
    return null;
  }
}

function getDashboardPath(role?: string): string {
  switch (role) {
    case 'ADMIN':
      return '/admin';
    case 'STAFF':
      return '/staff';
    default:
      return '/account';
  }
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isAuthPage = AUTH_PAGES.has(pathname);
  const isHomePage = pathname === '/';
  const isAdminRoute = pathname === '/admin' || pathname.startsWith('/admin/');

  if (!isAuthPage && !isHomePage && !isAdminRoute) {
    return NextResponse.next();
  }

  const token = request.cookies.get(ACCESS_TOKEN_COOKIE)?.value;
  const payload = token ? decodeJwtPayload(token) : null;
  const now = Math.floor(Date.now() / 1000);
  const hasValidToken = Boolean(
    payload && typeof payload.exp === 'number' && payload.exp > now,
  );

  // Clean up expired or malformed cookie when present
  if (token && !hasValidToken) {
    const response = isAdminRoute
      ? NextResponse.redirect(new URL('/login', request.url))
      : NextResponse.next();
    response.cookies.delete(ACCESS_TOKEN_COOKIE);
    return response;
  }

  if (isAdminRoute) {
    if (!hasValidToken) {
      return NextResponse.redirect(new URL('/login', request.url));
    }
    if (payload?.role === 'CUSTOMER') {
      return NextResponse.redirect(new URL('/', request.url));
    }
    return NextResponse.next();
  }

  if (isHomePage && hasValidToken && payload?.role === 'ADMIN') {
    return NextResponse.redirect(new URL('/admin', request.url));
  }

  if (isAuthPage && hasValidToken) {
    return NextResponse.redirect(new URL(getDashboardPath(payload?.role), request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/', '/login', '/register', '/admin', '/admin/:path*'],
};
