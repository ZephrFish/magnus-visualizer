import { describe, expect, it } from 'vitest';
import { contacts, withPose } from '../src/contact';
import { alignMonitors, alignmentKey, availableAlignments as checkedAlignments, closestScreen } from '../src/monitorAlignment';
import { screenBounds } from '../src/monitorSnap';
import { makeLayout, monitorIndices, screenFaceDepth, screenRig } from '../src/monitors';
import { defaultSetup } from '../src/setup';

function availableAlignments(...args: Parameters<typeof checkedAlignments>) {
  return checkedAlignments(...args).map(({ index, options }) => ({ index, options: options.map(o => o.key) }));
}

describe('Explicit monitor alignment', () => {
  it('anchors the number at the screen face for different housing depths', () => {
    const [screen] = makeLayout('dual').screens;
    for (const depth of [30, 70]) expect(screenFaceDepth({ ...screen, depth })).toBeCloseTo(depth + 0.8);
  });

  it('keeps badge numbers matched to toolbar slots when a laptop replaces a display', () => {
    const layout = makeLayout('quad');
    expect(monitorIndices(layout)).toEqual([0, 1, 2, 3]);
    layout.screens[1].laptop = true;
    expect(monitorIndices(layout)).toEqual([0, 2, 3]);
  });

  it('reuses checks across camera changes but invalidates them for selection and obstacle changes', () => {
    const setup = { ...defaultSetup, monitors: makeLayout('dual') };
    const key = alignmentKey(setup, 0);
    expect(alignmentKey({ ...setup, view: 'front' }, 0)).toBe(key);
    expect(alignmentKey(setup, 1)).not.toBe(key);
    expect(alignmentKey({ ...setup, cover: 50 }, 0)).not.toBe(key);
    const monitors = withPose(setup.monitors, 0, { ...setup.monitors.screens[0].pose, yaw: 10 });
    expect(alignmentKey({ ...setup, monitors }, 0)).not.toBe(key);
  });

  it('returns the exact validated pose so applying an option needs no second sweep', () => {
    const monitors = makeLayout('dual');
    monitors.screens[0].diagonal = 24;
    const setup = { ...defaultSetup, monitors };
    const [target] = structuredClone(checkedAlignments(setup, 0));
    expect(target.options).toHaveLength(2);
    for (const { key, pose } of target.options) {
      expect(withPose(monitors, 0, pose)).toEqual(alignMonitors(setup, 0, target.index, key)?.monitors);
    }
  });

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

  it.each(['dual', 'stacked', 'quad', 'triple'] as const)('snaps a %s pair with bezel clearance and no overlap', preset => {
    const monitors = makeLayout(preset);
    const setup = { ...defaultSetup, monitors };
    const other = closestScreen(setup, 0, monitors.screens.slice(1).map((_, i) => i + 1));
    const result = alignMonitors(setup, 0, other, 'snap');
    expect(result).toBeDefined();
    expect(result?.hit).toBeUndefined();
    const next = result!.monitors;
    const [a, b] = [0, other].map(i => screenBounds(next.screens[i], next.screens[i].pose,
      screenRig(next, i, setup.deskId).vesa));
    expect(Math.max(b.x[0] - a.x[2], b.y[0] - a.y[2])).toBeCloseTo(4, 1);
    expect(next.screens.slice(1)).toEqual(monitors.screens.slice(1));
    expect(contacts({ ...setup, monitors: next })).toEqual([]);
    expect(alignMonitors({ ...setup, monitors: next }, 0, other, 'snap')?.monitors).toBe(next);
  });

  it('closes a gap in depth as well as height and width', () => {
    const layout = makeLayout('dual');
    const pose = layout.screens[0].pose;
    const monitors = withPose(layout, 0, { ...pose, lift: pose.lift + 8, baseYaw: pose.baseYaw + 7 });
    const setup = { ...defaultSetup, monitors };
    const next = alignMonitors(setup, 0, 1, 'snap')!.monitors;
    const [a, b] = next.screens.map((screen, i) => screenBounds(screen, screen.pose,
      screenRig(next, i, setup.deskId).vesa));
    expect(a.front).toBeCloseTo(b.front);
    expect(a.y[1]).toBeCloseTo(b.y[1]);
    expect(b.x[0] - a.x[2]).toBeCloseTo(4);
  });

  it('matches screen angles without copying the other arm position', () => {
    const layout = makeLayout('dual');
    const pose = layout.screens[0].pose;
    const monitors = withPose(layout, 0, { ...pose, yaw: 15, tilt: 5 });
    const result = alignMonitors({ ...defaultSetup, monitors }, 0, 1, 'angles');
    expect(result?.monitors.screens[0].pose).toEqual(pose);
  });

  it.each(['dual', 'triple', 'stacked', 'quad'] as const)('omits already aligned and blocked targets in %s', preset => {
    const setup = { ...defaultSetup, monitors: makeLayout(preset) };
    expect(availableAlignments(setup, 0)).toEqual([]);
  });

  it('offers one equivalent height correction, then removes it after alignment', () => {
    const layout = makeLayout('dual');
    const pose = layout.screens[1].pose;
    const monitors = withPose(layout, 1, { ...pose, lift: pose.lift + 8 });
    const setup = { ...defaultSetup, monitors };
    expect(availableAlignments(setup, 1)).toEqual([{ index: 0, options: ['middle'] }]);
    const result = alignMonitors(setup, 1, 0, 'middle')!;
    expect(availableAlignments({ ...setup, monitors: result.monitors }, 1)).toEqual([]);
  });

  it('hides angle matching when the path collides despite clear endpoints', () => {
    const layout = makeLayout('triple');
    const monitors = withPose(layout, 0, { ...layout.screens[0].pose, yaw: 10 });
    const setup = { ...defaultSetup, monitors };
    expect(alignMonitors(setup, 0, 1, 'angles')?.hit).toBeDefined();
    expect(availableAlignments(setup, 0)).toEqual([]);
  });

  it('keeps only target screens that can change the selected pose', () => {
    const layout = makeLayout('triple');
    const monitors = withPose(layout, 0, { ...layout.screens[0].pose, yaw: 2 });
    const setup = { ...defaultSetup, monitors };
    expect(availableAlignments(setup, 0)).toEqual([1, 2].map(index => ({ index, options: ['angles'] })));
    expect(availableAlignments(setup, 1)).toEqual([{ index: 0, options: ['angles'] }]);
  });

  it('keeps distinct edge corrections for screens of different sizes', () => {
    const monitors = makeLayout('dual');
    monitors.screens[0].diagonal = 24;
    expect(availableAlignments({ ...defaultSetup, monitors }, 0))
      .toEqual([{ index: 1, options: ['top', 'bottom'] }]);
  });

  it('only offers horizontal centering when a stacked pair is offset', () => {
    const layout = makeLayout('stacked');
    const monitors = withPose(layout, 1, { ...layout.screens[1].pose, baseYaw: layout.screens[1].pose.baseYaw + 5 });
    expect(availableAlignments({ ...defaultSetup, monitors }, 1))
      .toEqual([{ index: 0, options: ['stack'] }]);
  });

  it('keeps the layout unchanged when a command would move one monitor into another', () => {
    const setup = { ...defaultSetup, monitors: makeLayout('dual') };
    const result = alignMonitors(setup, 1, 0, 'stack');
    expect(result?.hit || !result).toBeTruthy();
    if (result) expect(result.monitors).toBe(setup.monitors);
  });
});
