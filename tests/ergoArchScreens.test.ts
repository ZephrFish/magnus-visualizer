import { describe, expect, it } from 'vitest';
import { acceptsErgoArch, ergoArchScreenIndices, webcamScreenIndex } from '../src/ergoArch';
import { makeLayout, screenRig } from '../src/monitors';
import { defaultSetup, parseSetup } from '../src/setup';
import { secretlabCart } from '../src/shop/cart';
import { shareHash, sharedSetup } from '../src/sharing/links';

describe('ErgoArch on several screens', () => {
  const layout = makeLayout('stacked');
  const rigs = layout.screens.map((_, i) => screenRig(layout, i, 'magnus-pro'));
  it('defaults to the top screen and takes any chosen landscape screens', () => {
    expect(ergoArchScreenIndices(layout.screens, rigs)).toEqual([1]);
    expect(ergoArchScreenIndices(layout.screens, rigs, [1, 0])).toEqual([0, 1]);
    expect(webcamScreenIndex(layout.screens, rigs, [0, 1])).toBe(1);
  });
  it('skips screens that cannot take a light', () => {
    const portrait = { ...layout, screens: layout.screens.map((s, i) => i === 0 ? { ...s, pose: { ...s.pose, roll: 90 } } : s) };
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
