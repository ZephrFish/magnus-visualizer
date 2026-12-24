import { describe, expect, it } from 'vitest';
import { resetMonitor, tiltPose } from '../src/monitorTools';
import { makeLayout } from '../src/monitors';
import { sharedSetup, shareHash } from '../src/sharing/links';
import { useStore } from '../src/store';
import { defaultSetup, readLibrary } from '../src/setup';
import { withPose } from '../src/contact';

describe('Monitor toolbar', () => {
  it.each(['dual', 'stacked', 'quad'] as const)('adjusts and restores one %s screen', preset => {
    const monitors = makeLayout(preset);
    const setup = { ...defaultSetup, monitors };
    const next = withPose(monitors, 1, { ...monitors.screens[1].pose, yaw: 4 });
    expect(next.screens[1].pose.yaw).toBeCloseTo(4);
    expect(next.screens[0]).toEqual(monitors.screens[0]);
    const reset = resetMonitor({ ...setup, monitors: next }, 1).monitors;
    expect(reset).toEqual(monitors);
  });

  it('retains an adjustment after reload, sharing and cloning', () => {
    const setup = { ...defaultSetup, monitors: makeLayout('dual') };
    const monitors = withPose(setup.monitors, 0, tiltPose(setup.monitors.screens[0].pose, 'dual', -20));
    const active = { ...setup, monitors };
    const reloaded = readLibrary(JSON.stringify({ active, named: [] })).active;
    expect(reloaded.monitors).toEqual(monitors);
    const shared = sharedSetup(shareHash(reloaded))!;
    expect(shared.monitors).toEqual(monitors);
    useStore.getState().load(shared, 'clone');
    expect(useStore.getState().active.monitors).toEqual(monitors);
  });

  it('limits a vertical drag to the heavy arm tilt stops', () => {
    const { pose } = makeLayout('single', 'heavy').screens[0];
    expect(tiltPose(pose, 'heavy', -100)).toEqual({ ...pose, tilt: 20 });
    expect(tiltPose(pose, 'heavy', 100)).toEqual({ ...pose, tilt: -20 });
  });

  it('keeps an unchanged reset out of the undo history', () => {
    const monitors = makeLayout('dual');
    expect(resetMonitor({ ...defaultSetup, monitors }, 0).monitors).toBe(monitors);
  });
});
