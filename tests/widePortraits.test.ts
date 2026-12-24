import { describe, expect, it } from 'vitest';
import { deskIds } from '../src/catalog';
import { contacts } from '../src/contact';
import { changeMonitorSize, changeMountSurface, makeLayout, parseMonitorLayout, presetFits, screenRig, screenSize, sizes, supportsRiserMount, unsupportedOnRiser } from '../src/monitors';
import { secretlabCart } from '../src/shop/cart';
import { riserSpec } from '../src/riser';
import { defaultSetup, parseSetup } from '../src/setup';
import { deskLaptops } from '../src/tabletopLaptop';

describe('43" centre with two portrait 27" screens', () => {
  const layout = makeLayout('widePortraits');

  it('builds a Heavy Duty 43" between two portrait Single arms', () => {
    expect(layout.screens.map(s => [s.diagonal, s.ratio, s.pose.roll])).toEqual([[43, '16:9', 0], [27, '16:9', 90], [27, '16:9', 90]]);
    expect(layout.screens.map((_, i) => screenRig(layout, i, 'magnus-pro').mount)).toEqual(['heavy', 'single', 'single']);
    expect(screenSize(layout.screens[0]).width).toBeCloseTo(968, 0);
  });

  it('limits the centre to Heavy Duty sizes and the sides to Single arm sizes', () => {
    for (const diagonal of sizes) {
      expect(!!changeMonitorSize(layout, 0, diagonal), 'centre ' + diagonal).toBe(diagonal >= 34);
      expect(!!changeMonitorSize(layout, 2, diagonal), 'side ' + diagonal).toBe(diagonal <= 34);
    }
  });

  it.each(deskIds)('stays clear with a laptop stand and boom mic on %s', deskId => {
    const model = parseSetup({ ...defaultSetup, deskId, monitors: layout,
      laptop: { model: Object.keys(deskLaptops)[0] }, boomArm: 'left', micModel: 'sm7b' });
    expect(contacts(model)).toEqual([]);
  });

  it('flags the riser under the Heavy Duty arm, like the other Heavy Duty layouts', () => {
    const model = { ...defaultSetup, monitors: layout, riser: { id: riserSpec.id, finish: 'black' as const, x: 0 } };
    expect(contacts(model)).toEqual([expect.objectContaining({ first: 'arm 1 lower link', second: 'desk riser' })]);
  });
});

const riser = { id: riserSpec.id, finish: 'black' as const, x: 0 };

describe.each(['widePortraits', 'widePortraitsStand', 'wideLandscapes'] as const)('%s with the 43" on the riser', preset => {
  const layout = changeMountSurface(makeLayout(preset), 'riser');

  it('moves only the Heavy Duty arm onto the riser and flags it', () => {
    expect(supportsRiserMount(makeLayout(preset))).toBe(true);
    expect(layout.mountSurface).toBe('riser');
    expect(layout.screens.map((_, i) => unsupportedOnRiser(layout, i))).toEqual(layout.screens.map((_, i) => i === 0));
    const rigs = layout.screens.map((_, i) => screenRig(layout, i, 'magnus-pro-xl', riser));
    expect(rigs.map(r => r.surfaceY)).toEqual(rigs.map((_, i) => i === 0 ? riserSpec.platformTop : 0));
    // Re-aimed so the 43" keeps its desk-mounted screen centre.
    const desk = makeLayout(preset);
    expect(rigs[0].vesa.map(Math.round)).toEqual(screenRig(desk, 0, 'magnus-pro-xl').vesa.map(Math.round));
    expect(changeMountSurface(layout, undefined).screens[0].pose).toEqual(desk.screens[0].pose);
  });

  it.each(deskIds.filter(id => presetFits(preset, id)))('stays clear on %s and survives a save round trip', deskId => {
    expect(contacts({ ...defaultSetup, deskId, monitors: layout, riser })).toEqual([]);
    expect(parseMonitorLayout(JSON.parse(JSON.stringify(layout)))).toEqual(layout);
  });

  it('flags the Heavy Duty arm in the cart', () => {
    const { items } = secretlabCart({ ...defaultSetup, deskId: 'magnus-pro-xl', monitors: layout, riser });
    expect(items).toContainEqual({ name: 'Heavy Duty monitor arm · confirm Desk Riser fit with Secretlab', quantity: 1 });
  });
});

it('keeps Single-arm-only layouts from carrying a Heavy Duty arm onto the riser', () => {
  for (const preset of ['ultrawide', 'superwide', 'widePortrait'] as const) expect(supportsRiserMount(makeLayout(preset))).toBe(false);
});

it('offers the stand layout from the Pro up, with the laptop beside the left portrait', () => {
  expect(deskIds.filter(id => presetFits('widePortraitsStand', id))).toEqual(['magnus-pro', 'magnus-pro-xl', 'magnus-pro-xxl']);
  const layout = makeLayout('widePortraitsStand');
  const [laptop, portrait] = [2, 3].map(i => screenRig(layout, i, 'magnus-pro-xl').vesa);
  expect(laptop[0]).toBeCloseTo(-1020, 0);
  expect(portrait[0]).toBeCloseTo(-680, 0);
  expect(laptop[1]).toBeCloseTo(portrait[1], 0);
});

it('models the Heavy Duty, Single arm, Vertical Stand and laptop mount parts list', () => {
  const layout = makeLayout('widePortraitsStand');
  expect(layout.screens.map((_, i) => screenRig(layout, i, 'magnus-pro-xl').mount)).toEqual(['heavy', 'single', 'vertical', 'vertical']);
  expect(layout.screens.map(s => !!s.laptop)).toEqual([false, false, true, false]);
  const { items, manual } = secretlabCart({ ...defaultSetup, deskId: 'magnus-pro-xl', monitors: layout });
  expect(items.map(i => i.name)).toEqual(expect.arrayContaining(['Heavy Duty monitor arm', 'Laptop mount attachment', 'Single monitor arm · Black']));
  expect(manual.map(m => m.name)).toContain('Vertical stand · 2 screens');
});

it('puts landscape 27" screens either side of the 43" on two Single arms', () => {
  const layout = makeLayout('wideLandscapes');
  expect(layout.screens.map(s => [s.diagonal, s.pose.roll])).toEqual([[43, 0], [27, 0], [27, 0]]);
  expect(layout.screens.map((_, i) => screenRig(layout, i, 'magnus-pro-compact').mount)).toEqual(['heavy', 'single', 'single']);
  expect(layout.screens.slice(1).map((_, i) => Math.round(screenRig(layout, i + 1, 'magnus-pro-compact').vesa[0]))).toEqual([-811, 811]);
});
