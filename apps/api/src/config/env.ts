import { z } from "zod";

export const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "production", "test"]),
    PORT: z.coerce.number().int().positive().default(3000),
    HOST: z.string().default("0.0.0.0"),

    DATABASE_URL: z.string().url(),
    REDIS_URL: z.string().url(),

    JWT_ACCESS_SECRET: z.string().min(32),
    JWT_REFRESH_SECRET: z.string().min(32),
    JWT_ACCESS_TTL: z.string().default("15m"),
    JWT_REFRESH_TTL_DAYS: z.coerce.number().int().positive().default(7),
    AUTH_LOGIN_IDENTIFIER_MAX: z.coerce.number().int().positive().default(5),
    AUTH_LOGIN_IDENTIFIER_WINDOW_MS: z.coerce.number().int().positive().default(900_000),
    GOOGLE_OAUTH_CLIENT_IDS: z
      .string()
      .optional()
      .transform(
        (value) =>
          value
            ?.split(",")
            .map((id) => id.trim())
            .filter(Boolean) ?? [],
      ),

    MAILGUN_API_KEY: z.string().min(1).optional(),
    MAILGUN_DOMAIN: z
      .string()
      .regex(/^(?=.{1,253}$)[a-zA-Z0-9](?:[a-zA-Z0-9.-]*[a-zA-Z0-9])?$/)
      .optional(),
    MAILGUN_FROM: z
      .string()
      .min(3)
      .max(320)
      .regex(/^[^\r\n]+$/)
      .optional(),
    MAILGUN_REGION: z.enum(["us", "eu", "au"]).default("us"),

    CORS_ORIGIN: z.string().url().default("http://localhost:5173"),

    SESSION_CLEANUP_CRON: z.string().default("0 3 * * *"),

    LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace"]).default("info"),
  })
  .superRefine((env, ctx) => {
    const mailgun = [env.MAILGUN_API_KEY, env.MAILGUN_DOMAIN, env.MAILGUN_FROM];
    if (mailgun.some(Boolean) && !mailgun.every(Boolean)) {
      ctx.addIssue({
        code: "custom",
        path: ["MAILGUN_API_KEY"],
        message: "Mailgun configuration must be complete",
      });
    }
    if (env.NODE_ENV === "production") {
      if (!env.CORS_ORIGIN.startsWith("https://")) {
        ctx.addIssue({
          code: "custom",
          path: ["CORS_ORIGIN"],
          message: "Production origin must use HTTPS",
        });
      }
      if (
        [env.JWT_ACCESS_SECRET, env.JWT_REFRESH_SECRET].some((secret) =>
          /^(change-me|placeholder|test(?:[-_]|$))/i.test(secret),
        )
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["JWT_ACCESS_SECRET"],
          message: "Production secrets must not use placeholders",
        });
      }
    }
  });

export type Env = z.infer<typeof envSchema>;

let _env: Env | null = null;

export function loadEnv(): Env {
  if (_env) return _env;
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const errors = parsed.error.flatten().fieldErrors;
    console.error("Invalid environment variables:", JSON.stringify(errors, null, 2));
    process.exit(1);
  }
  _env = parsed.data;
  return _env;
}

export function getEnv(): Env {
  if (!_env) return loadEnv();
  return _env;
}
