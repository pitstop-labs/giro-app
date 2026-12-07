import { z } from "zod";

export const userResponseSchema = z.object({
  id: z.string(),
  email: z.string(),
  name: z.string(),
  active: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type UserResponse = z.infer<typeof userResponseSchema>;

export const registerInputSchema = z.object({
  email: z.string().email().max(255),
  password: z.string().min(15).max(128),
  name: z.string().min(1).max(255).trim(),
});

export type RegisterInput = z.infer<typeof registerInputSchema>;

export const changePasswordInputSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(15).max(128),
});

export type ChangePasswordInput = z.infer<typeof changePasswordInputSchema>;
