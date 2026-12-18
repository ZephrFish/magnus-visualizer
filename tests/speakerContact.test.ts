import { expect, test } from 'vitest';
import { checkChange, contacts, guardMonitors } from '../src/contact';
import { defaultSetup } from '../src/setup';
import { makeLayout } from '../src/monitors';

test.each([
  ['dual', -35, 'left'],
  ['superwide', 35, 'right'],
] as const)('stops a %s screen before it swings through a speaker', (preset, yaw, side) => {
  const model = { ...defaultSetup, monitors: makeLayout(preset), speakerStands: true as const };
  const goal = structuredClone(model.monitors);
  goal.screens[0].pose.yaw = yaw;
  expect(contacts(model)).toEqual([]);
  expect(contacts({ ...model, monitors: goal })).toContainEqual(
    expect.objectContaining({ first: 'monitor 1', second: side + ' speaker' }),
  );

  const result = guardMonitors(model, goal, true);
  expect(result.hit?.second).toContain(side + ' speaker');
  expect(Math.abs(result.monitors.screens[0].pose.yaw)).toBeGreaterThan(0);
  expect(contacts({ ...model, monitors: result.monitors })).toEqual([]);
  expect(guardMonitors({ ...model, speakerStands: undefined }, goal, true).hit).toBeUndefined();
});

test('rejects adding stands through an existing monitor arm', () => {
  const model = { ...defaultSetup, monitors: makeLayout('triple') };
  const hit = checkChange(model, { ...model, speakerStands: true });
  expect(hit?.first).toContain('arm');
  expect(hit?.second).toContain('speaker');
});
