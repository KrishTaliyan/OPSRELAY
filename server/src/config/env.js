import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

export const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

// Tests supply their own environment and must never pick up a developer's real database URI.
if (process.env.NODE_ENV !== 'test') {
  dotenv.config({ path: path.join(ROOT_DIR, '.env'), quiet: true });
}

/** Values that appear in .env.example or are common throwaways. Never acceptable in production. */
const INSECURE_FRAGMENTS = ['dev-only', 'change-me', 'changeme', 'replace-with', 'your-secret'];

export function isInsecureValue(value) {
  const normalized = value.toLowerCase();
  return INSECURE_FRAGMENTS.some((fragment) => normalized.includes(fragment));
}

const minutes = (fallback) => z.coerce.number().int().positive().default(fallback);

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4100),
    MONGODB_URI: z
      .string({ error: 'is required' })
      .regex(/^mongodb(\+srv)?:\/\//, 'must start with mongodb:// or mongodb+srv://'),
    JWT_SECRET: z.string({ error: 'is required' }).min(32, 'must be at least 32 characters'),
    SESSION_HOURS: z.coerce.number().positive().max(168).default(8),
    ALLOWED_ORIGINS: z
      .string()
      .default('')
      .transform((value) =>
        value
          .split(',')
          .map((origin) => origin.trim().replace(/\/$/, ''))
          .filter(Boolean),
      ),
    ALLOW_SIGNUP: z
      .enum(['true', 'false'], { error: 'must be true or false' })
      .default('false')
      .transform((value) => value === 'true'),
    DEMO_PASSWORD: z
      .string()
      .default('')
      .refine((value) => !value || value.length >= 10, 'must be at least 10 characters'),
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),
    LOGIN_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(10),
    SLA_CRITICAL_MINUTES: minutes(30),
    SLA_HIGH_MINUTES: minutes(120),
    SLA_MEDIUM_MINUTES: minutes(480),
    SLA_LOW_MINUTES: minutes(1440),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === 'production' && isInsecureValue(env.JWT_SECRET)) {
      ctx.addIssue({
        code: 'custom',
        path: ['JWT_SECRET'],
        message: 'is a placeholder value; generate a random secret for production',
      });
    }
  });

/** Turns raw environment variables into typed config, or throws one readable error listing every problem. */
export function parseEnv(source) {
  // An empty line such as `PORT=` in a .env file means "not set", not "empty string".
  const provided = Object.fromEntries(Object.entries(source).filter(([, value]) => value !== ''));
  const result = envSchema.safeParse(provided);
  if (!result.success) {
    const problems = result.error.issues.map((issue) => `  - ${issue.path.join('.')} ${issue.message}`);
    throw new Error(
      `Invalid environment configuration:\n${problems.join('\n')}\nCopy .env.example to .env and review the values.`,
    );
  }
  return Object.freeze({ ...result.data, isProduction: result.data.NODE_ENV === 'production' });
}

function loadEnvOrExit() {
  try {
    return parseEnv(process.env);
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}

export const env = loadEnvOrExit();
