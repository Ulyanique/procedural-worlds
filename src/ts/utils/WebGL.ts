/**
 * WebGL capability probe and the fallback message shown when it is missing.
 */
const WebGL = {
  isWebGLAvailable(): boolean {
    try {
      const canvas = document.createElement('canvas');
      return !!(
        window.WebGLRenderingContext &&
        (canvas.getContext('webgl') || canvas.getContext('experimental-webgl'))
      );
    } catch {
      return false;
    }
  },

  isWebGL2Available(): boolean {
    try {
      const canvas = document.createElement('canvas');
      return !!(window.WebGL2RenderingContext && canvas.getContext('webgl2'));
    } catch {
      return false;
    }
  },

  getWebGLErrorMessage(): HTMLElement {
    return WebGL.getErrorMessage(1);
  },

  getWebGL2ErrorMessage(): HTMLElement {
    return WebGL.getErrorMessage(2);
  },

  getErrorMessage(version: 1 | 2): HTMLElement {
    const names = { 1: 'WebGL', 2: 'WebGL 2' } as const;
    const contexts = {
      1: window.WebGLRenderingContext,
      2: window.WebGL2RenderingContext,
    } as const;

    let message =
      'Your $0 does not seem to support <a href="http://khronos.org/webgl/wiki/Getting_a_WebGL_Implementation" style="color:#000">$1</a>';

    const element = document.createElement('div');
    element.id = 'webglmessage';
    element.style.fontFamily = 'monospace';
    element.style.fontSize = '13px';
    element.style.fontWeight = 'normal';
    element.style.textAlign = 'center';
    element.style.background = '#fff';
    element.style.color = '#000';
    element.style.padding = '1.5em';
    element.style.width = '400px';
    element.style.margin = '5em auto 0';

    message = message.replace('$0', contexts[version] ? 'graphics card' : 'browser');
    message = message.replace('$1', names[version]);
    element.innerHTML = message;
    return element;
  },
};

export default WebGL;
