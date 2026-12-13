import { describe, expect, it } from 'vitest';
import { deskIds } from '../src/catalog';
import { contacts, guardHeight } from '../src/contact';
import { defaultPcMount, pcMountGeometry, pcMountSpec } from '../src/pcMount';
import { defaultSetup, parseSetup } from '../src/setup';
import { riserSpec } from '../src/riser';
import { ethernetSpec } from '../src/ethernet';

describe('Premium PC Mount', () => {
  it.each(deskIds)('mounts inside either lifting column without a clash at normal height on %s', (deskId) => {
    const left = { ...defaultPcMount, leg: 'left' as const };
    const leftGeometry = pcMountGeometry(deskId, left);
    const rightGeometry = pcMountGeometry(deskId, defaultPcMount);
    expect(leftGeometry.tower.at[0]).toBe(-rightGeometry.tower.at[0]);
    expect(leftGeometry.tower.at[1]).toBe(rightGeometry.tower.at[1]);
    expect(contacts({ ...defaultSetup, deskId, pcMount: left })).toEqual([]);
    expect(contacts({ ...defaultSetup, deskId, pcMount: defaultPcMount,
      ethernet: { id: ethernetSpec.id, leg: 'right' },
    })).toEqual([]);
  });

  it('stops lowering at the support even with no monitors installed', () => {
    const pcMount = { ...defaultPcMount, height: pcMountSpec.height.max };
    const result = guardHeight({ ...defaultSetup, pcMount }, 650);
    expect(result.hit).toMatchObject({ first: 'PC mount support', second: 'floor' });
    expect(result.height).toBe(pcMountGeometry(defaultSetup.deskId, pcMount).minimumHeight);
    expect(contacts({ ...defaultSetup, height: result.height, pcMount })).toEqual([]);
  });

  it('round-trips PC dimensions and rejects impossible published widths and heights', () => {
    const setup = { ...defaultSetup, pcMount: defaultPcMount };
    expect(parseSetup(JSON.parse(JSON.stringify(setup)))).toEqual(setup);
    expect(() => parseSetup({ ...setup, pcMount: { ...defaultPcMount, width: 301 } })).toThrow(/PC mount/);
    expect(() => parseSetup({ ...setup, pcMount: { ...defaultPcMount, height: 353 } })).toThrow(/PC mount/);
  });

  it('preserves version 4 accessory choices and saves a matching finish or manual override', () => {
    const riser = { id: riserSpec.id, x: 0, finish: 'white' as const };
    const ethernet = { id: ethernetSpec.id, leg: 'left' as const };
    expect(parseSetup({ ...defaultSetup, version: 4, riser, ethernet })).toEqual({ ...defaultSetup, riser, ethernet });
    const setup = { ...defaultSetup, riser: { id: riserSpec.id, x: 0 }, armFinish: 'white' };
    expect(parseSetup(JSON.parse(JSON.stringify(setup)))).toEqual(setup);
  });
});
