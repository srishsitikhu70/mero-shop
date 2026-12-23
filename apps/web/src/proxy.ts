import { NextResponse, type NextRequest } from 'next/server';

const SESSION_ROLE_COOKIE = 'mero_role';
const AUTH_PAGES = new Set(['/login', '/register']);

interface SessionRolePayload {
  role?: string;
  exp?: number;
}

function decodeSessionRole(raw: string): SessionRolePayload | null {
  try {
    const base64 = raw.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    const json = atob(padded);
    return JSON.parse(json) as SessionRolePayload;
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

  const rawCookie = request.cookies.get(SESSION_ROLE_COOKIE)?.value;
  const payload = rawCookie ? decodeSessionRole(rawCookie) : null;
  const now = Math.floor(Date.now() / 1000);
  const hasValidSession = Boolean(
    payload && typeof payload.exp === 'number' && payload.exp > now,
  );

  // Clean up expired or malformed cookie when present
  if (rawCookie && !hasValidSession) {
    const response = isAdminRoute
      ? NextResponse.redirect(new URL('/login', request.url))
      : NextResponse.next();
    response.cookies.delete(SESSION_ROLE_COOKIE);
    return response;
  }

  if (isAdminRoute) {
    if (!hasValidSession) {
      return NextResponse.redirect(new URL('/login', request.url));
    }
    if (payload?.role === 'CUSTOMER') {
      return NextResponse.redirect(new URL('/', request.url));
    }
    return NextResponse.next();
  }

  if (isHomePage && hasValidSession && payload?.role === 'ADMIN') {
    return NextResponse.redirect(new URL('/admin', request.url));
  }

  if (isAuthPage && hasValidSession) {
    return NextResponse.redirect(new URL(getDashboardPath(payload?.role), request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/', '/login', '/register', '/admin', '/admin/:path*'],
};
