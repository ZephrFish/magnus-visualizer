import { describe, expect, it } from 'vitest';
import { cableKitSpec, legSheathGeometry } from '../src/cableKit';
import { deskIds, getDesk } from '../src/catalog';
import { deskGeometry, preview } from '../src/geometry';
import { magrgbGeometry, magrgbSpec } from '../src/magrgb';
import { cableRadius, monitorCableRoute, roundedCable } from '../src/monitorCables';
import { makeLayout } from '../src/monitors';
import { defaultSetup, parseSetup } from '../src/setup';

describe('MAGRGB and magnetic cable management', () => {
  it('models the documented strip lengths and leaves the other sizes unavailable', () => {
    expect(magrgbGeometry('magnus-pro')?.length).toBe(1500);
    expect(magrgbGeometry('magnus-pro-xl')?.length).toBe(1740);
    expect(magrgbGeometry('magnus-pro-compact')).toBeUndefined();
    expect(magrgbGeometry('magnus-pro-xxl')).toBeUndefined();
    for (const id of ['magnus-pro', 'magnus-pro-xl'] as const) {
      const strip = magrgbGeometry(id)!;
      expect(strip.length).toBeLessThanOrEqual(getDesk(id).width);
      expect(strip.z - magrgbSpec.depth / 2).toBe(deskGeometry(id, 0).split);
    }
  });

  it.each(deskIds)('passes through the modeled anchor and tray gap on %s', (id) => {
    const route = monitorCableRoute(makeLayout('single'), 0, id, undefined, undefined, true)!;
    const [x, , z] = route.anchor!;
    const path = roundedCable(route.points);
    expect(x).toBe(route.entry.x);
    // The return run inside the tray also passes under the anchor.
    const centerline = path.filter((point) => point.y >= -getDesk(id).thickness && Math.abs(point.z - z) <= cableKitSpec.anchor.depth / 2);
    expect(centerline.length).toBeGreaterThan(0);
    for (const point of centerline) {
      expect(point.y - cableRadius).toBeGreaterThanOrEqual(2.4);
      expect(point.y + cableRadius).toBeLessThan(9.4);
    }
    const split = deskGeometry(id, 0).split;
    expect(path.filter(({ y }) => y <= 0 && y >= -20).every(({ z }) =>
      z + cableRadius < split && z - cableRadius > split - preview.coverCableGap)).toBe(true);
    const low = legSheathGeometry(id, 650, 'right');
    const high = legSheathGeometry(id, 1250, 'right');
    expect(low.at).toEqual(high.at);
    expect(high.cable[0][1] - low.cable[0][1]).toBe(600);
  });

  it('round-trips lighting and cable kit finishes and reads earlier setups', () => {
    const setup = { ...defaultSetup, magrgb: 'off' as const, cableKit: 'white' as const };
    expect(parseSetup(JSON.parse(JSON.stringify(setup)))).toEqual(setup);
    expect(parseSetup({ ...setup, version: 12 })).toEqual(defaultSetup);
    expect(() => parseSetup({ ...setup, magrgb: 'toString' })).toThrow(/MAGRGB/);
  });
});
