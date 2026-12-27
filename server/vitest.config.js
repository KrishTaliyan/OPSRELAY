import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.js'],
    globalSetup: './tests/support/globalSetup.js',
    // The first run downloads a MongoDB binary.
    hookTimeout: 180_000,
    testTimeout: 20_000,
    // Tests run against in-memory databases only. env.js ignores .env when NODE_ENV is "test".
    env: {
      NODE_ENV: 'test',
      MONGODB_URI: 'mongodb://unused.invalid/test',
      JWT_SECRET: 'test-secret-that-is-long-enough-for-validation',
      LOGIN_RATE_LIMIT_MAX: '5',
      ALLOW_SIGNUP: 'true',
      DEMO_PASSWORD: 'demo-password',
    },
  },
});
