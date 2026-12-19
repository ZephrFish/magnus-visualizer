import { describe, expect, it } from 'vitest';
import { ergoArchGeometry, ergoArchSpec, ergoArchScreenIndex, ergoMount } from '../src/ergoArch';
import { headOffset, makeLayout, makeLaptopLayout, plateBack, screenSize, screenRig } from '../src/monitors';
import { defaultSetup, parseSetup } from '../src/setup';

describe('ErgoArch preview', () => {
  it.each(['single', 'ultrawide', 'superwide', 'stacked'] as const)('places the light above the %s display', (preset) => {
    for (const screen of makeLayout(preset).screens) {
      const { base, light } = ergoArchGeometry(screen);
      expect(light[1] - ergoArchSpec.diameter / 2).toBeGreaterThan(screenSize(screen).height / 2 - screen.offsetY);
      expect(light[2]).toBeGreaterThan(headOffset + screen.depth);
      expect(light[2] - base[2]).toBeLessThanOrEqual(ergoArchSpec.reach);
    }
  });

  it('raises and lowers the bar by pivoting both links at fixed lengths', () => {
    const screen = makeLayout('single').screens[0];
    const neutral = ergoArchGeometry(screen);
    const raised = ergoArchGeometry(screen, 60);
    const lowered = ergoArchGeometry(screen, -100);
    const length = (a: number[], b: number[]) => Math.hypot(...a.map((value, index) => value - b[index]));
    expect(raised.light[1]).toBeGreaterThan(neutral.light[1]);
    expect(lowered.light[1]).toBeLessThan(neutral.light[1]);
    for (const pose of [raised, lowered]) {
      expect(pose.lower).toEqual(neutral.lower);
      expect(pose.light[2]).toBe(neutral.light[2]);
      expect(length(pose.lower, pose.knee)).toBeCloseTo(length(neutral.lower, neutral.knee));
      expect(length(pose.knee, pose.light)).toBeCloseTo(length(neutral.knee, neutral.light));
      expect(pose.light[1] - ergoArchSpec.diameter / 2).toBeGreaterThan(screenSize(screen).height / 2);
    }
    const setup = { ...defaultSetup, ergoArch: true, ergoArchHeight: 30 };
    expect(parseSetup(setup)).toEqual(setup);
  });

  it('ignores the retired light angle in older setups', () => {
    const setup = { ...defaultSetup, ergoArch: true };
    expect(parseSetup({ ...setup, version: 19, ergoArchTilt: -15 })).toEqual(setup);
  });

  it('saves the add-on and ignores the retired task light switch', () => {
    const setup = { ...defaultSetup, ergoArch: true as const };
    expect(parseSetup(JSON.parse(JSON.stringify(setup)))).toEqual(setup);
    const off = { ...setup, ergoArchOff: true as const };
    expect(parseSetup(JSON.parse(JSON.stringify(off)))).toEqual(setup);
    expect(parseSetup({ ...off, version: 11 })).toEqual(setup);
    expect(parseSetup({ ...defaultSetup, version: 10 })).toEqual(defaultSetup);
  });
});

describe('ErgoArch attachment', () => {
  it('seats both pads against the rear plate and clears the widest pivot', () => {
    expect(ergoMount.contactZ).toBe(plateBack);
    expect(ergoMount.padX * 2 + ergoMount.padWidth).toBe(98);
    expect(ergoMount.padX - ergoMount.padWidth / 2).toBeGreaterThan(29);
    expect(ergoMount.bridgeY - 19 / 2).toBeGreaterThan(21);
  });

  it('skips portrait displays and laptops', () => {
    const layout = makeLayout('portrait');
    const rigs = layout.screens.map((_, i) => screenRig(layout, i, defaultSetup.deskId));
    expect(ergoArchScreenIndex(layout.screens, rigs)).toBe(0);
    expect(ergoArchScreenIndex([makeLaptopLayout().screens[0], layout.screens[1]], rigs)).toBe(-1);
  });

  it.each(['single', 'superwide'] as const)('keeps the %s base fixed throughout travel', preset => {
    const screen = makeLayout(preset).screens[0];
    for (let offset = -100; offset <= 100; offset += 5) {
      const { lower, knee } = ergoArchGeometry(screen, offset);
      expect(lower).toEqual(ergoMount.hinge);
      expect(knee[2] + 10).toBeLessThan(plateBack - 11 / 2);
    }
  });
});
