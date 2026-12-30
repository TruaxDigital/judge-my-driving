import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const path = (p) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  resolve: {
    alias: [
      { find: '@', replacement: path('./src') },
      // Backend functions import from npm: at runtime. Tests swap in fakes.
      { find: /^npm:@base44\/sdk@.*$/, replacement: path('./tests/fakes.js') },
      { find: /^npm:stripe@.*$/, replacement: path('./tests/fakes.js') },
    ],
  },
  test: { include: ['tests/**/*.test.js'] },
});
