import LoadingBar from '../ui/LoadingBar';

export type QueueAction = () => void;
export type QueueCallback = () => void;

/**
 * Serialises GPU work that must not run inside a single animation frame.
 *
 * Texture bakes are pushed as actions and drained one per frame, so the page
 * keeps painting while six cube faces are rendered. Callbacks run once the
 * action list is empty, and may enqueue further work (dependent bakes do this).
 */
export default class RenderQueue {
  actions: QueueAction[] = [];
  callbacks: QueueCallback[] = [];
  totalActions = 0;
  startFrame = false;
  lastTime = 0;
  skipFrame = false;

  readonly loadingBar: LoadingBar;

  constructor(onProgress?: (progress: number) => void) {
    this.loadingBar = new LoadingBar();
    this.onProgress = onProgress;
  }

  private onProgress?: (progress: number) => void;

  start(): void {
    this.startFrame = true;
    this.lastTime = Date.now();
    this.loadingBar.show();
  }

  /** Signals that the current generation pass is done enqueueing work. */
  finish(): void {
    this.addCallback(() => {
      // Intentionally empty: marks the end of a pass.
    });
  }

  update(): void {
    if (!this.startFrame) {
      if (this.actions.length > 0) {
        this.doNextAction();
      } else {
        this.checkCallbacks();
      }
    } else {
      this.startFrame = false;
      this.totalActions = this.actions.length;
    }
  }

  private doNextAction(): void {
    const now = Date.now();
    this.lastTime = now;

    const action = this.actions.shift();
    if (action) action();

    const remaining = this.actions.length / (this.totalActions || 1);
    this.reportProgress(1 - remaining);
  }

  addAction(action: QueueAction): void {
    this.actions.push(action);
  }

  addCallback(callback: QueueCallback): void {
    this.callbacks.push(callback);
  }

  private checkCallbacks(): void {
    if (this.callbacks.length > 0) {
      this.executeCallbacks();
    }
  }

  private executeCallbacks(): void {
    const callbacks = this.callbacks;
    this.callbacks = [];
    for (const callback of callbacks) callback();
    this.loadingBar.hide();
  }

  private reportProgress(progress: number): void {
    this.loadingBar.update(progress);
    this.onProgress?.(progress);
  }
}
