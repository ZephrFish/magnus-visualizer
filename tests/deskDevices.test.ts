import { describe, expect, it } from 'vitest';
import { deskIds } from '../src/catalog';
import { keyboardLayout } from '../src/desktopDevices';
import { makeLayout } from '../src/monitors';
import { defaultSetup, parseSetup, type Setup } from '../src/setup';
import { shareHash, sharedSetup } from '../src/sharing/links';
import { devicePositions, footprint, moveTableDevice } from '../src/tabletop';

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

describe('ZSA Voyager', () => {
  it('has 26 keys on each half', () => {
    const keys = keyboardLayout('voyager').keys;
    expect(keys.filter(k => k.x < 0)).toHaveLength(26);
    expect(keys.filter(k => k.x > 0)).toHaveLength(26);
  });
});

describe('PC on or under the desk', () => {
  it('saves either placement', () => {
    const under = { ...defaultSetup, pcMount: { id: 'premium-pc-mount', leg: 'right', width: 215, height: 469, depth: 447, model: 'north' } };
    expect(sharedSetup(shareHash(parseSetup({ ...defaultSetup, pc: { model: 'north' } })))?.pc?.model).toBe('north');
    expect(sharedSetup(shareHash(parseSetup(under)))?.pcMount?.model).toBe('north');
  });
});
