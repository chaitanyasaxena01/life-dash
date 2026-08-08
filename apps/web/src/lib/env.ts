import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  AUTH_SECRET: z.string().min(1).optional(),
  AUTH_URL: z.string().url().optional(),
  GITHUB_CLIENT_ID: z.string().optional(),
  GITHUB_CLIENT_SECRET: z.string().optional(),
  OPENAI_API_KEY: z.string().optional(),
  DEV_BYPASS_AUTH: z.string().optional(),
  NODE_ENV: z.enum(["development", "production", "test"]).optional(),
});

export type ServerEnv = z.infer<typeof envSchema>;

let cached: ServerEnv | null = null;

export function getEnv(): ServerEnv {
  if (cached) return cached;
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    console.warn(
      "Env validation warnings:",
      parsed.error.flatten().fieldErrors
    );
    // Soft-fail for partial local setup; required fields checked at use sites
    cached = process.env as unknown as ServerEnv;
    return cached;
  }
  cached = parsed.data;
  return cached;
}

export function hasGitHubOAuth(): boolean {
  const env = getEnv();
  return Boolean(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET);
}

export function hasOpenAI(): boolean {
  return Boolean(getEnv().OPENAI_API_KEY);
}

export function isDevBypassAuth(): boolean {
  return (
    process.env.NODE_ENV === "development" &&
    process.env.DEV_BYPASS_AUTH === "true"
  );
}
