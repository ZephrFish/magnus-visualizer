import { describe, expect, it } from 'vitest';
import { deskIds } from '../src/catalog';
import { keyboardFootprint, keyboardLayout, keyboards, mice } from '../src/desktopDevices';
import { spaceRect } from '../src/deskSpaces';
import { defaultSetup, parseSetup, type Setup } from '../src/setup';
import { shareHash, sharedSetup } from '../src/sharing/links';
import { overlaps } from '../src/surfacePlacement';
import { addSpace, devicePositions, footprint, freeDeskArea, keyboardFits, moveSpace, moveTableDevice, resizeSpace } from '../src/tabletop';

const kit: Setup = { ...defaultSetup, keyboard: 'pok3r', mouse: 'mxErgo', charger: { model: 'anker737' } };

describe('new peripherals', () => {
  it('keeps the published sizes', () => {
    expect(keyboards.pok3r).toMatchObject({ width: 291, depth: 103 });
    expect(mice.mxErgo).toMatchObject({ width: 99.8, depth: 132.5, height: 51.4 });
  });

  it('lays out 61 keys on the POK3R', () => {
    expect(keyboardLayout('pok3r').keys).toHaveLength(61);
    expect(keyboardLayout('pok3r').knob).toBeUndefined();
  });

  it('reserves more room beside the keyboard for the trackball', () => {
    expect(keyboardFootprint('pok3r', 'mxErgo').right).toBeGreaterThan(keyboardFootprint('pok3r', 'superlight').right + 30);
  });

  it.each(deskIds)('places the charger clear of the keyboard and trackball on the %s desk', (deskId) => {
    const setup = { ...kit, deskId };
    const charger = devicePositions(setup).charger!;
    const f = footprint(setup, 'charger')!;
    const rect = { left: charger.position[0] - f.left, right: charger.position[0] + f.right,
      back: charger.position[1] - f.back, front: charger.position[1] + f.front };
    expect(keyboardFits(setup, setup.deviceOffset ?? [0, 0])).toBe(true);
    expect(rect.left).toBeLessThan(0);
    expect(moveTableDevice(setup, 'charger', [0, 300])?.position).not.toEqual([0, 300]);
  });

  it('round-trips through saved setups and share links, and keeps older mice readable', () => {
    expect(parseSetup(kit)).toMatchObject({ keyboard: 'pok3r', mouse: 'mxErgo', charger: { model: 'anker737' } });
    expect(sharedSetup(shareHash(kit))).toMatchObject({ mouse: 'mxErgo', charger: { model: 'anker737' } });
    expect(parseSetup({ ...defaultSetup, version: 25, keyboard: 'q1', mouse: true }).mouse).toBe(true);
    expect(() => parseSetup({ ...defaultSetup, version: 25, keyboard: 'q1', mouse: 'mxErgo' })).toThrow();
    expect(() => parseSetup({ ...kit, mouse: 'trackpad' })).toThrow();
  });
});

describe('desk spaces', () => {
  it('adds a work zone that devices are kept off', () => {
    const zone = addSpace(kit, 'zone')!;
    const setup = { ...kit, spaces: [zone] };
    const charger = devicePositions(setup).charger!;
    const f = footprint(setup, 'charger')!;
    expect(overlaps(spaceRect(zone), { left: charger.position[0] - f.left, right: charger.position[0] + f.right,
      back: charger.position[1] - f.back, front: charger.position[1] + f.front })).toBe(false);
    const bare = { ...kit, charger: undefined };
    expect(keyboardFits(bare, [zone.position[0], 0])).toBe(true);
    expect(keyboardFits({ ...bare, spaces: [zone] }, [zone.position[0], 0])).toBe(false);
  });

  it('keeps spaces apart when moved or resized', () => {
    const first = addSpace(kit, 'notebook')!;
    const second = addSpace({ ...kit, spaces: [first] }, 'mug')!;
    const setup = { ...kit, spaces: [first, second] };
    expect(overlaps(spaceRect(first), spaceRect(second))).toBe(false);
    const moved = moveSpace(setup, 1, first.position)!;
    expect(overlaps(spaceRect(first), spaceRect({ ...second, position: moved }))).toBe(false);
    const grown = resizeSpace(setup, 1, { width: 300, depth: 300, height: 100 })!;
    expect(overlaps(spaceRect(first), spaceRect(grown))).toBe(false);
    expect(resizeSpace(setup, 1, { width: 1200, depth: 600, height: 100 })).toBeUndefined();
  });

  it('reports less free desk once a zone is reserved', () => {
    const before = freeDeskArea(kit);
    const after = freeDeskArea({ ...kit, spaces: [addSpace(kit, 'zone')!] });
    expect(before.share).toBeGreaterThan(0);
    expect(before.share).toBeLessThanOrEqual(1);
    expect(after.share).toBeLessThan(before.share - 0.05);
    expect(before.largest.width * before.largest.depth).toBeGreaterThan(0);
  });

  it('validates saved spaces', () => {
    const spaces = [addSpace(kit, 'zone')!];
    expect(sharedSetup(shareHash({ ...kit, spaces }))?.spaces).toEqual(spaces);
    expect(() => parseSetup({ ...kit, spaces: [{ ...spaces[0], height: 50 }] })).toThrow();
    expect(() => parseSetup({ ...kit, spaces: [{ ...spaces[0], kind: 'sofa' }] })).toThrow();
    expect(() => parseSetup({ ...kit, spaces: [{ ...spaces[0], width: 5 }] })).toThrow();
    expect(parseSetup({ ...kit, spaces: [] }).spaces).toBeUndefined();
  });
});

describe('Apple and Logitech additions', () => {
  it('lays out the Apple keyboards with Apple key counts', () => {
    expect(keyboardLayout('magic').keys).toHaveLength(78);
    expect(keyboardLayout('magicNumeric').keys.length).toBeGreaterThan(100);
    expect(keyboards.magicNumeric).toMatchObject({ width: 418.7, depth: 114.9 });
  });

  it('keeps the published mouse sizes, with length front to back', () => {
    expect(mice.mxMaster).toMatchObject({ width: 84.3, depth: 124.9, height: 51 });
    expect(mice.mxVertical).toMatchObject({ width: 79, depth: 120, height: 78.5 });
    expect(mice.g502x).toMatchObject({ width: 79.2, depth: 131.4, height: 41.1 });
  });

  it.each(deskIds)('places a Mac Studio clear of the keyboard on the %s desk', (deskId) => {
    const setup: Setup = { ...defaultSetup, deskId, keyboard: 'magic', mouse: 'mxMaster', mac: { model: 'studio' } };
    expect(devicePositions(setup).mac?.surface).toBe('desk');
    expect(footprint(setup, 'mac')).toMatchObject({ left: 98.5, height: 95 });
    expect(keyboardFits(setup, [0, 0])).toBe(true);
  });

  it('round-trips the new models through share links', () => {
    const setup: Setup = { ...defaultSetup, keyboard: 'magicNumeric', mouse: 'lift', mac: { model: 'mini' } };
    expect(sharedSetup(shareHash(setup))).toMatchObject({ keyboard: 'magicNumeric', mouse: 'lift', mac: { model: 'mini' } });
    expect(() => parseSetup({ ...setup, mac: { model: 'pro' } })).toThrow();
  });
});
