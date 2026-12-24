import { describe, expect, it } from 'vitest';
import { deskIds } from '../src/catalog';
import { checkChange, contacts } from '../src/contact';
import { acceptsErgoArch, ergoArchScreenIndices, webcamScreenIndex } from '../src/ergoArch';
import { editPose, editScreen, makeLayout, monitorProblem, screenRig, tiltRange } from '../src/monitors';
import { fitLayoutWithRiser, fitRiser } from '../src/riserFit';
import { defaultSetup, parseSetup, type Setup } from '../src/setup';
import { secretlabCart } from '../src/shop/cart';
import { shareHash, sharedSetup } from '../src/sharing/links';
import { devicePositions, footprint, moveTableDevice } from '../src/tabletop';

describe('choosing a stacked layout with the riser already installed', () => {
  it.each(deskIds)('refits the riser around a Vertical Stand on the %s desk', (deskId) => {
    const base: Setup = { ...defaultSetup, deskId, monitors: makeLayout('single') };
    const installed = { ...base, ...fitRiser(base).placement! };
    for (const preset of ['stacked', 'quad'] as const) {
      const layout = makeLayout(preset);
      expect(checkChange(installed, { ...installed, monitors: layout })).toBeDefined();
      const placement = fitLayoutWithRiser({ ...installed, riser: installed.riser! }, layout);
      expect(placement?.riser).toBeDefined();
      expect(contacts({ ...installed, ...placement! })).toEqual([]);
    }
  });
});

describe('ErgoArch on several screens', () => {
  const layout = makeLayout('stacked');
  const rigs = layout.screens.map((_, i) => screenRig(layout, i, 'magnus-pro'));
  it('defaults to the top screen and takes any chosen landscape screens', () => {
    expect(ergoArchScreenIndices(layout.screens, rigs)).toEqual([1]);
    expect(ergoArchScreenIndices(layout.screens, rigs, [1, 0])).toEqual([0, 1]);
    expect(webcamScreenIndex(layout.screens, rigs, [0, 1])).toBe(1);
  });
  it('skips screens that cannot take a light', () => {
    const portrait = editPose(layout, 0, 'roll', 90, 'magnus-pro')!;
    expect(acceptsErgoArch(portrait.screens[0])).toBe(false);
    expect(ergoArchScreenIndices(portrait.screens, rigs, [0, 1])).toEqual([1]);
    expect(ergoArchScreenIndices(layout.screens, rigs, [7])).toEqual([1]);
  });
  it('lists one light bar per screen in the cart and saves the choice', () => {
    const setup = { ...defaultSetup, monitors: makeLayout('triple'), ergoArch: true as const, ergoArchScreens: [0, 1, 2] };
    expect(secretlabCart(setup).items.find(line => line.name === 'ErgoArch light bar')?.quantity).toBe(3);
    expect(sharedSetup(shareHash(setup))?.ergoArchScreens).toEqual([0, 1, 2]);
    expect(() => parseSetup({ ...setup, ergoArchScreens: [0, 0] })).toThrow();
    expect(() => parseSetup({ ...setup, ergoArchScreens: [] })).toThrow();
  });
});

describe('monitor options', () => {
  const layout = makeLayout('single');
  it('edits screen details within their limits', () => {
    const curved = editScreen(layout, 0, { radius: 1800, ratio: '21:9', bezel: 8 }, 'magnus-pro')!;
    expect(curved.screens[0]).toMatchObject({ radius: 1800, ratio: '21:9', bezel: 8, width: null, height: null });
    expect(monitorProblem(curved.screens[0])).toBeUndefined();
    expect(editScreen(layout, 0, { bezel: 90 }, 'magnus-pro')).toBeUndefined();
    expect(editScreen(layout, 0, { diagonal: 49 }, 'magnus-pro')).toBeUndefined();
    expect(editScreen(layout, 0, { diagonal: 31.5 }, 'magnus-pro')?.screens[0].diagonal).toBe(31.5);
  });
  it('angles the screen and clamps tilt to the arm', () => {
    const angled = editPose(layout, 0, 'yaw', 25, 'magnus-pro')!;
    expect(angled.screens[0].pose.yaw).toBe(25);
    expect(contacts({ ...defaultSetup, monitors: angled })).toEqual([]);
    const { max } = tiltRange('single');
    expect(editPose(layout, 0, 'tilt', 500, 'magnus-pro')!.screens[0].pose.tilt).toBe(max);
    expect(editPose(layout, 0, 'yaw', Number.NaN, 'magnus-pro')).toBeUndefined();
  });
  it('round-trips edited screens through share links', () => {
    const edited = editPose(editScreen(layout, 0, { radius: 1500 }, 'magnus-pro')!, 0, 'tilt', -10, 'magnus-pro')!;
    const shared = sharedSetup(shareHash({ ...defaultSetup, monitors: edited }))!;
    expect(shared.monitors.screens[0]).toMatchObject({ radius: 1500, pose: { tilt: -10 } });
  });
});

describe('PC on the desk', () => {
  it.each(deskIds)('stands on the %s desk clear of the monitors', (deskId) => {
    const setup: Setup = { ...defaultSetup, deskId, monitors: makeLayout('single'), pc: { model: 'north' } };
    const placed = devicePositions(setup).pc!;
    expect(placed.surface).toBe('desk');
    expect(footprint(setup, 'pc')).toMatchObject({ height: 469 });
    expect(moveTableDevice(setup, 'pc', [0, 0])?.position).not.toEqual([0, 0]);
  });
  it('reports when there is no clear spot', () => {
    const setup: Setup = { ...defaultSetup, deskId: 'magnus-pro-compact', monitors: makeLayout('dual'), pc: { model: 'north' } };
    expect(devicePositions(setup).pc).toBeUndefined();
  });
  it('round-trips through share links and rejects unknown cases', () => {
    const setup = { ...defaultSetup, pc: { model: 'h5-flow' as const, position: [400, 100] as [number, number] } };
    expect(sharedSetup(shareHash(setup))?.pc).toEqual(setup.pc);
    expect(() => parseSetup({ ...setup, pc: { model: 'mini-itx' } })).toThrow();
  });
});
