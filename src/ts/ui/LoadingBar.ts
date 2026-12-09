/**
 * The "Rendering <progressbar>" overlay shown while a world is baked.
 *
 * Owns its DOM; `RenderQueue` drives it. Kept DOM-only so it stays unit
 * testable under jsdom.
 */
export default class LoadingBar {
  private readonly base: HTMLDivElement;
  private bar: HTMLElement | null = null;

  constructor(private readonly document: Document = globalThis.document) {
    this.base = this.document.createElement('div');
    this.base.id = 'loadingBarHolder';
    this.base.innerHTML = 'Rendering</br><div id="loadingBarBase"><div id="loadingBar"></div></div>';
  }

  update(progress: number): void {
    this.bar = this.document.getElementById('loadingBar');
    if (this.bar) {
      this.bar.style.width = `${progress * 100}%`;
    }
  }

  show(): void {
    this.document.body.appendChild(this.base);
    this.bar = this.document.getElementById('loadingBar');
    if (this.bar) {
      this.bar.style.width = '0%';
    }
  }

  hide(): void {
    if (this.base.parentNode) {
      this.base.parentNode.removeChild(this.base);
    }
  }

  get visible(): boolean {
    return this.base.parentNode !== null;
  }
}
