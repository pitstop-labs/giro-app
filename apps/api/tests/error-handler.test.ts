import { describe, it, expect, vi } from "vitest";
import { ErrorHandler } from "../src/shared/errors/error-handler.js";
import {
  BadRequestError,
  UnauthorizedError,
  ConflictError,
} from "../src/shared/errors/app-error.js";

function makeHandler(isProd = false) {
  return new ErrorHandler({ isProd });
}

function mockReply() {
  const reply = {
    code: vi.fn(),
    send: vi.fn(),
  };
  reply.code.mockReturnValue(reply);
  return reply;
}

function mockRequest() {
  return { log: { error: vi.fn() } };
}

describe("ErrorHandler", () => {
  it("maps AppError to { code, message } with its status code", () => {
    const handler = makeHandler();
    const reply = mockReply();

    handler.handleError(new BadRequestError("invalid input", "INVALID_INPUT"), mockRequest(), reply);

    expect(reply.code).toHaveBeenCalledWith(400);
    expect(reply.send).toHaveBeenCalledWith({
      code: "INVALID_INPUT",
      message: "invalid input",
    });
  });

  it("passes through code and status of UnauthorizedError", () => {
    const handler = makeHandler();
    const reply = mockReply();

    handler.handleError(
      new UnauthorizedError("No token", "MISSING_TOKEN"),
      mockRequest(),
      reply,
    );

    expect(reply.code).toHaveBeenCalledWith(401);
    expect(reply.send).toHaveBeenCalledWith({
      code: "MISSING_TOKEN",
      message: "No token",
    });
  });

  it("maps ConflictError to 409 without losing its code", () => {
    const handler = makeHandler();
    const reply = mockReply();

    handler.handleError(new ConflictError("duplicate"), mockRequest(), reply);

    expect(reply.code).toHaveBeenCalledWith(409);
    expect(reply.send).toHaveBeenCalledWith({
      code: "CONFLICT",
      message: "duplicate",
    });
  });

  it("maps Zod validation errors to 400 VALIDATION_ERROR", () => {
    const handler = makeHandler();
    const reply = mockReply();

    handler.handleError(
      { validation: true, message: "body/ Invalid input" } as unknown as Error,
      mockRequest(),
      reply,
    );

    expect(reply.code).toHaveBeenCalledWith(400);
    expect(reply.send).toHaveBeenCalledWith({
      code: "VALIDATION_ERROR",
      message: "body/ Invalid input",
    });
  });

  it("maps 429 to TOO_MANY_REQUESTS", () => {
    const handler = makeHandler();
    const reply = mockReply();

    handler.handleError({ statusCode: 429, message: "Rate limited" } as unknown as Error, mockRequest(), reply);

    expect(reply.code).toHaveBeenCalledWith(429);
    expect(reply.send).toHaveBeenCalledWith({
      code: "TOO_MANY_REQUESTS",
      message: "Rate limited",
    });
  });

  it("returns a generic temporary failure for login infrastructure errors", () => {
    const request = { ...mockRequest(), url: "/api/v1/auth/login" };
    const reply = mockReply();

    makeHandler().handleError(new Error("Redis connection contains private details"), request, reply);

    expect(reply.code).toHaveBeenCalledWith(503);
    expect(reply.send).toHaveBeenCalledWith({
      code: "AUTH_TEMPORARILY_UNAVAILABLE",
      message: "Authentication temporarily unavailable",
    });
    expect(request.log.error).toHaveBeenCalledWith({ statusCode: 503 }, "Login temporarily unavailable");
  });

  it("maps 401 Fastify errors to UNAUTHORIZED", () => {
    const handler = makeHandler();
    const reply = mockReply();

    handler.handleError({ statusCode: 401, message: "no auth" } as unknown as Error, mockRequest(), reply);

    expect(reply.code).toHaveBeenCalledWith(401);
    expect(reply.send).toHaveBeenCalledWith({
      code: "UNAUTHORIZED",
      message: "no auth",
    });
  });

  it("maps 500 INTERNAL_SERVER_ERROR hiding the message in production", () => {
    const handler = makeHandler(true);
    const request = mockRequest();
    const reply = mockReply();

    handler.handleError(new Error("boom"), request, reply);

    expect(request.log.error).toHaveBeenCalled();
    expect(reply.code).toHaveBeenCalledWith(500);
    expect(reply.send).toHaveBeenCalledWith({
      code: "INTERNAL_SERVER_ERROR",
      message: "An unexpected error occurred",
    });
  });

  it("exposes the error message in non-production", () => {
    const handler = makeHandler(false);
    const reply = mockReply();

    handler.handleError(new Error("boom"), mockRequest(), reply);

    expect(reply.send).toHaveBeenCalledWith({
      code: "INTERNAL_SERVER_ERROR",
      message: "boom",
    });
  });

  it("maps not found to 404 NOT_FOUND", () => {
    const handler = makeHandler();
    const reply = mockReply();

    handler.handleNotFound(reply);

    expect(reply.code).toHaveBeenCalledWith(404);
    expect(reply.send).toHaveBeenCalledWith({
      code: "NOT_FOUND",
      message: "Route not found",
    });
  });
});
