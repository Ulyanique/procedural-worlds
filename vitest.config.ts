import path from 'node:path';

import { defineConfig } from 'vitest/config';

import { glslifyLoaderShim } from './tests/tools/glslifyPlugin';

export default defineConfig({
  plugins: [glslifyLoaderShim()],

  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src/ts'),
      // Same single-instance guarantee as webpack.config.js
      'three$': path.resolve(__dirname, 'node_modules/three/build/three.module.js'),
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['tests/setup/index.ts'],
    include: ['tests/**/*.test.ts'],
    restoreMocks: true,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      reportsDirectory: 'coverage',
      include: ['src/ts/**/*.ts'],
      exclude: [
        'src/ts/**/*.d.ts',
        // Legacy entry points that are not part of the shipped bundle (see AGENTS.md).
        'src/ts/main/mainVR.ts',
        'src/ts/main/mainWagner.ts',
        'src/ts/views/AbstractVRApplication.ts',
      ],
      // Ratchet only upwards; see tests/README.md for the policy.
      thresholds: {
        statements: 60,
        branches: 40,
        functions: 45,
        lines: 60,
      },
    },
  },
});
