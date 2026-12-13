import { describe, expect, it } from 'vitest';
import { monitorSnapDistance, monitorSnapGuide, nearestMonitorSnap, type ScreenBounds } from '../src/monitorSnap';

const reference: ScreenBounds = { x: [-300, 0, 300], y: [200, 370, 540], front: 200 };

describe('monitor alignment snapping', () => {
  it('catches the small visible gap at the normal Front camera zoom', () => {
    const distance = monitorSnapDistance(0.19);
    const moving: ScreenBounds = { x: [340, 640, 940], y: [225, 395, 565], front: 200 };
    expect(nearestMonitorSnap(moving, [reference], undefined, { x: distance, y: distance })?.delta).toBe(-25);
    expect(monitorSnapDistance(2)).toBe(20);
    expect(monitorSnapDistance(0.001)).toBe(55);
  });
  it('aligns the top of differently sized side-by-side screens without changing spacing', () => {
    const moving: ScreenBounds = { x: [340, 640, 940], y: [350, 450, 550], front: 220 };
    const snap = nearestMonitorSnap(moving, [reference])!;
    expect(snap).toEqual({ axis: 'y', edge: 2, neighbor: 0, delta: -10 });
    const guide = monitorSnapGuide(snap, moving, reference);
    expect(guide.label).toBe('Top edges aligned');
    expect(guide.start[1]).toBe(guide.end[1]);
  });

  it('centers stacked monitors and releases only after passing the wider threshold', () => {
    const above: ScreenBounds = { x: [-289, 11, 311], y: [560, 730, 900], front: 220 };
    const snap = nearestMonitorSnap(above, [reference])!;
    expect(snap).toMatchObject({ axis: 'x', edge: 1, delta: -11 });
    const shift = (offset: number): ScreenBounds => ({ ...above, x: [-300 + offset, offset, 300 + offset] });
    expect(nearestMonitorSnap(shift(25), [reference])).toBeUndefined();
    expect(nearestMonitorSnap(shift(25), [reference], snap)?.delta).toBe(-25);
    expect(nearestMonitorSnap(shift(31), [reference], snap)).toBeUndefined();
  });
});
