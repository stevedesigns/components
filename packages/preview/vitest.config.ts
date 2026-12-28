/**
 * vitest.config.ts for packages/preview
 * Uses jsdom for React component tests; stubs react-native with DOM equivalents.
 */
import { defineConfig } from 'vitest/config';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  test: {
    environment: 'jsdom',
    globals: false,
    setupFiles: ['./src/__mocks__/vitest-setup.ts'],
  },
  resolve: {
    alias: {
      'react-native': path.resolve(__dirname, 'src/__mocks__/react-native.ts'),
    },
  },
});
