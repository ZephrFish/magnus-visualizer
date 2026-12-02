import { describe, expect, it } from 'vitest';
import { deskIds, getDesk } from '../src/catalog';
import { coverRotation, deskGeometry, mm, preview } from '../src/geometry';
import { chooseDesk, defaultSetup, parseSetup, readLibrary, setupName } from '../src/setup';

describe('manufacturer dimensions and preview geometry', () => {
  it.each([
    ['magnus-pro-compact', 1200, 700, 585, 115, 920, 1060, 112],
    ['magnus-pro', 1500, 700, 585, 115, 1229, 1367, 111],
    ['magnus-pro-xl', 1770, 800, 670, 130, 1492, 1630, 111],
    ['magnus-pro-xxl', 1968, 800, 670, 130, 1688, 1828, 112],
  ] as const)('uses the M0 nominal dimensions for %s', (id, width, depth, fixedDepth, coverDepth, clearWidth, trayLength, storageHeight) => {
    const desk = getDesk(id);
    const low = deskGeometry(id, 650);
    const high = deskGeometry(id, 1250);

    expect(desk).toMatchObject({ width, depth, fixedDepth, coverDepth, thickness: 20, clearFootWidth: clearWidth });
    expect(desk.tray).toMatchObject({ length: trayLength, storageHeight });
    expect(low.front - low.back).toBe(depth);
    expect(low.split - low.back).toBe(coverDepth);
    expect(low.front - low.split).toBe(fixedDepth);
    expect(2 * low.legCenterX - preview.footWidth).toBe(clearWidth);
    expect(high.legCenterX).toBe(low.legCenterX);
    expect(high.liftY - low.liftY).toBe(600);
    expect(low.trayFloorY).toBe(-20 - storageHeight);
    expect(high.trayFloorY).toBe(low.trayFloorY);
  });

  it('converts millimeters at the render boundary and rotates the lid towards positive Y', () => {
    expect(mm(1500)).toBe(1.5);
    expect(Math.abs(coverRotation(0))).toBe(0);
    expect(coverRotation(100)).toBeLessThan(0);
    expect(coverRotation(50)).toBeCloseTo(coverRotation(100) / 2);
    const lidDepth = preview.coverThickness;
    expect(-Math.sin(coverRotation(100)) * lidDepth).toBeGreaterThan(0);
  });
});

describe('versioned setup data', () => {
  it.each(deskIds)('round-trips a complete %s setup', (deskId) => {
    const setup = {
      ...chooseDesk(defaultSetup, deskId),
      height: 1250,
      cover: 84,
      view: 'tray',
      camera: { position: [1, 1, 2], target: [0, 0, 0] },
    };
    expect(parseSetup(JSON.parse(JSON.stringify(setup)))).toEqual(setup);
  });

  it.each([
    { version: 2 }, { geometryVersion: 'another' }, { catalogVersion: 'another' },
    { height: 649 }, { height: 1251 }, { height: 877.5 }, { cover: 101 },
    { view: 'wall' }, { deskId: 'missing-desk' }, { deskId: 'magnus-pro-xxl', finish: 'white' },
    { camera: { position: [0, 0, 0], target: [0, 0, 0] } },
    { camera: { position: [1, 2, Infinity], target: [0, 0, 0] } },
  ])('rejects invalid data %o', (invalid) => {
    expect(() => parseSetup({ ...defaultSetup, ...invalid })).toThrow();
  });

  it('falls back to an available finish and resets framing on size change', () => {
    const setup = chooseDesk({
      ...defaultSetup, finish: 'white', camera: { position: [1, 1, 1], target: [0, 0, 0] },
    }, 'magnus-pro-compact');
    expect(setup).toMatchObject({ deskId: 'magnus-pro-compact', finish: 'black', height: defaultSetup.height });
    expect(setup.camera).toBeUndefined();
  });

  it('loads valid saved entries even when the draft, another entry and a duplicate are malformed', () => {
    const valid = { id: 'valid', name: 'Test setup', setup: defaultSetup };
    const raw = JSON.stringify({
      active: { version: 99 }, named: [{ ...valid, id: 'bad', name: ' ' }, valid, valid],
    });
    expect(readLibrary(raw)).toEqual({ active: defaultSetup, named: [valid] });
    expect(readLibrary('{bad json')).toEqual({ active: defaultSetup, named: [] });
    expect(setupName('  One  ')).toBe('One');
  });
});
