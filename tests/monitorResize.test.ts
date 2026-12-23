import { expect, it } from 'vitest';
import { fitMonitorResize } from '../src/monitorResize';
import { contacts, guardMonitors } from '../src/contact';
import { makeLayout, sizeRatios, type MonitorLayout, type ScreenSize } from '../src/monitors';
import { defaultSetup } from '../src/setup';

function resize(layout: MonitorLayout, index: number, diagonal: ScreenSize) {
  const model = { ...defaultSetup, monitors: layout };
  const goal = { ...layout, screens: layout.screens.map((s, i) => i === index ? { ...s, diagonal, ratio: sizeRatios[diagonal] } : s) };
  const monitors = fitMonitorResize(model, goal) ?? guardMonitors(model, goal).monitors;
  expect(monitors.screens[index].diagonal).toBe(diagonal);
  expect(contacts({ ...model, monitors })).toEqual([]);
  return monitors;
}

for (const preset of ['dual', 'triple', 'stacked', 'quad', 'portrait', 'widePortrait'] as const) {
  it.each(['forward', 'reverse'])('resizes ' + preset + ' in %s order without changing orientation', order => {
    const original = makeLayout(preset);
    let layout = original;
    const indices = original.screens.map((_, i) => i);
    if (order === 'reverse') indices.reverse();
    for (const size of [27, 32, 24] as const) {
      for (const i of indices) {
        if (original.screens[i].diagonal >= 34 || layout.screens[i].diagonal === size) continue;
        layout = resize(layout, i, size);
        expect(layout.screens[i].pose.roll).toBe(original.screens[i].pose.roll);
      }
    }
  });
}

it('closes the vertical gap again when a stacked display shrinks', () => {
  const start = makeLayout('stacked');
  const large = resize(start, 1, 32);
  const small = resize(large, 1, 24);
  expect(small.screens[1].pose.lift).toBeLessThan(large.screens[1].pose.lift);
});

it('keeps a manual gap when the larger display already fits', () => {
  const layout = makeLayout('dual', 'single', 'separate');
  layout.clampPositions = { 0: -300, 1: 300 };
  const next = resize(layout, 0, 32);
  expect(next.clampPositions).toEqual(layout.clampPositions);
  expect(next.screens.map(s => s.pose)).toEqual(layout.screens.map(s => s.pose));
});

it('leaves an unreachable quad resize blocked without partial movement', () => {
  const layout = makeLayout('quad');
  const goal = makeLayout('quad');
  goal.screens[0] = { ...goal.screens[0], diagonal: 57, ratio: '32:9' };
  const model = { ...defaultSetup, monitors: layout };
  expect(fitMonitorResize(model, goal)).toBeUndefined();
  expect(guardMonitors(model, goal).monitors).toEqual(makeLayout('quad'));
});

it('resizes the ultrawide beside a portrait screen', () => {
  resize(makeLayout('widePortrait'), 0, 38);
});
