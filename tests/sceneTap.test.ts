import { expect, it, vi } from 'vitest';
import { listenForSceneTap } from '../src/sceneTap';

function scene() {
  const events = new EventTarget();
  const canvas = { parentElement: events } as HTMLCanvasElement;
  const callback = vi.fn();
  const dispose = listenForSceneTap(canvas, callback);
  function send(type: string, x = 10, pointerId = 1) {
    const event = Object.assign(new Event(type), {
      button: 0, isPrimary: pointerId === 1, clientX: x, clientY: 20, pointerId,
    });
    Object.defineProperty(event, 'target', { value: canvas });
    events.dispatchEvent(event);
  }
  return { send, callback, dispose };
}

it('selects on the first tap without needing a previous drag', () => {
  const { send, callback, dispose } = scene();
  send('pointerdown');
  send('pointerup', 11);
  expect(callback).toHaveBeenCalledOnce();
  dispose();
  send('pointerdown');
  send('pointerup');
  expect(callback).toHaveBeenCalledOnce();
});

it('ignores drags returning to their origin, canceled gestures and two-finger swivels', () => {
  const { send, callback } = scene();
  send('pointerdown');
  send('pointermove', 13);
  send('pointerup');
  send('pointerdown');
  send('pointercancel');
  send('pointerup');
  send('pointerdown');
  send('pointerdown', 10, 2);
  send('pointerup');
  expect(callback).not.toHaveBeenCalled();
});
