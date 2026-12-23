import { describe, expect, it } from 'vitest';
import { deskIds, getDesk } from '../src/catalog';
import { coverGeometry, preview } from '../src/geometry';
import { armPoints, clampGeometry, curveDepth, fitWarnings, makeLayout, mountSpecs, parseMonitorLayout, poses, presetIds,
  screenRig, screenSize, changeSingleMount, changeDualMount, changeMonitorSize } from '../src/monitors';
import { dragArmPose, dragMonitorPose } from '../src/armDragPose';
import { contacts, guardMonitors, withPose } from '../src/contact';
import { defaultSetup, parseSetup } from '../src/setup';

describe('M2 layout presets', () => {
  it.each(presetIds)('builds and persists %s on every desk without stretching the rigid links', (preset) => {
    const layout = makeLayout(preset);
    expect(parseMonitorLayout(JSON.parse(JSON.stringify(layout)))).toEqual(layout);
    for (const deskId of deskIds) {
      for (const [index] of layout.screens.entries()) {
        const rig = screenRig(layout, index, deskId);
        const mount = mountSpecs[rig.mount];
        const linkLength = (start: number[], end: number[]) => Math.hypot(...start.map((value, axis) => value - end[axis]));
        expect(linkLength(rig.pivot, rig.elbow)).toBeCloseTo(mount.links[0], 8);
        expect(linkLength(rig.elbow, rig.vesa)).toBeCloseTo(mount.links[1], 8);
        expect(linkLength(rig.pivot, rig.vesa)).toBeLessThanOrEqual(mount.reach);
      }
    }
  });

  it('supports the nine starting screen sizes and curved/portrait layouts through independent parameters', () => {
    const screen = makeLayout('superwide').screens[0];
    const { width } = screenSize(screen);
    expect(screen.radius).toBe(1000);
    expect(curveDepth(0, screen.radius)).toBe(0);
    expect(curveDepth(width / 2, screen.radius)).toBeCloseTo(curveDepth(-width / 2, screen.radius));
    expect(screenSize({ ...screen, width: 1185, height: 375 }).height).toBe(375);
    expect(makeLayout('portrait').screens[1].pose.roll).toBe(90);
  });

  it('keeps both rows above the lower mounts and uses the documented connector levels', () => {
    const quad = makeLayout('quad');
    const legs = quad.screens.map((_, i) => screenRig(quad, i, 'magnus-pro'));
    expect(legs.map(({ pivot }) => pivot[1])).toEqual([138, 138, 368, 368]);
    expect(legs[2].vesa[1] - legs[0].vesa[1]).toBeGreaterThan(310);
  });

  it('blocks a mount swap that cannot carry the display', () => {
    const one = makeLayout('superwide');
    expect(fitWarnings({ ...one.screens[0], mass: 12, vesa: 100 }, 'heavy')).toEqual([]);
    const switched = changeSingleMount(one, 'single');
    expect(switched).toBe(one);
    expect(switched.screens[0].diagonal).toBe(49);
    expect(fitWarnings(switched.screens[0], 'single')).toContain('Diagonal exceeds the published 34 in limit.');
  });

  it.each([
    ['single', 0, 24, 34],
    ['dual', 1, 24, 34],
    ['portrait', 1, 24, 34],
    ['triple', 2, 24, 34],
    ['quad', 3, 24, 32],
    ['stacked', 1, 24, 32],
    ['widePortrait', 0, 34, 57],
    ['widePortrait', 1, 24, 34],
    ['superwide', 0, 34, 57],
  ] as const)('enforces %s screen %i limits without modifying neighbors', (preset, i, min, max) => {
    const layout = makeLayout(preset);
    for (const diagonal of [24, 27, 32, 34, 38, 40, 45, 49, 57] as const) {
      const changed = changeMonitorSize(layout, i, diagonal);
      expect(!!changed).toBe(diagonal >= min && diagonal <= max);
      changed?.screens.forEach((s, j) => { if (j !== i) expect(s).toBe(layout.screens[j]); });
    }
  });

  it('ignores legacy monitor weights when switching arms but still checks size', () => {
    const wide = makeLayout('ultrawide');
    wide.screens[0].mass = 12;
    const switched = changeSingleMount(parseMonitorLayout(wide), 'single');
    expect(switched.singleMount).toBe('single');
    expect(switched.screens[0].mass).toBe(12);
    expect(fitWarnings(switched.screens[0], 'single')).toEqual([]);

    const legacy = makeLayout('dual');
    legacy.screens[1] = { ...legacy.screens[1], diagonal: 38, mass: 9 };
    const loaded = parseMonitorLayout(legacy);
    expect(changeDualMount(loaded, 'separate')).toBe(loaded);
    const sized = changeMonitorSize(loaded, 1, 27)!;
    expect(changeDualMount(sized, 'separate').dualMount).toBe('separate');
  });

  it('rejects invalid curvature, offset, and pose values in imports', () => {
    const layout = makeLayout('superwide');
    const screen = layout.screens[0];
    for (const override of [{ radius: 100 }, { offsetY: 290 }, { pose: { ...screen.pose, tilt: 45 } }]) {
      expect(() => parseMonitorLayout({ ...layout, screens: [{ ...screen, ...override }] })).toThrow();
    }
  });
});

