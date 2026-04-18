// app/api/v1/auth/[...slug]/route.ts
//
// SSI auth route — built from the skill's auth-route template.
// Handles login / callback / logout / session.

import { getRequestConfig } from '@/lib/config/requestConfig';
import { getSSI } from '@/lib/ssi';

// ---------------------------------------------------------------------------
// ▸ CUSTOMIZATION POINT: getPostAuthRedirectUrl()
// ---------------------------------------------------------------------------
// Where to send the user after login/callback. Return your app's home URL.
function getPostAuthRedirectUrl(): string {
  return process.env.NEXT_PUBLIC_APP_URL ?? '/';
}

// ---------------------------------------------------------------------------
// ▸ GENERIC AUTH HANDLERS — nothing below here needs to change
// ---------------------------------------------------------------------------

export async function GET(req: Request) {
  const { pathname } = new URL(req.url);
  const segments = pathname.split('/').filter(Boolean);
  const action = segments[segments.length - 1];

  switch (action) {
    case 'callback':
      return handleCallback(req);
    case 'login':
      return handleLogin(req);
    case 'logout':
      return handleLogout(req);
    case 'session':
      return handleSession(req);
    default:
      return new Response('Not found', { status: 404 });
  }
}

// === /api/v1/auth/callback ===
async function handleCallback(req: Request) {
  const config = await getRequestConfig(req);
  const ssi = getSSI(config);
  const auth = ssi.auth();

  const { searchParams } = new URL(req.url);
  const cookieHeader = req.headers.get('cookie');
  const session = ssi.session(cookieHeader);

  try {
    await auth.handleCallback({
      code: searchParams.get('code'),
      state: searchParams.get('state'),
    });

    const { setCookieHeader } = await session.setSession(auth);

    const headers = new Headers({ Location: getPostAuthRedirectUrl() });
    headers.append('Set-Cookie', setCookieHeader);
    if (hasRetryCookie(cookieHeader)) {
      headers.append('Set-Cookie', buildRetryCookie(0));
    }
    return new Response(null, { status: 302, headers });
  } catch (err) {
    // Most common cause: state expired (stale callback URL, user took too long,
    // or the state was already consumed). Never let it become a 500.
    console.error('[auth/callback] handleCallback failed:', err);

    // Always evict any stale session cookie so the user isn't left
    // half-authenticated after a failed callback.
    const headers = new Headers();
    headers.append('Set-Cookie', session.buildSessionCookie('', { maxAge: 0 }));

    if (!hasRetryCookie(cookieHeader)) {
      // First failure: set a short-lived retry marker and restart login so the
      // user transparently gets a fresh state and a new session cookie.
      headers.append('Set-Cookie', buildRetryCookie(60));
      headers.set('Location', '/api/v1/auth/login');
      return new Response(null, { status: 302, headers });
    }

    // Already retried once — clear the marker and surface a friendly error
    // via the home page's existing ?error= banner.
    headers.append('Set-Cookie', buildRetryCookie(0));
    const message = classifyAuthErrorMessage(err);
    const redirectUrl = `${getPostAuthRedirectUrl()}?error=${encodeURIComponent(message)}`;
    headers.set('Location', redirectUrl);
    return new Response(null, { status: 302, headers });
  }
}

// --- callback error helpers -------------------------------------------------

const RETRY_COOKIE_NAME = 'ssi_auth_retry';

function hasRetryCookie(cookieHeader: string | null): boolean {
  if (!cookieHeader) return false;
  return cookieHeader
    .split(';')
    .map((p) => p.trim())
    .some((p) => p.startsWith(`${RETRY_COOKIE_NAME}=`));
}

function buildRetryCookie(maxAgeSeconds: number): string {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${RETRY_COOKIE_NAME}=1; Path=/; Max-Age=${maxAgeSeconds}; HttpOnly; SameSite=Lax${secure}`;
}

function classifyAuthErrorMessage(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  const stateRelated =
    msg.includes('Invalid or expired state') ||
    msg.includes('Invalid state') ||
    msg.includes('Missing code or state') ||
    msg.includes('Invalid state format');
  return stateRelated
    ? 'Your sign-in link expired. Please sign in again.'
    : 'Sign-in failed. Please try again.';
}

// === /api/v1/auth/login ===
async function handleLogin(req: Request) {
  const config = await getRequestConfig(req);
  const ssi = getSSI(config);
  const session = ssi.session(req);

  if (session.sessionId) {
    const claims = await session.getSessionData(session.sessionId, 'claims');
    if (claims) {
      return new Response(null, {
        status: 302,
        headers: { Location: getPostAuthRedirectUrl() },
      });
    }
  }

  const auth = ssi.auth();
  const { url } = await auth.getLoginUrl({ stateTtlSeconds: 900 });
  return new Response(null, { status: 302, headers: { Location: url } });
}

// === /api/v1/auth/logout ===
async function handleLogout(req: Request) {
  const config = await getRequestConfig(req);
  const ssi = getSSI(config);
  const auth = ssi.auth();
  const session = ssi.session(req);

  let deleteCookieHeader: string | undefined;
  if (session.sessionId) {
    deleteCookieHeader = await session.clearSession(session.sessionId);
  }

  const { url } = auth.getLogoutUrl();
  const headers = new Headers({ Location: url });
  if (deleteCookieHeader) headers.append('Set-Cookie', deleteCookieHeader);
  return new Response(null, { status: 302, headers });
}

// === /api/v1/auth/session ===
async function handleSession(req: Request) {
  const config = await getRequestConfig(req);
  const ssi = getSSI(config);
  const session = ssi.session(req);

  if (!session.sessionId) {
    return Response.json(
      { ok: false, error: 'Not authenticated' },
      { status: 401 },
    );
  }

  const claims = await session.getSessionData(session.sessionId, 'claims');
  if (!claims) {
    return Response.json(
      { ok: false, error: 'Invalid or expired session' },
      { status: 401 },
    );
  }

  const ttl = await session.getSessionTtlSeconds(session.sessionId);
  return Response.json({ ok: true, claims, ttl_seconds: ttl });
}
