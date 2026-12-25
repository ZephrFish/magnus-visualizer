import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, expect, test } from 'vitest';
import { AngleSlider } from '../src/AngleSlider';
import { defaultSetup } from '../src/setup';
import { beginGesture, endGesture, travel, useHistory, useStore } from '../src/store';

const drag = (heights: number[]) => {
  beginGesture();
  for (const height of heights) useStore.getState().change({ height });
  endGesture();
};
const height = () => useStore.getState().active.height;

beforeEach(() => {
  useStore.getState().load({ ...defaultSetup, height: 800 });
  useHistory.setState({ past: [], future: [] });
});

test('one drag is one undo step, however many values it passes', () => {
  drag(Array.from({ length: 80 }, (_, i) => 801 + i));
  drag([900, 910]);
  expect(useHistory.getState().past).toHaveLength(2);
  travel('past');
  expect(height()).toBe(880);
  travel('past');
  expect(height()).toBe(800);
  travel('future');
  expect(height()).toBe(880);
});

test('changes outside a drag, and after an undo during one, are recorded separately', () => {
  useStore.getState().change({ height: 810 });
  useStore.getState().change({ height: 820 });
  expect(useHistory.getState().past).toHaveLength(2);
  beginGesture();
  useStore.getState().change({ height: 830 });
  travel('past');
  useStore.getState().change({ height: 840 });
  travel('past');
  expect(height()).toBe(820);
});

test('the label names the slider, not the readout', () => {
  const markup = renderToStaticMarkup(<AngleSlider label="Screen tilt" suffix="°" min={-20} max={20} value={5} onChange={() => {}} />);
  const id = markup.match(/<label for="([^"]+)">Screen tilt<\/label>/)?.[1];
  expect(id).toBeTruthy();
  expect(markup).toContain(`<input id="${id}" type="range"`);
  expect(markup).toContain('aria-valuetext="5°"');
});
