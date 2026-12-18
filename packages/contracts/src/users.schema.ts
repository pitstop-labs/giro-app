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

export const emailSchema = z
  .string()
  .trim()
  .max(255, "O e-mail deve ter no máximo 255 caracteres")
  .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Informe um e-mail válido")
  .transform((value) => value.toLowerCase());

export const registerInputSchema = z.object({
  email: emailSchema,
  password: z.string().min(15).max(128),
  name: z.string().min(1).max(255).trim(),
});

export type RegisterInput = z.infer<typeof registerInputSchema>;

export const passwordSchema = z
  .string()
  .min(8, "A senha deve ter pelo menos 8 caracteres")
  .max(128, "A senha deve ter no máximo 128 caracteres")
  .regex(/[A-Z]/, "A senha deve conter uma letra maiúscula")
  .regex(/[0-9]/, "A senha deve conter um número")
  .regex(/[^a-zA-Z0-9\s]/, "A senha deve conter um caractere especial");

export const changePasswordInputSchema = z.object({
  currentPassword: passwordSchema,
  newPassword: passwordSchema,
});

export type ChangePasswordInput = z.infer<typeof changePasswordInputSchema>;