describe('clamp and file integration', () => {
  it.each(deskIds)('seats the jaws on the fixed top beside the modeled lid gap on %s', (id) => {
    const desk = getDesk(id);
    const edge = desk.coverDepth - desk.depth / 2;
    const lid = coverGeometry(id);
    for (const mount of ['single', 'dual', 'heavy', 'vertical'] as const) {
      const clamp = clampGeometry(mount, edge, desk.thickness);
      expect(clamp.upperContactY - clamp.lowerContactY).toBe(desk.thickness);
      expect(clamp.fixedEdge).toBe(edge);
      const reach = Math.hypot(lid.panelDepth - preview.coverPivotInset, preview.coverThickness - preview.coverPivotDrop);
      const maximumLidFront = -desk.depth / 2 + preview.coverPivotInset + reach;
      expect(maximumLidFront).toBeLessThan(clamp.spineRear);
    }
  });

  it('migrates M1 files and preserves rig pose in M2 exports', () => {
    const { monitors, ...legacy } = defaultSetup;
    expect(parseSetup({ ...legacy, version: 1 })).toEqual(defaultSetup);
    const setup = { ...defaultSetup, monitors: makeLayout('widePortrait'), cover: 70, view: 'mount' };
    expect(parseSetup(JSON.parse(JSON.stringify(setup)))).toEqual(setup);
  });

  it('moves an individual clamp or a shared mount without changing the attached joint angles', () => {
    const independent = makeLayout('triple');
    const shifted = { ...independent, clampShift: 100, clampPositions: { 0: -540 } };
    expect(screenRig(shifted, 0, 'magnus-pro').clampX).toBe(-540);
    expect(screenRig(shifted, 1, 'magnus-pro').clampX).toBe(58);
    expect(screenRig(shifted, 0, 'magnus-pro-compact').clampX).toBe(-540);
    expect(parseMonitorLayout(JSON.parse(JSON.stringify(shifted)))).toEqual(shifted);

    const shared = makeLayout('dual');
    const moved = { ...shared, clampPositions: { 0: 200 } };
    for (const index of [0, 1]) {
      const before = screenRig(shared, index, 'magnus-pro');
      const after = screenRig(moved, index, 'magnus-pro');
      expect(after.clampX).toBe(200);
      expect(after.vesa[0] - before.vesa[0]).toBeCloseTo(200);
      expect(after.vesa.slice(1)).toEqual(before.vesa.slice(1));
    }
    expect(() => parseMonitorLayout({ ...shared, clampPositions: { 1: 100 } })).toThrow();
  });
});

