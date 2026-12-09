import { beforeEach, describe, expect, it } from 'vitest';

import LoadingBar from '@/ui/LoadingBar';

describe('LoadingBar', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('starts hidden and inserts itself on show()', () => {
    const bar = new LoadingBar();

    expect(bar.visible).toBe(false);
    expect(document.getElementById('loadingBarHolder')).toBeNull();

    bar.show();

    expect(bar.visible).toBe(true);
    expect(document.getElementById('loadingBarHolder')).not.toBeNull();
    expect(document.getElementById('loadingBar')?.style.width).toBe('0%');
  });

  it('writes progress as a percentage', () => {
    const bar = new LoadingBar();
    bar.show();

    bar.update(0.42);

    expect(document.getElementById('loadingBar')?.style.width).toBe('42%');
  });

  it('clamps nothing but tolerates out-of-range values', () => {
    const bar = new LoadingBar();
    bar.show();

    bar.update(1);
    expect(document.getElementById('loadingBar')?.style.width).toBe('100%');
  });

  it('is idempotent when hidden twice', () => {
    const bar = new LoadingBar();
    bar.show();

    bar.hide();
    expect(() => bar.hide()).not.toThrow();
    expect(bar.visible).toBe(false);
    expect(document.getElementById('loadingBarHolder')).toBeNull();
  });

  it('can be shown again after hiding', () => {
    const bar = new LoadingBar();
    bar.show();
    bar.hide();
    bar.show();

    expect(document.querySelectorAll('#loadingBarHolder')).toHaveLength(1);
  });

  it('does not throw when updating before show()', () => {
    const bar = new LoadingBar();

    expect(() => bar.update(0.5)).not.toThrow();
  });
});
