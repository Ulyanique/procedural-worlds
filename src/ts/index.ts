import '../scss/index.scss';
import { getParameterByName } from './core/UrlState';
import Main from './main/main';
import WEBGL from './utils/WebGL';

/**
 * Boots the renderer once the DOM is ready.
 *
 * WebGL is probed first so unsupported browsers get a readable message instead
 * of an exception from `WebGLRenderer`.
 */
function boot(): void {
  let container = document.getElementById('canvas-container');
  if (!container) {
    container = document.createElement('div');
    container.className = 'container';
    container.id = 'canvas-container';
    document.body.appendChild(container);
  }

  if (!WEBGL.isWebGLAvailable()) {
    container.appendChild(WEBGL.getWebGLErrorMessage());
    return;
  }

  const app = new Main({ container, visualTest: getParameterByName('visualTest') === '1' });
  app.init();
  app.animate();
}

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}
