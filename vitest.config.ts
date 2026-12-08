import { defineConfig } from 'vitest/config'
import tsconfigPaths from 'vite-tsconfig-paths'

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    environment: 'node',
    include: [
      'src/**/__tests__/**/*.test.{ts,tsx}',
      'tests/unit/**/*.test.{ts,tsx}',
      'tests/components/**/*.test.{ts,tsx}',
      'tests/security/**/*.test.{ts,tsx}',
      'tests/integration/**/*.test.{ts,tsx}',
    ],
    exclude: [
      'node_modules/**',
      '.next/**',
      'tests/*.test.mjs',
      'tests/staging/**',
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary', 'html'],
      include: [
        'src/lib/auth/**/*.ts',
        'src/lib/utils/**/*.ts',
        'src/lib/quote-state-machine.ts',
        'src/lib/catalog/filter-utils.ts',
        'src/lib/media/upload-session.ts',
      ],
      exclude: ['**/*.test.ts', '**/__tests__/**'],
    },
  },
})
