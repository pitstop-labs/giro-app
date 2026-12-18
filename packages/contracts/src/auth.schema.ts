import { z } from "zod";

import { userResponseSchema } from "./users.schema.js";

export const loginInputSchema = z.object({
  email: z
    .string()
    .min(1, "Informe seu e-mail")
    .email("E-mail inválido")
    .max(255),
  password: z.string().min(1, "Informe sua senha").max(128),
});

export const googleLoginInputSchema = z.object({
  idToken: z.string().min(1).max(8192),
});

export type GoogleLoginInput = z.infer<typeof googleLoginInputSchema>;

export type LoginInput = z.infer<typeof loginInputSchema>;

export const refreshInputSchema = z
  .object({
    refreshToken: z.string().optional(),
  })
  .nullable()
  .optional();

export type RefreshInput = z.infer<typeof refreshInputSchema>;

export const loginResponseSchema = z.object({
  accessToken: z.string(),
  refreshToken: z.string().optional(),
  user: userResponseSchema,
});

export type LoginResponse = z.infer<typeof loginResponseSchema>;

export const refreshTokenResponseSchema = loginResponseSchema;

export type RefreshTokenResponse = LoginResponse;

export const meResponseSchema = userResponseSchema;
