/**
 * Structural subset of lil-gui used by the scene classes.
 *
 * Keeping it structural lets tests pass a stub, and lets `@ts-nocheck` classes
 * be typed without importing lil-gui's full generics.
 */
export interface Controller {
  onChange(callback: (value: never) => void): Controller;
  listen(): Controller;
  step(value: number): Controller;
  name(label: string): Controller;
  min(value: number): Controller;
  max(value: number): Controller;
}

export interface Folder {
  add(object: object, property: string, min?: number, max?: number): Controller;
  /** lil-gui accepts an options array or a label→value object for enums. */
  add(object: object, property: string, options: readonly (string | number)[] | object): Controller;
  addColor(helper: { color: string }, property: string): Controller;
  addFolder(name: string): Folder;
  open(): Folder;
  close(): Folder;
}

export interface GuiLike {
  add(object: object, property: string): Controller;
  addFolder(name: string): Folder;
  readonly domElement?: HTMLElement;
  controllersRecursive?(): Array<{ updateDisplay(): unknown }>;
  open(): GuiLike;
}
