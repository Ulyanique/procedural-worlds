import { beforeEach, describe, expect, it, vi } from 'vitest';

import RenderQueue from '@/core/RenderQueue';

describe('RenderQueue', () => {
  let queue: RenderQueue;
  let loadingBarUpdate: ReturnType<typeof vi.fn>;
  let loadingBarShow: ReturnType<typeof vi.fn>;
  let loadingBarHide: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    queue = new RenderQueue();
    loadingBarUpdate = vi.fn();
    loadingBarShow = vi.fn();
    loadingBarHide = vi.fn();
    Object.assign((queue as unknown as { loadingBar: Record<string, unknown> }).loadingBar, {
      update: loadingBarUpdate,
      show: loadingBarShow,
      hide: loadingBarHide,
    });
  });

  it('drains actions on the first frame and pauses after start()', () => {
    const action = vi.fn();
    queue.addAction(action);

    // A fresh queue is already mid-frame, so the first update drains.
    queue.update();
    expect(action).toHaveBeenCalledTimes(1);

    const afterStart = vi.fn();
    queue.addAction(afterStart);
    queue.start();
    queue.update();
    expect(afterStart).not.toHaveBeenCalled();
    queue.update();
    expect(afterStart).toHaveBeenCalledTimes(1);
  });

  it('runs one action per frame, in FIFO order', () => {
    const order: number[] = [];
    for (const index of [0, 1, 2]) {
      queue.addAction(() => order.push(index));
    }

    queue.start();
    expect(loadingBarShow).toHaveBeenCalledTimes(1);

    for (let frame = 0; frame < 5; frame += 1) {
      queue.update();
    }

    expect(order).toEqual([0, 1, 2]);
  });

  it('reports monotonically increasing progress', () => {
    for (let i = 0; i < 4; i += 1) queue.addAction(() => {});
    queue.start();

    const progress: number[] = [];
    loadingBarUpdate.mockImplementation((value: number) => progress.push(value));

    for (let frame = 0; frame < 6; frame += 1) queue.update();

    expect(progress.length).toBeGreaterThanOrEqual(4);
    for (let i = 1; i < progress.length; i += 1) {
      expect(progress[i]).toBeGreaterThanOrEqual(progress[i - 1]);
    }
    expect(progress[progress.length - 1]).toBeCloseTo(1);
  });

  it('runs callbacks only after the action list is empty', () => {
    const calls: string[] = [];
    queue.addAction(() => calls.push('action'));
    queue.addCallback(() => calls.push('callback'));

    queue.start();
    queue.update(); // starts the frame
    queue.update(); // drains the action

    expect(calls).toEqual(['action']);

    queue.update();
    expect(calls).toEqual(['action', 'callback']);
    expect(loadingBarHide).toHaveBeenCalledTimes(1);
  });

  it('supports callbacks that enqueue follow-up work', () => {
    const calls: string[] = [];
    queue.addCallback(() => {
      calls.push('first');
      queue.addCallback(() => calls.push('second'));
    });

    queue.start();
    queue.update();
    queue.update();
    queue.update();

    expect(calls).toEqual(['first', 'second']);
  });

  it('clears the callback list after executing it', () => {
    queue.addCallback(() => {});
    queue.start();
    queue.update();
    queue.update();

    const internals = queue as unknown as { callbacks: unknown[] };
    expect(internals.callbacks).toHaveLength(0);
  });
});
