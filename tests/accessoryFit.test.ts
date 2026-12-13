import { describe, expect, it } from 'vitest';
import { DESK_HEIGHT, deskIds, getDesk } from '../src/catalog';
import { casterRise, casterSpec, levelerPositions } from '../src/casters';
import { contacts, guardHeight } from '../src/contact';
import { deskGeometry } from '../src/geometry';
import { defaultHanger, hangerHeadsetBodies } from '../src/hanger';
import { availableMagpadDesigns, magpadArtwork, magpadDesign, magpadDesigns, magpadGeometry, magpadMarks, magpadPreview, type MagpadDesign } from '../src/magpad';
import { defaultPcMount, pcMountSpec } from '../src/pcMount';
import { chooseDesk, defaultSetup, parseSetup } from '../src/setup';

describe('Lockable casters', () => {
  it('adds the published rise at both column limits and keeps the PC clearance stop floor-relative', () => {
    const pcMount = { ...defaultPcMount, height: pcMountSpec.height.max };
    const casters = { locked: true };
    const setup = { ...defaultSetup, pcMount, casters };
    expect(casterRise(casters)).toBe(59);
    expect(casterRise()).toBe(0);
    expect(levelerPositions).toHaveLength(casterSpec.count / 2);
    const result = guardHeight(setup, DESK_HEIGHT.min);
    expect(result.height).toBe(DESK_HEIGHT.min);
    expect(contacts({ ...setup, height: result.height })).toEqual([]);
    expect(contacts({ ...setup, height: result.height, casters: undefined }).some(({ second }) => second === 'floor')).toBe(true);
    expect(DESK_HEIGHT.max + casterRise(casters)).toBe(1309);
  });

  it('round-trips the brake state while preserving existing version 6 setups', () => {
    const setup = { ...defaultSetup, hanger: defaultHanger };
    expect(parseSetup({ ...setup, version: 6 })).toEqual(setup);
    expect(parseSetup({ ...setup, casters: { locked: false } })).toEqual({ ...setup, casters: { locked: false } });
    expect(() => parseSetup({ ...setup, casters: { locked: 'true' } })).toThrow(/caster settings/);
  });
});

describe('Hanging headset', () => {
  it('is present by default and preserves explicit visibility and finish', () => {
    const hanger = { ...defaultHanger, headsetHidden: true, headsetFinish: 'white' as const };
    expect(hangerHeadsetBodies(defaultSetup.deskId, defaultHanger)).toHaveLength(2);
    expect(hangerHeadsetBodies(defaultSetup.deskId, hanger)).toEqual([]);
    expect(parseSetup({ ...defaultSetup, hanger }).hanger).toEqual(hanger);
  });
});

describe('MAGPAD', () => {
  it.each(deskIds)('covers the fixed desktop and leaves the hinged zone open on %s', (id) => {
    const desk = getDesk(id);
    const { front, split } = deskGeometry(id, 0);
    const mat = magpadGeometry(id);
    expect(mat.textileWidth + 2 * magpadPreview.sleeveWidth).toBe(desk.width);
    expect(mat.centerZ - mat.depth / 2).toBeCloseTo(split + magpadPreview.rearInset);
    expect(mat.centerZ + mat.depth / 2).toBeCloseTo(front - magpadPreview.frontInset);
  });

  it('places both marks on the textile and distinguishes Ash Gray leatherette from Silver Suede', () => {
    for (const id of deskIds) {
      const { width, depth } = magpadGeometry(id);
      const { secretlab, magnus } = magpadMarks(id);
      expect(secretlab.x - secretlab.width / 2).toBeGreaterThan(-width / 2 + magpadPreview.sleeveWidth);
      expect(magnus.x + magnus.depth / 2).toBeLessThan(width / 2 - magpadPreview.sleeveWidth);
      expect(secretlab.z + secretlab.depth / 2).toBeLessThan(depth / 2);
      expect(magnus.z + magnus.width / 2).toBeLessThan(depth / 2);
      expect(magnus.rotation).toBe(Math.PI / 2);
    }
    expect(magpadDesigns['ash-gray'].material).toBe('leatherette');
    expect(magpadDesigns['silver-suede'].material).toBe('microsuede');
  });

  it.each([
    'black-suede', 'white-nanogen', 'pastel-pink', 'cream-white',
    'on-stage-standard', 'dark-knight', 'diablo', 'harry-potter',
  ] satisfies MagpadDesign[])('saves %s on Pro and XL and excludes it from Compact and XXL', (design) => {
    for (const deskId of ['magnus-pro', 'magnus-pro-xl'] as const) {
      const setup = { ...defaultSetup, deskId, magpad: { design } };
      expect(parseSetup(setup)).toEqual(setup);
    }
    for (const deskId of ['magnus-pro-compact', 'magnus-pro-xxl'] as const) {
      expect(availableMagpadDesigns(deskId)).not.toContain(design);
      expect(magpadArtwork(deskId, design)).toBeUndefined();
    }
  });

  it('chooses a size-specific On-Stage Standard grid image', () => {
    expect(magpadArtwork('magnus-pro', 'on-stage-standard')).toMatch(/on-stage-pro.*\.webp$/);
    expect(magpadArtwork('magnus-pro-xl', 'on-stage-standard')).toMatch(/on-stage-xl.*\.webp$/);
  });

  it('auto-matches available colors, preserves overrides, and falls back across incompatible sizes', () => {
    expect(magpadDesign('magnus-pro-xl', 'white', {})).toBe('silver-suede');
    expect(magpadDesign('magnus-pro-xl', 'white', { design: 'stealth' })).toBe('stealth');
    expect(availableMagpadDesigns('magnus-pro-compact')).toEqual(['black', 'stealth']);
    const setup = { ...defaultSetup, magpad: { design: 'ash-gray' as const } };
    expect(parseSetup(setup)).toEqual(setup);
    const resized = chooseDesk(setup, 'magnus-pro-xxl');
    expect(resized.magpad).toEqual({});
    expect(parseSetup(resized)).toEqual(resized);
    expect(() => parseSetup({ ...setup, deskId: 'magnus-pro-xxl' })).toThrow(/unavailable/);
  });
});
