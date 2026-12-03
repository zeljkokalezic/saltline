import { defineConfig } from 'vitest/config';

// Separate from vite.config.js so Vitest only runs unit tests, never Playwright specs.
export default defineConfig({
  test: { include: ['tests/unit/**/*.test.js'], environment: 'node' },
});
