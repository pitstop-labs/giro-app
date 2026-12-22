import type { FastifyReply, FastifyRequest } from "fastify";
import type { GoogleLoginInput, LoginInput } from "./auth.schema.js";
import { login } from "./login/index.js";
import { loginWithGoogle } from "./google/index.js";
import { me } from "./profile/index.js";
import { refreshAccessToken, revokeTokens } from "./session/index.js";
import { getEnv } from "../../config/env.js";
import { UnauthorizedError } from "../../shared/errors/app-error.js";
import { HTTP_CODE } from "../../shared/http/codes.js";

const COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/api/v1/auth",
};

function setRefreshCookie(reply: FastifyReply, token: string) {
  const env = getEnv();
  reply.setCookie("refresh_token", token, {
    ...COOKIE_OPTIONS,
    secure: env.NODE_ENV === "production",
    maxAge: env.JWT_REFRESH_TTL_DAYS * 24 * 60 * 60,
  });
}

function getRefreshToken(request: FastifyRequest): string {
  const { refresh_token } = request.cookies;
  if (refresh_token) return refresh_token;

  const body = request.body as { refreshToken?: string } | undefined;
  if (body?.refreshToken) return body.refreshToken;

  throw new UnauthorizedError("No refresh token provided", "MISSING_REFRESH_TOKEN");
}

export async function loginHandler(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const body = request.body as LoginInput;
  const result = await login(request.server.prisma, request.server.jwt, body);

  setRefreshCookie(reply, result.refreshToken);

  const response: Record<string, unknown> = {
    accessToken: result.accessToken,
    user: result.user,
  };
  if (!request.headers.origin) response.refreshToken = result.refreshToken;
  reply.code(HTTP_CODE.OK).send(response);
}

export async function googleLoginHandler(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const body = request.body as GoogleLoginInput;
  const result = await loginWithGoogle(request.server.prisma, request.server.jwt, body.idToken);

  setRefreshCookie(reply, result.refreshToken);
  const response: Record<string, unknown> = {
    accessToken: result.accessToken,
    user: result.user,
  };
  if (!request.headers.origin) response.refreshToken = result.refreshToken;
  reply.code(HTTP_CODE.OK).send(response);
}

export async function meHandler(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const userId = (request as unknown as Record<string, unknown>).userId as string;

  const user = await me(request.server.prisma, userId);
  reply.code(HTTP_CODE.OK).send(user);
}

export async function refreshTokenHandler(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const currentToken = getRefreshToken(request);
  const result = await refreshAccessToken(request.server.prisma, request.server.jwt, currentToken);

  setRefreshCookie(reply, result.refreshToken);

  const response: Record<string, unknown> = {
    accessToken: result.accessToken,
    user: result.user,
  };
  if (!request.headers.origin) response.refreshToken = result.refreshToken;
  reply.code(HTTP_CODE.OK).send(response);
}

export async function logoutHandler(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const body = request.body as { refreshToken?: string } | undefined;
  const refreshToken = request.cookies.refresh_token ?? body?.refreshToken;
  await revokeTokens(request.server.prisma, refreshToken);

  reply.clearCookie("refresh_token", { path: "/api/v1/auth" });
  reply.code(HTTP_CODE.NO_CONTENT).send();
}
