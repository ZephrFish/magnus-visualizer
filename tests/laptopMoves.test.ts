import { describe, expect, it } from 'vitest';
import { getDesk } from '../src/catalog';
import { contacts, displayExtent, guardMonitors } from '../src/contact';
import { laptopSpot, laptopSpots, moveToStandPoint } from '../src/laptopMoves';
import { changeMountSurface, freeStandPoints, makeLayout, parseMonitorLayout, screenRig, standPointOf } from '../src/monitors';
import { riserSpec } from '../src/riser';
import { defaultSetup } from '../src/setup';

const riser = { id: riserSpec.id, finish: 'black' as const, x: 0 };

describe.each(['magnus-pro', 'magnus-pro-xl', 'magnus-pro-xxl'] as const)('laptop on the Vertical Stand, %s', deskId => {
  const model = { ...defaultSetup, deskId, riser, monitors: changeMountSurface(makeLayout('widePortraitsStand'), 'riser') };
  const vesa = (monitors: typeof model.monitors) => screenRig(monitors, 2, deskId, riser).vesa;

  it('lists the free mount points and keeps the laptop in place when it moves to another', () => {
    expect(standPointOf(model.monitors, 2)).toBe('upper-left');
    expect(standPointOf(model.monitors, 3)).toBe('lower-right');
    expect(freeStandPoints(model.monitors, 2)).toEqual(['upper-left', 'upper-right', 'lower-left']);
    const lowered = moveToStandPoint(model, 2, 'lower-left')!;
    expect(screenRig(lowered, 2, deskId, riser).pivot[1]).toBe(138);
    vesa(lowered).forEach((v, i) => expect(v).toBeCloseTo(vesa(model.monitors)[i], 6));
    expect(contacts({ ...model, monitors: lowered })).toEqual([]);
    expect(moveToStandPoint(model, 2, 'lower-right')).toBeUndefined();
    expect(parseMonitorLayout(JSON.parse(JSON.stringify(lowered)))).toEqual(lowered);
  });

  it.each(laptopSpots.map(s => s.id))('reaches the %s spot without a collision', spot => {
    const placed = laptopSpot(model, 2, spot)!;
    expect(placed).toBeDefined();
    expect(contacts({ ...model, monitors: placed })).toEqual([]);
    expect(guardMonitors(model, placed).monitors).toBe(placed);
  });

  it('drops to keyboard height from the lower mount and reports the overhang', () => {
    const low = laptopSpot(model, 2, 'low')!;
    expect(standPointOf(low, 2)).toBe('lower-left');
    expect(displayExtent({ ...model, monitors: low }, 2).bottom).toBeLessThan(displayExtent(model, 2).bottom - 150);
    const { left } = displayExtent(model, 2);
    expect(-getDesk(deskId).width / 2 - left).toBeGreaterThan(0);
  });
});

it('rejects a mount point off the stand or shared by two screens', () => {
  const layout = makeLayout('widePortraitsStand');
  const set = (i: number, standPoint: string) => JSON.parse(JSON.stringify({ ...layout,
    screens: layout.screens.map((s, j) => j === i ? { ...s, standPoint } : s) }));
  expect(() => parseMonitorLayout(set(1, 'upper-left'))).toThrow(/mount point/);
  expect(() => parseMonitorLayout(set(2, 'lower-right'))).toThrow(/same Vertical Stand/);
  expect(() => parseMonitorLayout(set(2, 'middle'))).toThrow(/mount point/);
});
