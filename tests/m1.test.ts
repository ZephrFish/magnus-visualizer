import { describe, expect, it } from 'vitest';
import { deskIds, getDesk } from '../src/catalog';
import { coverGeometry, coverRotation, deskGeometry, legGeometry, mm, preview, sideFrameGeometry, trayGeometry } from '../src/geometry';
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

  it.each(deskIds)('keeps the folded sheet within the published tray envelope for %s', (id) => {
    const desk = getDesk(id);
    const tray = trayGeometry(id);
    const points = [...tray.profile, ...tray.flange];
    const depths = points.map(([depth]) => depth);
    const heights = points.map(([, height]) => height);
    expect(Math.max(...depths) - Math.min(...depths)).toBeCloseTo(desk.tray.depth);
    expect(Math.max(...heights) - Math.min(...heights)).toBeCloseTo(desk.tray.channelHeight);
    expect(-desk.thickness - tray.floor).toBeCloseTo(desk.tray.storageHeight);
    expect(tray.length).toBe(desk.tray.length);
    expect(tray.flangeSpans.every(([start, end]) => end > start && end <= tray.length / 2)).toBe(true);
  });

  it.each(deskIds)('overlaps the tray ends and leaves a side opening in the preview for %s', (id) => {
    const desk = getDesk(id);
    const tray = trayGeometry(id);
    const frame = sideFrameGeometry(id, tray);
    expect(frame.mountInnerX).toBeLessThan(tray.length / 2);
    expect(frame.outerX).toBeGreaterThan(tray.length / 2);
    expect(frame.outerX).toBeLessThan(desk.width / 2);
    expect(frame.mountFront).toBeGreaterThan(frame.railRear);
    expect(Math.max(...frame.mountSide.map(([, height]) => height))).toBeLessThan(-desk.thickness);
  });

  it.each(deskIds)('models a cable slot inside the published rear cover zone for %s', (id) => {
    const layout = deskGeometry(id, 740);
    const cover = coverGeometry(id);
    expect(layout.split - (layout.back + cover.panelDepth)).toBe(preview.coverCableGap);
    expect(cover.panelWidth).toBeLessThan(getDesk(id).width);
  });

  it.each([650, 950, 1250])('keeps all telescoping leg sections engaged at %d mm', (height) => {
    const leg = legGeometry(height);
    expect(leg.outer[0]).toBe(preview.footHeight);
    expect(leg.inner[1]).toBe(height - preview.legHeadDepthBelowTop);
    expect(leg.outer[1]).toBeGreaterThan(leg.middle[0]);
    expect(leg.middle[1]).toBeGreaterThan(leg.inner[0]);
    expect(leg.outer[1]).toBeLessThan(leg.middle[1]);
    expect(leg.middle[1]).toBeLessThan(leg.inner[1]);
  });
});

describe('versioned setup data', () => {
  it('loads older setups and drops the retired chair selection', () => {
    const setup = { ...defaultSetup, height: 800 };
    expect(parseSetup({ ...setup, version: 14, chair: 'xl' })).toEqual(setup);
  });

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
    { version: 99 }, { geometryVersion: 'another' }, { catalogVersion: 'another' },
    { height: 649 }, { height: 1251 }, { height: 877.5 }, { cover: 101 },
    { view: 'wall' }, { deskId: 'missing-desk' }, { deskId: 'magnus-pro-xxl', finish: 'white' },
    { camera: { position: [0, 0, 0], target: [0, 0, 0] } },
    { camera: { position: [1, 2, Infinity], target: [0, 0, 0] } },
  ])('rejects invalid data %o', (invalid) => {
    expect(() => parseSetup({ ...defaultSetup, ...invalid })).toThrow();
  });

  it('preserves the camera and view on a size change, including when the finish falls back', () => {
    const camera = { position: [1, 1, 1], target: [0, 0, 0] } as const;
    const before = parseSetup({ ...defaultSetup, finish: 'white', view: 'tray', camera });
    const setup = chooseDesk(before, 'magnus-pro-compact');
    expect(setup).toEqual({ ...before, deskId: 'magnus-pro-compact', finish: 'black' });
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
