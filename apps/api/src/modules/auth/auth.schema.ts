import { z } from "zod";

export {
  loginInputSchema,
  googleLoginInputSchema,
  loginResponseSchema,
  meResponseSchema,
  refreshInputSchema,
  refreshTokenResponseSchema,
} from "@base/contracts";

export type {
  LoginInput,
  GoogleLoginInput,
  LoginResponse,
  RefreshInput,
  RefreshTokenResponse,
} from "@base/contracts";

export const tokenPayloadSchema = z.object({
  sub: z.string(),
  iat: z.number(),
  exp: z.number(),
});

export type TokenPayload = z.infer<typeof tokenPayloadSchema>;
