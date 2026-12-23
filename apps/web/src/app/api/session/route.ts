import { NextResponse } from 'next/server';

const SESSION_ROLE_COOKIE = 'mero_role';
const SESSION_TTL_SECONDS = 24 * 60 * 60; // 24 hours
const VALID_ROLES = new Set(['ADMIN', 'STAFF', 'CUSTOMER']);

export async function POST(request: Request) {
  let body: { role?: unknown };
  try {
    body = (await request.json()) as { role?: unknown };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const role = typeof body.role === 'string' ? body.role : '';
  if (!VALID_ROLES.has(role)) {
    return NextResponse.json({ error: 'Invalid role' }, { status: 400 });
  }

  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const value = Buffer.from(JSON.stringify({ role, exp })).toString('base64url');
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_ROLE_COOKIE, value, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  });
  return response;
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.delete(SESSION_ROLE_COOKIE);
  return response;
}
