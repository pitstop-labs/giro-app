import { describe, it, expect } from "vitest";
import {
  AppError,
  BadRequestError,
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
  ConflictError,
  TooManyRequestsError,
  isAppError,
} from "./app-error.js";

describe("AppError", () => {
  it("sets statusCode, code, and message", () => {
    const err = new AppError("custom error", 418, "TEAPOT");
    expect(err.message).toBe("custom error");
    expect(err.statusCode).toBe(418);
    expect(err.code).toBe("TEAPOT");
    expect(err.name).toBe("AppError");
  });

  it("isAppError returns true for AppError instances", () => {
    expect(isAppError(new AppError("", 500, "ERR"))).toBe(true);
  });

  it("isAppError returns false for regular Error", () => {
    expect(isAppError(new Error("plain"))).toBe(false);
  });

  it("isAppError returns false for non-error values", () => {
    expect(isAppError("string")).toBe(false);
    expect(isAppError(null)).toBe(false);
    expect(isAppError(undefined)).toBe(false);
  });
});

describe("BadRequestError", () => {
  it("defaults to 400 BAD_REQUEST", () => {
    const err = new BadRequestError();
    expect(err.statusCode).toBe(400);
    expect(err.code).toBe("BAD_REQUEST");
  });

  it("accepts custom message and code", () => {
    const err = new BadRequestError("missing field", "MISSING_FIELD");
    expect(err.message).toBe("missing field");
    expect(err.statusCode).toBe(400);
    expect(err.code).toBe("MISSING_FIELD");
  });
});

describe("UnauthorizedError", () => {
  it("defaults to 401 UNAUTHORIZED", () => {
    const err = new UnauthorizedError();
    expect(err.statusCode).toBe(401);
    expect(err.code).toBe("UNAUTHORIZED");
  });
});

describe("ForbiddenError", () => {
  it("defaults to 403 FORBIDDEN", () => {
    const err = new ForbiddenError();
    expect(err.statusCode).toBe(403);
  });
});

describe("NotFoundError", () => {
  it("defaults to 404 NOT_FOUND", () => {
    const err = new NotFoundError();
    expect(err.statusCode).toBe(404);
  });
});

describe("ConflictError", () => {
  it("defaults to 409 CONFLICT", () => {
    const err = new ConflictError();
    expect(err.statusCode).toBe(409);
  });
});

describe("TooManyRequestsError", () => {
  it("defaults to 429 TOO_MANY_REQUESTS", () => {
    const err = new TooManyRequestsError();
    expect(err.statusCode).toBe(429);
  });
});

describe("AppError inheritance", () => {
  it("subclasses are AppError instances", () => {
    expect(new BadRequestError()).toBeInstanceOf(AppError);
    expect(new UnauthorizedError()).toBeInstanceOf(AppError);
    expect(new ForbiddenError()).toBeInstanceOf(AppError);
    expect(new NotFoundError()).toBeInstanceOf(AppError);
    expect(new ConflictError()).toBeInstanceOf(AppError);
    expect(new TooManyRequestsError()).toBeInstanceOf(AppError);
  });

  it("subclasses are Error instances", () => {
    expect(new BadRequestError()).toBeInstanceOf(Error);
    expect(new UnauthorizedError()).toBeInstanceOf(Error);
  });
});