describe('direct arm dragging', () => {
  const layout = makeLayout('single');
  const start = layout.screens[0].pose;
  const { mount, pivot } = screenRig(layout, 0, 'magnus-pro');

  it('moves the lower arm only around its base axis and carries the upper arm along', () => {
    const project = (pose: typeof start) => {
      const { elbow } = armPoints(mount, pivot, pose);
      return [elbow[0], elbow[2]] as const;
    };
    const desired = { ...start, baseYaw: start.baseYaw + 28 };
    const moved = dragArmPose(start, 'lower', project(desired), project);
    expect(moved.baseYaw).toBeCloseTo(desired.baseYaw, 0);
    expect({ ...moved, baseYaw: start.baseYaw }).toEqual(start);
    expect(armPoints(mount, pivot, moved).vesa).not.toEqual(armPoints(mount, pivot, start).vesa);
  });

  it('moves both upper-arm axes while holding the lower link and monitor head angles fixed', () => {
    const project = (pose: typeof start) => {
      const { vesa } = armPoints(mount, pivot, pose);
      return [vesa[0], -vesa[1] - vesa[2] * 0.35] as const;
    };
    const desired = { ...start, elbowYaw: start.elbowYaw - 16, lift: start.lift + 10 };
    const moved = dragArmPose(start, 'upper', project(desired), project);
    expect(moved.elbowYaw).toBeCloseTo(desired.elbowYaw, 0);
    expect(moved.lift).toBeCloseTo(desired.lift, 0);
    expect({ ...moved, elbowYaw: start.elbowYaw, lift: start.lift }).toEqual(start);
    expect(armPoints(mount, pivot, moved).elbow).toEqual(armPoints(mount, pivot, start).elbow);
  });

  it('respects joint stops and leaves an unobservable joint still', () => {
    const nearStops = { ...start, elbowYaw: 150, lift: -15 };
    const moved = dragArmPose(nearStops, 'upper', [900, -900], (pose) => [pose.elbowYaw * 5, pose.lift * 5]);
    expect(moved.elbowYaw).toBe(poses.elbowYaw.max);
    expect(moved.lift).toBe(poses.lift.min);
    expect(dragArmPose(start, 'lower', [900, 0], () => [0, 0])).toEqual(start);
  });

  it('repositions a screen with the arm while preserving its orientation and clamp', () => {
    const initial = { ...start, yaw: -12, tilt: 5, roll: 12 };
    const project = (pose: typeof start) => {
      const { vesa } = armPoints(mount, pivot, pose);
      return [vesa[0] * 0.45, -vesa[1] * 0.45, vesa[2] * 0.6] as const;
    };
    const [x, y, depth] = project(initial);
    const moved = dragMonitorPose(initial, [x + 44, y - 18], depth, project);
    const end = project(moved);
    expect(end[0]).toBeCloseTo(x + 44, 0);
    expect(end[1]).toBeCloseTo(y - 18, 0);
    expect(end[2]).toBeCloseTo(depth, 0);
    expect(moved).toMatchObject({ yaw: initial.yaw, tilt: initial.tilt, roll: initial.roll });
    expect(screenRig(withPose(layout, 0, moved), 0, 'magnus-pro').pivot).toEqual(pivot);
  });

  it('stops a screen drag at the tabletop', () => {
    const project = (pose: typeof start) => {
      const { vesa } = armPoints(mount, pivot, pose);
      return [vesa[0] * 0.35, -vesa[1] * 0.35, vesa[2] * 0.55] as const;
    };
    const [x, y, depth] = project(start);
    const requested = dragMonitorPose(start, [x, y + 140], depth, project);
    const model = { ...defaultSetup, monitors: layout };
    const checked = guardMonitors(model, withPose(layout, 0, requested));
    expect(checked.hit).toMatchObject({ first: 'monitor 1', second: 'desktop' });
    expect(contacts({ ...model, monitors: checked.monitors })).toEqual([]);
  });
});
