import { describe, expect, it } from 'vitest';
import { adjustMonitor, angleRange } from '../src/monitorTools';
import { makeLayout } from '../src/monitors';
import { sharedSetup, shareHash } from '../src/sharing/links';
import { useStore } from '../src/store';
import { defaultSetup, readLibrary } from '../src/setup';
import { contacts } from '../src/contact';

describe('Monitor toolbar', () => {
  it.each(['dual', 'stacked', 'quad'] as const)('adjusts and restores one %s screen', preset => {
    const monitors = makeLayout(preset);
    const setup = { ...defaultSetup, monitors };
    const next = adjustMonitor(setup, 1, 'aim', 4).monitors;
    expect(next.screens[1].pose.yaw).toBeCloseTo(4);
    expect(next.screens[0]).toEqual(monitors.screens[0]);
    const reset = adjustMonitor({ ...setup, monitors: next }, 1).monitors;
    expect(reset).toEqual(monitors);
  });

  it('retains an adjustment after reload, sharing and cloning', () => {
    const setup = { ...defaultSetup, monitors: makeLayout('dual') };
    const { monitors } = adjustMonitor(setup, 0, 'aim', 15);
    const active = { ...setup, monitors };
    const reloaded = readLibrary(JSON.stringify({ active, named: [] })).active;
    expect(reloaded.monitors).toEqual(monitors);
    const shared = sharedSetup(shareHash(reloaded))!;
    expect(shared.monitors).toEqual(monitors);
    useStore.getState().load(shared, 'clone');
    expect(useStore.getState().active.monitors).toEqual(monitors);
  });

  it('uses the heavy arm tilt stops for typed angles', () => {
    const setup = { ...defaultSetup, monitors: makeLayout('single', 'heavy') };
    expect(angleRange(setup, 0, 'tilt')).toEqual({ min: -20, max: 20 });
    expect(adjustMonitor(setup, 0, 'tilt', 85).monitors.screens[0].pose.tilt).toBeLessThanOrEqual(20);
  });

  it('stops rotation before cutting through a neighbor', () => {
    const setup = { ...defaultSetup, monitors: makeLayout('dual', 'single', 'separate') };
    const { monitors, hit } = adjustMonitor(setup, 0, 'rotate', 90);
    expect(hit).toBeDefined();
    expect(contacts({ ...setup, monitors })).toEqual([]);
    expect(monitors.screens[1]).toEqual(setup.monitors.screens[1]);
  });
});
