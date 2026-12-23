import { describe, expect, it } from 'vitest';
import { deskIds, getDesk } from '../src/catalog';
import { contacts, guardCover, guardMonitors, guardRiser, spaceSeparateArms, spaceSharedArm } from '../src/contact';
import { changeDualMount, changeMountSurface, makeLayout, parseMonitorLayout, screenRig, supportsRiserMount } from '../src/monitors';
import { riserGeometry, riserPlacement, riserSpec } from '../src/riser';
import { fitOnInstalledRiser, fitRiser } from '../src/riserFit';
import { defaultSetup, parseSetup } from '../src/setup';

const riser = { id: riserSpec.id, finish: 'white', x: 0 } as const;

describe('MAGNUS Desk Riser', () => {
  it.each(deskIds)('seats the jaws on the fixed edge and preserves the published dimensions on %s', (deskId) => {
    const desk = getDesk(deskId);
    const shape = riserGeometry(deskId, Infinity);
    expect(shape.x + riserSpec.width / 2).toBe(desk.width / 2);
    expect(shape.edge).toBe(-desk.depth / 2 + desk.coverDepth);
    const [left, right] = shape.clamps;
    expect(right.center - right.column.size[0] / 2 - (left.center + left.column.size[0] / 2)).toBe(560);
    expect(left.column.at[1] - left.column.size[1] / 2).toBe(0);
    expect(left.column.at[2] - left.column.size[2] / 2).toBe(shape.edge);
    const depth = shape.platform.map(([z]) => z);
    expect(Math.max(...depth) - Math.min(...depth)).toBe(294);
    expect(shape.top).toBe(124);
    expect(shape.underside).toBe(102);
    expect(shape.top - Math.min(...left.jaw.map(([, y]) => y))).toBe(154);

    const model = { ...defaultSetup, deskId, riser };
    expect(contacts(model)).toEqual([]);
    expect(guardCover(model, 100)).toEqual({ cover: 100, hit: undefined });
  });

  it.each(deskIds)('fits mixed 32 and 27 inch displays on independent riser arms on %s', deskId => {
    const monitors = changeMountSurface(makeLayout('dual', 'single', 'separate'), 'riser');
    const model = { ...defaultSetup, deskId, riser, monitors };
    for (const index of [0, 1]) {
      const requested = { ...monitors, screens: monitors.screens.map((s, i) =>
        i === index ? { ...s, diagonal: 32 as const } : s) };
      expect(contacts({ ...model, monitors: requested })).not.toEqual([]);
      const fit = fitOnInstalledRiser(model, requested);
      expect(fit?.monitors.screens.map(s => s.diagonal)).toEqual(index ? [27, 32] : [32, 27]);
      expect(fit?.monitors.dualMount).toBe('separate');
      expect(contacts({ ...model, ...fit })).toEqual([]);
      expect(fitRiser({ ...model, monitors: changeMountSurface(requested, undefined) }).placement?.monitors.mountSurface).toBe('riser');
    }
  });

  it('moves a shared Dual mount with the riser and keeps the clamp within the illustrated central area', () => {
    const monitors = changeMountSurface(makeLayout('dual'), 'riser');
    const model = { ...defaultSetup, riser, monitors };
    const result = guardRiser(model, { ...riser, x: 100 });
    expect(result).toEqual({ riser: { ...riser, x: 100 }, hit: undefined });
    const far = { ...monitors, clampPositions: { 0: 900 } };
    const rig = screenRig(far, 0, model.deskId, result.riser);
    expect(rig.clampX + rig.clampWidth / 2).toBe(100 + riserSpec.armZoneHalfWidth);
    expect(rig.surfaceY).toBe(124);
    expect(rig.edge).toBe(riserPlacement(model.deskId, 100).back);
    expect(screenRig(far, 1, model.deskId, result.riser).clampX).toBe(rig.clampX);
    expect(supportsRiserMount(makeLayout('superwide'))).toBe(false);
    expect(supportsRiserMount(makeLayout('stacked'))).toBe(false);
  });

  it.each(deskIds)('opens fully beneath single and dual riser clamps on %s', deskId => {
    for (const layout of [makeLayout('single'), makeLayout('dual'), changeDualMount(makeLayout('dual'), 'separate')]) {
      const model = { ...defaultSetup, deskId, riser, monitors: changeMountSurface(layout, 'riser') };
      expect(guardCover(model, 100)).toEqual({ cover: 100, hit: undefined });
      expect(guardCover({ ...model, cover: 100 }, 0)).toEqual({ cover: 0, hit: undefined });
    }
  });

  it('round-trips the accessory and mount surface and still imports M2 layouts', () => {
    const monitors = makeLayout('single');
    expect(parseSetup({ ...defaultSetup, version: 2, monitors })).toEqual({ ...defaultSetup, monitors });
    const setup = { ...defaultSetup, riser: { ...riser, x: 152.5 }, monitors: changeMountSurface(monitors, 'riser') };
    expect(parseSetup(JSON.parse(JSON.stringify(setup)))).toEqual(setup);
    expect(() => parseSetup({ ...setup, riser: undefined })).toThrow();
    expect(() => parseSetup({ ...setup, riser: { ...riser, x: -900 } })).toThrow();
    expect(() => parseSetup({ ...setup, monitors: { ...makeLayout('stacked'), mountSurface: 'riser' } })).toThrow();
  });

  it('resets a custom monitor pose, mounts it on the riser and keeps the maximum clear lid opening', () => {
    const fresh = makeLayout('single');
    const screen = { ...fresh.screens[0], width: 620, mass: 5, pose: { ...fresh.screens[0].pose, yaw: -24 } };
    const model = { ...defaultSetup, deskId: 'magnus-pro-xl' as const, cover: 100, monitors: { ...fresh, screens: [screen] } };
    expect(contacts({ ...model, riser })).toContainEqual(expect.objectContaining({
      first: 'arm 1 lower link', second: 'desk riser',
    }));

    const fitted = fitRiser(model, 'white');
    expect(fitted.resetMonitors).toBe(true);
    const placement = fitted.placement!;
    expect(placement.riser).toEqual(riser);
    expect(placement.monitors.mountSurface).toBe('riser');
    expect(placement.monitors.screens).toEqual([{ ...screen, pose: fresh.screens[0].pose }]);
    expect(placement.cover).toBe(100);
    expect(contacts({ ...model, ...placement })).toEqual([]);
    expect(guardCover({ ...model, ...placement }, 100).cover).toBe(placement.cover);
  });

  it('repositions a Heavy Duty arm on the fixed desktop while preserving its hardware and monitor', () => {
    const model = { ...defaultSetup, deskId: 'magnus-pro-compact' as const, monitors: makeLayout('superwide') };
    const { placement } = fitRiser(model, 'black');
    expect(placement?.monitors.singleMount).toBe('heavy');
    expect(placement?.monitors.mountSurface).toBeUndefined();
    expect(placement?.monitors.screens).toEqual(model.monitors.screens);
    expect(placement && contacts({ ...model, ...placement })).toEqual([]);
  });

  it('returns the obstruction if the available preview positions do not fit the current layout', () => {
    const model = { ...defaultSetup, deskId: 'magnus-pro-compact' as const, monitors: makeLayout('triple') };
    const fitted = fitRiser(model, 'black');
    expect(fitted.placement).toBeUndefined();
    expect(fitted.hit?.second).toBe('desk riser');
    expect(model.monitors.screens).toHaveLength(3);
  });

  it.each(['dual', 'portrait'] as const)('fits two Single arms for the %s preset on all four sizes', (preset) => {
    const separate = changeDualMount(makeLayout(preset), 'separate');
    expect(parseMonitorLayout(JSON.parse(JSON.stringify(separate)))).toEqual(separate);
    for (const deskId of deskIds) {
      const model = { ...defaultSetup, deskId, monitors: separate };
      expect(contacts(model)).toEqual([]);
      const fitted = fitRiser(model, 'white').placement!;
      expect(fitted.monitors.dualMount).toBe('separate');
      expect(fitted.monitors.mountSurface).toBe('riser');
      const rigs = fitted.monitors.screens.map((_, index) => screenRig(fitted.monitors, index, deskId, fitted.riser));
      expect(rigs.map(({ key, mount }) => [key, mount])).toEqual([[0, 'single'], [1, 'single']]);
      for (const { clampX, clampWidth, origin } of rigs) {
        expect(Math.abs(clampX - origin) + clampWidth / 2).toBeLessThanOrEqual(riserSpec.armZoneHalfWidth);
      }
      expect(contacts({ ...model, ...fitted })).toEqual([]);
    }
  });

  it.each(deskIds)('spaces separate clamps for a 27 and 32 inch pair on %s', (deskId) => {
    const monitors = makeLayout('dual', 'single', 'separate');
    const model = { ...defaultSetup, deskId, monitors };
    const goal = makeLayout('dual', 'single', 'separate');
    goal.screens[1].diagonal = 32;
    expect(guardMonitors(model, goal).hit).toBeDefined();
    const fitted = spaceSeparateArms(model, goal)!;
    expect(fitted.screens).toEqual(goal.screens);
    expect(contacts({ ...model, monitors: fitted })).toEqual([]);
    expect(parseMonitorLayout(JSON.parse(JSON.stringify(fitted)))).toEqual(fitted);
    expect(spaceSeparateArms(model, changeDualMount(goal, undefined))).toBeUndefined();
    const shared = spaceSharedArm({ ...model, monitors: fitted }, changeDualMount(fitted, undefined))!;
    expect(shared.screens.map(s => s.diagonal)).toEqual([27, 32]);
    expect(shared.screens.map((_, i) => screenRig(shared, i, deskId).key)).toEqual([0, 0]);
    expect(contacts({ ...model, monitors: shared })).toEqual([]);
    expect(parseMonitorLayout(JSON.parse(JSON.stringify(shared)))).toEqual(shared);
  });

  it('moves one Single clamp independently and blocks a drag into the other mount', () => {
    const monitors = makeLayout('dual', 'single', 'separate');
    const model = { ...defaultSetup, monitors };
    const moved = guardMonitors(model, { ...monitors, clampPositions: { 0: -260 } });
    expect(moved.hit).toBeUndefined();
    expect(screenRig(moved.monitors, 0, model.deskId).clampX).toBe(-260);
    expect(screenRig(moved.monitors, 1, model.deskId)).toEqual(screenRig(monitors, 1, model.deskId));
    const blocked = guardMonitors(model, { ...monitors, clampPositions: { 0: 180 } });
    expect(blocked.hit).toBeDefined();
    expect(contacts({ ...model, monitors: blocked.monitors })).toEqual([]);
  });

  it('mounts the pair on an installed XL riser with the lid open and preserves the riser offset', () => {
    const model = { ...defaultSetup, deskId: 'magnus-pro-xl' as const, riser: { ...riser, x: 80 }, cover: 100 };
    const mounted = fitOnInstalledRiser(model, makeLayout('dual', 'single', 'separate'))!;
    expect(mounted.monitors.mountSurface).toBe('riser');
    expect(mounted.cover).toBe(model.cover);
    expect(screenRig(mounted.monitors, 1, model.deskId, model.riser).clampX).toBe(260);
    expect(contacts({ ...model, ...mounted })).toEqual([]);
  });

  it('switches back to the shared clamp while keeping custom display dimensions', () => {
    const monitors = makeLayout('dual', 'single', 'separate');
    monitors.screens[0] = { ...monitors.screens[0], width: 590, mass: 5 };
    const shared = changeDualMount(monitors, undefined);
    expect(shared.screens[0]).toMatchObject({ width: 590, mass: 5 });
    expect(shared.dualMount).toBeUndefined();
    expect(shared.screens.map((_, i) => screenRig(shared, i, defaultSetup.deskId).key)).toEqual([0, 0]);
  });
});
