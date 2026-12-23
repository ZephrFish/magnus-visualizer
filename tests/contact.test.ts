import { describe, expect, it } from 'vitest';
import { deskIds } from '../src/catalog';
import { contactMessage, contacts, guardCover, guardMonitors } from '../src/contact';
import { headSwivel, makeLayout, presetFits, presetIds, screenRig, type MonitorLayout, type Pose } from '../src/monitors';
import { defaultSetup } from '../src/setup';

function pose(layout: MonitorLayout, index: number, next: Partial<Pose>): MonitorLayout {
  return { ...layout, screens: layout.screens.map((screen, i) =>
    i === index ? { ...screen, pose: { ...screen.pose, ...next } } : screen) };
}

describe('preview collision geometry', () => {
  it.each(presetIds)('keeps the %s starting layout clear of the desk and neighboring parts', (preset) => {
    for (const deskId of deskIds.filter(id => presetFits(preset, id))) {
      const model = { ...defaultSetup, deskId, monitors: makeLayout(preset) };
      expect(contacts(model), deskId).toEqual([]);
      expect(guardCover(model, 100), deskId).toEqual({ cover: 100, hit: undefined });
    }
  });

  it('halts an orientation sweep before the screen enters the tabletop', () => {
    const layout = makeLayout('single');
    const model = { ...defaultSetup, monitors: layout };
    const goal = pose(layout, 0, { lift: -28 });
    expect(contacts({ ...model, monitors: goal })).toEqual(expect.arrayContaining([expect.objectContaining({ first: 'monitor 1', second: 'desktop' })]));
    const guarded = guardMonitors(model, goal);
    expect(guarded.hit?.second).toBe('desktop');
    expect(guarded.monitors.screens[0].pose.lift).toBeGreaterThan(-28);
    expect(guarded.monitors.screens[0].pose.lift).toBeLessThan(layout.screens[0].pose.lift);
    expect(contacts({ ...model, monitors: guarded.monitors })).toEqual([]);
  });

  it('stops the VESA swivel before the screen housing crosses its own upper link', () => {
    const model = { ...defaultSetup, monitors: makeLayout('single') };
    const goal = pose(model.monitors, 0, { yaw: 90 });
    const guarded = guardMonitors(model, goal);
    expect(guarded.hit).toMatchObject({ first: 'monitor 1', second: 'arm 1 upper link' });
    expect(guarded.monitors.screens[0].pose.yaw).toBeGreaterThan(0);
    expect(guarded.monitors.screens[0].pose.yaw).toBeLessThan(90);
    expect(contacts({ ...model, monitors: guarded.monitors })).toEqual([]);
  });

  it('limits swivel relative to the upper link even when the layout is clear of obstacles', () => {
    const monitors = pose(makeLayout('single'), 0, { baseYaw: -35, elbowYaw: -35, lift: 55 });
    const model = { ...defaultSetup, monitors };
    const goal = pose(monitors, 0, { yaw: 65 });
    const guarded = guardMonitors(model, goal, true);
    expect(guarded.hit).toMatchObject({ first: 'monitor 1', second: 'swivel joint limit' });
    expect(headSwivel(guarded.monitors.screens[0].pose)).toBeCloseTo(90, 1);
  });

  it('checks the entire base swivel even when both endpoints are clear', () => {
    const model = { ...defaultSetup, monitors: pose(makeLayout('single'), 0, { baseYaw: -180 }) };
    const goal = pose(model.monitors, 0, { baseYaw: 5 });
    expect(contacts(model)).toEqual([]);
    expect(contacts({ ...model, monitors: goal })).toEqual([]);
    const guarded = guardMonitors(model, goal);
    expect(guarded.hit).toMatchObject({ first: 'monitor 1', second: 'arm 1 upper link' });
    expect(contacts({ ...model, monitors: guarded.monitors })).toEqual([]);
  });

  it('clears the lower link that the previous rear-edge pivot struck', () => {
    const model = { ...defaultSetup, cover: 0, monitors: pose(makeLayout('single'), 0, {
      baseYaw: 142, elbowYaw: -158, lift: 40, yaw: -74, tilt: 42, roll: -40,
    }) };
    expect(contacts(model)).toEqual([]);
    expect(contacts({ ...model, cover: 100 })).toEqual([]);
    expect(guardCover(model, 100)).toEqual({ cover: 100, hit: undefined });
  });

  it('rejects widening one screen into the neighboring screen', () => {
    const monitors = makeLayout('dual');
    const model = { ...defaultSetup, monitors };
    const goal = { ...monitors, screens: [{ ...monitors.screens[0], width: 800 }, monitors.screens[1]] };
    const guarded = guardMonitors(model, goal);
    expect(guarded.hit).toMatchObject({ first: 'monitor 1', second: 'monitor 2' });
    expect(guarded.monitors).toBe(monitors);
  });

  it('lets a saved screen with an existing collision move clear', () => {
    const clear = makeLayout('single');
    const model = { ...defaultSetup, monitors: pose(clear, 0, { lift: -28 }) };
    expect(contacts(model)).toContainEqual(expect.objectContaining({ second: 'desktop' }));
    expect(guardMonitors(model, clear)).toEqual({ monitors: clear, hit: undefined });
  });

  it('sweeps a clamp across the desk and stops before its monitor crosses the neighboring screen', () => {
    const monitors = makeLayout('triple');
    const model = { ...defaultSetup, monitors };
    const requested = { ...monitors, clampPositions: { 0: 680 } };
    const guarded = guardMonitors(model, requested);
    expect(guarded.hit).toMatchObject({ first: 'monitor 1', second: 'monitor 2' });
    const stopped = screenRig(guarded.monitors, 0, model.deskId);
    expect(stopped.clampX).toBeGreaterThan(screenRig(monitors, 0, model.deskId).clampX);
    expect(stopped.clampX).toBeLessThan(0);
    expect(screenRig(guarded.monitors, 1, model.deskId)).toEqual(screenRig(monitors, 1, model.deskId));
    expect(contacts({ ...model, monitors: guarded.monitors })).toEqual([]);
  });
});

describe('monitor collision guidance', () => {
  const hit = { first: 'monitor 1', second: 'monitor 2', depth: 1 };
  it('only suggests moving separate clamps apart', () => {
    expect(contactMessage(hit, makeLayout('dual'))).toContain('Drag the screens apart');
    expect(contactMessage(hit, makeLayout('widePortrait'))).toContain('Inspect clamps');
  });

  it('handles a rejected layout with more screens than the active one', () => {
    expect(contactMessage(hit, makeLayout('single'))).toContain('monitor 2');
  });
});
