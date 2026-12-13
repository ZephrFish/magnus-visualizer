import { describe, expect, it } from 'vitest';
import { contacts, withPose } from '../src/contact';
import { alignMonitors } from '../src/monitorAlignment';
import { screenBounds } from '../src/monitorSnap';
import { makeLayout, screenRig } from '../src/monitors';
import { defaultSetup } from '../src/setup';

describe('Explicit monitor alignment', () => {
  it('moves only the selected monitor and preserves its spacing, depth, and head angles', () => {
    const layout = makeLayout('dual');
    const initial = layout.screens[1].pose;
    const monitors = withPose(layout, 1, { ...initial, lift: initial.lift + 8, baseYaw: initial.baseYaw + 7 });
    const setup = { ...defaultSetup, monitors };
    expect(contacts(setup)).toEqual([]);
    const before = screenRig(monitors, 1, setup.deskId).vesa;
    const result = alignMonitors(setup, 1, 0, 'top');
    expect(result?.hit).toBeUndefined();
    expect(result?.monitors).toBeDefined();
    const aligned = result!.monitors;
    expect(aligned.screens[0]).toBe(monitors.screens[0]);
    const after = screenRig(aligned, 1, setup.deskId).vesa;
    expect(after[0]).toBeCloseTo(before[0], 0);
    expect(after[2]).toBeCloseTo(before[2], 0);
    const bounds = aligned.screens.map((screen, index) =>
      screenBounds(screen, screen.pose, screenRig(aligned, index, setup.deskId).vesa));
    expect(bounds[1].y[2]).toBeCloseTo(bounds[0].y[2], 0);
    expect(aligned.screens[1].pose).toMatchObject({ yaw: initial.yaw, tilt: initial.tilt, roll: initial.roll });
  });

  it('keeps the layout unchanged when a command would move one monitor into another', () => {
    const setup = { ...defaultSetup, monitors: makeLayout('dual') };
    const result = alignMonitors(setup, 1, 0, 'stack');
    expect(result?.hit || !result).toBeTruthy();
    if (result) expect(result.monitors).toBe(setup.monitors);
  });
});
