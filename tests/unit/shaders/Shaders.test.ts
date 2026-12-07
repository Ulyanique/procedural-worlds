/**
 * Shader build gate.
 *
 * Every GLSL source under `src/ts/shaders` is compiled through glslify with the
 * same `#pragma glslify` resolution rules webpack uses. This catches broken
 * imports and missing exports without needing a GPU.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

import glslify from 'glslify';
import { describe, expect, it } from 'vitest';

const SHADER_DIR = path.resolve(__dirname, '../../../src/ts/shaders');

function collectShaders(dir: string): string[] {
  const entries = readdirSync(dir);
  const files: string[] = [];

  for (const entry of entries) {
    const fullPath = path.join(dir, entry);
    if (statSync(fullPath).isDirectory()) {
      files.push(...collectShaders(fullPath));
    } else if (/\.(frag|vert|glsl)$/.test(entry)) {
      files.push(fullPath);
    }
  }

  return files.sort();
}

const shaders = collectShaders(SHADER_DIR);

describe('GLSL sources', () => {
  it('finds the shader inventory', () => {
    expect(shaders.length).toBeGreaterThan(30);
  });

  describe.each(shaders.map((file) => [path.relative(SHADER_DIR, file), file]))('%s', (name, file) => {
    const source = readFileSync(file, 'utf8');

    it('resolves all glslify imports', () => {
      expect(() => glslify(source, { basedir: path.dirname(file) })).not.toThrow();
    });

    it('declares a main entry point', () => {
      const isPartial = !/\.(frag|vert)$/.test(name);
      if (isPartial) return;
      expect(source).toMatch(/void\s+main\s*\(/);
    });

    it('has no leftover glslify pragmas after compilation', () => {
      const compiled = glslify(source, { basedir: path.dirname(file) });
      expect(compiled).not.toMatch(/#pragma\s+glslify/);
    });
  });
});
