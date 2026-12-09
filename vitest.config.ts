import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vitest/config';

import { glslifyLoaderShim } from './tests/tools/glslifyPlugin.ts';

const configDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [glslifyLoaderShim()],

  resolve: {
    alias: {
      '@': path.resolve(configDir, 'src/ts'),
      // Same single-instance guarantee as webpack.config.cjs
      three$: path.resolve(configDir, 'node_modules/three/build/three.module.js'),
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
        // Dead code kept for reference (see the inventory in AGENTS.md). It is
        // not imported by the shipped bundle, so counting it only hides the
        // coverage of the live modules.
        'src/ts/main/mainVR.ts',
        'src/ts/main/mainWagner.ts',
        'src/ts/views/AbstractVRApplication.ts',
        'src/ts/scene/PlanetEarth.ts',
        'src/ts/scene/SimplePlanet.ts',
        'src/ts/scene/SimpleNebula.ts',
        'src/ts/scene/SkyBox.ts',
        'src/ts/scene/SkyStars.ts',
        'src/ts/scene/SpinningBox.ts',
        'src/ts/scene/CityLights.ts',
        'src/ts/scene/CloudShadow.ts',
        'src/ts/scene/Water.ts',
        'src/ts/tools/StarEnvMap.ts',
        'src/ts/utils/loadTexture.ts',
      ],
      // Ratchet only upwards; see tests/README.md for the policy.
      thresholds: {
        statements: 96,
        branches: 85,
        functions: 90,
        lines: 96,
      },
    },
  },
});
