import { describe, expect, it } from 'vitest';
import { deskIds, getDesk } from '../src/catalog';
import { contacts, guardHanger } from '../src/contact';
import { preview, sideFrameGeometry, trayGeometry } from '../src/geometry';
import { defaultHanger, hangerBodies, hangerEdges, hangerPlacement, hangerSpec } from '../src/hanger';
import { defaultPcMount } from '../src/pcMount';
import { defaultSetup, parseSetup } from '../src/setup';

describe('Magnetic headphone hanger', () => {
  it.each(deskIds)('fits each modeled mounting span on %s', (deskId) => {
    const desk = getDesk(deskId);
    const rail = sideFrameGeometry(deskId, trayGeometry(deskId));
    const half = hangerSpec.width / 2;
    for (const edge of hangerEdges) {
      for (const offset of [-1, 1]) {
        const hanger = { ...defaultHanger, edge, offset };
        const { anchor: [x, y, z], axis } = hangerPlacement(deskId, hanger);
        if (edge === 'front') {
          expect(axis).toBe(0);
          expect(z).toBe(desk.depth / 2);
          expect(y).toBe(-desk.thickness);
          expect(x - half).toBeGreaterThan(-desk.width / 2);
          expect(x + half).toBeLessThan(desk.width / 2 - preview.controlPanel.centerInset - preview.controlPanel.width / 2);
        } else {
          expect(axis).toBe(2);
          expect(Math.abs(x)).toBe(rail.outerX);
          expect(y).toBe(-desk.thickness - preview.sideRailHeight);
          expect(z - half).toBeGreaterThan(rail.mountFront);
          expect(z + half).toBeLessThan(desk.depth / 2);
        }
        expect(contacts({ ...defaultSetup, deskId, hanger, pcMount: defaultPcMount })).toEqual([]);
      }
    }
  });

  it('uses the published envelope on the front and when rotated to a side rail', () => {
    for (const edge of hangerEdges) {
      const hanger = { ...defaultHanger, edge };
      const fixed = hangerBodies(defaultSetup.deskId, hanger);
      const envelope = [0, 1, 2].map((index) =>
        Math.max(...fixed.map(({ at, size }) => at[index] + size[index] / 2)) -
        Math.min(...fixed.map(({ at, size }) => at[index] - size[index] / 2)));
      const expected = edge === 'front'
        ? [hangerSpec.width, hangerSpec.height, hangerSpec.length]
        : [hangerSpec.length, hangerSpec.height, hangerSpec.width];
      envelope.forEach((dimension, index) => expect(dimension).toBeCloseTo(expected[index]));
    }
  });

  it('saves the selected edge and position while preserving version 5 accessories', () => {
    const hanger = { ...defaultHanger, edge: 'right' as const, offset: 0.34 };
    const setup = { ...defaultSetup, pcMount: defaultPcMount, armFinish: 'white' as const };
    expect(parseSetup({ ...setup, version: 5 })).toEqual(setup);
    expect(parseSetup(JSON.parse(JSON.stringify({ ...setup, hanger })))).toEqual({ ...setup, hanger });
    expect(() => parseSetup({ ...setup, hanger: { ...hanger, offset: 1.01 } })).toThrow(/headphone hanger/);
    expect(guardHanger({ ...setup, hanger }, { ...hanger, offset: -0.5 }).hanger?.offset).toBe(-0.5);
  });
});
