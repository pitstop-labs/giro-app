import type { FastifyError } from "fastify";
import { isAppError } from "./app-error.js";
import { HTTP_CODE } from "../http/codes.js";

export interface ErrorReply {
  code(statusCode: number): this;
  send(payload: unknown): unknown;
}

export interface ErrorRequest {
  log: { error: (obj: unknown, msg?: string) => void };
  url?: string;
}

export class ErrorHandler {
  private readonly isProd: boolean;

  constructor(options: { isProd: boolean }) {
    this.isProd = options.isProd;
  }

  handleError(error: unknown, request: ErrorRequest, reply: ErrorReply): void {
    if (isAppError(error)) {
      reply.code(error.statusCode).send({ code: error.code, message: error.message });
      return;
    }

    const fastifyErr = error as FastifyError;

    if (fastifyErr.validation) {
      reply.code(HTTP_CODE.BAD_REQUEST).send({
        code: "VALIDATION_ERROR",
        message: fastifyErr.message,
      });
      return;
    }

    if (fastifyErr.statusCode === HTTP_CODE.TOO_MANY_REQUESTS) {
      reply.code(HTTP_CODE.TOO_MANY_REQUESTS).send({
        code: "TOO_MANY_REQUESTS",
        message: fastifyErr.message || "Too many requests",
      });
      return;
    }

    if (fastifyErr.statusCode === HTTP_CODE.UNAUTHORIZED) {
      reply.code(HTTP_CODE.UNAUTHORIZED).send({
        code: "UNAUTHORIZED",
        message: fastifyErr.message || "Unauthorized",
      });
      return;
    }

    if (fastifyErr.statusCode === HTTP_CODE.SERVICE_UNAVAILABLE) {
      reply.code(HTTP_CODE.SERVICE_UNAVAILABLE).send({
        code: "AUTH_TEMPORARILY_UNAVAILABLE",
        message: "Authentication temporarily unavailable",
      });
      return;
    }

    if (request.url?.startsWith("/api/v1/auth/login")) {
      request.log.error({ statusCode: HTTP_CODE.SERVICE_UNAVAILABLE }, "Login temporarily unavailable");
      reply.code(HTTP_CODE.SERVICE_UNAVAILABLE).send({
        code: "AUTH_TEMPORARILY_UNAVAILABLE",
        message: "Authentication temporarily unavailable",
      });
      return;
    }

    request.log.error({ err: error }, "Unhandled error");

    const message =
      error instanceof Error && !this.isProd
        ? error.message
        : "An unexpected error occurred";

    reply.code(500).send({
      code: "INTERNAL_SERVER_ERROR",
      message,
    });
  }

  handleNotFound(reply: ErrorReply): void {
    reply.code(404).send({
      code: "NOT_FOUND",
      message: "Route not found",
    });
  }
}
