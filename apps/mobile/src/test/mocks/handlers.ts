import { env } from '@/shared/config/env';

import { backend } from './backend';

interface MockResponse {
  status: number;
  ok: boolean;
  json: () => Promise<unknown>;
}

interface RoutedRequest {
  method: string;
  pathname: string;
  headers: Record<string, string>;
  body: unknown;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function json(status: number, data: unknown): MockResponse {
  return {
    status,
    ok: status >= 200 && status < 300,
    json: async () => data,
  };
}

function empty(status: number): MockResponse {
  return {
    status,
    ok: status >= 200 && status < 300,
    json: async () => null,
  };
}

async function handleAuthLogin(req: RoutedRequest): Promise<MockResponse> {
  const body = req.body as { email: string; password: string };

  if (backend.rejectLogin || body.password === 'wrong-password') {
    return json(401, {
      message: 'Invalid credentials',
      code: 'INVALID_CREDENTIALS',
    });
  }

  return json(200, { accessToken: 'access-1', refreshToken: 'refresh-1' });
}

async function handleGoogleLogin(req: RoutedRequest): Promise<MockResponse> {
  const body = req.body as { idToken: string };
  backend.googleLoginCalls.push(body.idToken);
  if (backend.rejectGoogleLogin) {
    return json(401, { message: 'Invalid Google credentials', code: 'INVALID_GOOGLE_TOKEN' });
  }
  return json(200, { accessToken: 'google-access', refreshToken: 'google-refresh' });
}

async function handleAuthRefresh(req: RoutedRequest): Promise<MockResponse> {
  const body = req.body as { refreshToken?: string } | undefined;

  await delay(20);
  backend.refreshCalls += 1;

  const presented = body?.refreshToken;
  if (
    backend.failRefresh ||
    (presented !== undefined && presented !== backend.validRefreshToken)
  ) {
    return json(401, {
      message: 'Invalid refresh token',
      code: 'INVALID_REFRESH_TOKEN',
    });
  }

  const next = {
    accessToken: `${backend.tokens.accessToken}.rot`,
    refreshToken: `${backend.tokens.refreshToken}.rot`,
  };
  backend.tokens = next;
  backend.validRefreshToken = next.refreshToken;

  return json(200, next);
}

function handleMe(req: RoutedRequest): MockResponse {
  if (req.headers.Authorization === `Bearer ${backend.tokens.accessToken}`) {
    return json(200, { id: 'user-1' });
  }
  return json(401, { message: 'Unauthorized', code: 'UNAUTHORIZED' });
}

function routeRequest(req: RoutedRequest): Promise<MockResponse> {
  const authPath = `${env.apiUrlPrefix}/auth`;
  if (req.method === 'POST' && req.pathname.endsWith(`${authPath}/login`)) {
    return handleAuthLogin(req);
  }
  if (req.method === 'POST' && req.pathname.endsWith(`${authPath}/google`)) {
    return handleGoogleLogin(req);
  }
  if (req.method === 'POST' && req.pathname.endsWith(`${authPath}/refresh`)) {
    return handleAuthRefresh(req);
  }
  if (req.method === 'POST' && req.pathname.endsWith(`${authPath}/logout`)) {
    return Promise.resolve(empty(204));
  }
  if (req.method === 'GET' && req.pathname.endsWith(`${authPath}/me`)) {
    return Promise.resolve(handleMe(req));
  }
  return Promise.resolve(
    json(404, { message: 'Not found', code: 'NOT_FOUND' }),
  );
}

export const mockFetch: typeof fetch = (input, init) => {
  const rawUrl =
    typeof input === 'string'
      ? input
      : input instanceof URL
        ? input.toString()
        : input.url;
  const { pathname } = new URL(rawUrl);
  const method = init?.method ?? 'GET';
  const headers = (init?.headers ?? {}) as Record<string, string>;
  const body = init?.body
    ? (JSON.parse(init.body as string) as unknown)
    : undefined;

  return routeRequest({
    method,
    pathname,
    headers,
    body,
  }) as unknown as Promise<Response>;
};
