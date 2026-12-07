/**
 * Vite plugin that shims webpack's inline loader syntax
 * (`!raw-loader!glslify-loader!../shaders/foo.frag`) used throughout `src/ts`.
 *
 * It compiles the shader with glslify at test time, so shader tests fail loudly
 * when a `#pragma glslify` import is broken — the same failure webpack would
 * report during `npm run build`.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

import glslify from 'glslify';
import type { Plugin } from 'vite';

const VIRTUAL_PREFIX = '\0glslify:';
const LOADER_CHAIN = /^(?:.*?-loader!)+(.+)$/;

export function glslifyLoaderShim(): Plugin {
  return {
    name: 'glslify-loader-shim',
    enforce: 'pre',

    resolveId(source, importer) {
      const match = LOADER_CHAIN.exec(source);
      if (!match || !importer) return null;

      const request = match[1];
      const resolved = request.startsWith('.')
        ? path.resolve(path.dirname(importer), request)
        : path.resolve(process.cwd(), request);

      return `${VIRTUAL_PREFIX}${resolved}`;
    },

    load(id) {
      if (!id.startsWith(VIRTUAL_PREFIX)) return null;

      const file = id.slice(VIRTUAL_PREFIX.length);
      const source = readFileSync(file, 'utf8');
      const compiled = glslify(source, { basedir: path.dirname(file) });

      return `export default ${JSON.stringify(compiled)};`;
    },
  };
}
