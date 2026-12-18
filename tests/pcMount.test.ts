import { describe, expect, it } from 'vitest';
import { deskIds } from '../src/catalog';
import { contacts, guardHeight } from '../src/contact';
import { makeLayout } from '../src/monitors';
import { pcCableRoutes } from '../src/pcCables';
import { pcCases, evo, defaultPcMount, pcMountGeometry, pcMountSpec } from '../src/pcMount';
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

  it.each(['black', 'white'] as const)('keeps the %s case finish independent of the desk', caseFinish => {
    const pcMount = { ...defaultPcMount, caseFinish };
    expect(parseSetup({ ...defaultSetup, pcMount }).pcMount).toEqual(pcMount);
    expect(() => parseSetup({ ...defaultSetup, pcMount: { ...pcMount, caseFinish: 'red' } })).toThrow(/case finish/);
  });

  it('preserves version 4 accessory choices and saves a matching finish or manual override', () => {
    const riser = { id: riserSpec.id, x: 0, finish: 'white' as const };
    const ethernet = { id: ethernetSpec.id, leg: 'left' as const };
    expect(parseSetup({ ...defaultSetup, version: 4, riser, ethernet })).toEqual({ ...defaultSetup, riser, ethernet });
    const setup = { ...defaultSetup, riser: { id: riserSpec.id, x: 0 }, armFinish: 'white' };
    expect(parseSetup(JSON.parse(JSON.stringify(setup)))).toEqual(setup);
  });
});

describe('O11 Dynamic EVO', () => {
  const mount = { ...defaultPcMount, model: 'o11d-evo' as const, ...evo.dimensions };
  it('keeps the published envelope on import', () => {
    expect(parseSetup({ ...defaultSetup, pcMount: mount }).pcMount).toEqual(mount);
    expect(() => parseSetup({ ...defaultSetup, pcMount: { ...mount, depth: 470 } })).toThrow(/case model/);
    expect(() => parseSetup({ ...defaultSetup, pcMount: { ...mount, model: 'unknown' } })).toThrow(/case model/);
  });

  it.each(deskIds)('seats the chassis between its feet and routes GPU and PSU on %s', deskId => {
    for (const leg of ['left', 'right'] as const) {
      const pcMount = { ...mount, leg };
      const { tower, support, minimumHeight } = pcMountGeometry(deskId, pcMount);
      expect(tower.size).toEqual([285, 459, 465]);
      expect(minimumHeight).toBe(613);
      expect(support.at[1] + 7.5).toBe(-minimumHeight + evo.feet);
      expect(contacts({ ...defaultSetup, deskId, pcMount })).toEqual([]);
      const routes = pcCableRoutes({ ...defaultSetup, deskId, pcMount, monitors: makeLayout('quad') })!;
      const [x, y, z] = tower.at;
      expect(routes.psu[0].toArray()).toEqual([x + evo.psuX, y + evo.psuY, z - 232.5]);
      routes.displays.forEach(({ gpu }, index) => {
        expect(gpu[0].toArray()).toEqual([x + evo.gpuX + (index - 1.5) * 24, y + evo.gpuY, z - 232.5]);
      });
    }
  });
});

describe('Mid-tower presets', () => {
  it.each([
    ['north', 215, 469, 447],
    ['h5-flow', 225, 465, 430],
    ['4000d-airflow', 230, 466, 453],
  ] as const)('fits and connects the %s on both mounting sides', (model, width, height, depth) => {
    const spec = pcCases[model];
    expect(spec.dimensions).toEqual({ width, height, depth });
    for (const leg of ['left', 'right'] as const) {
      const pcMount = { ...defaultPcMount, model, width, height, depth, leg, caseFinish: 'white' as const };
      const setup = { ...defaultSetup, pcMount };
      expect(parseSetup(JSON.parse(JSON.stringify(setup))).pcMount).toEqual(pcMount);
      expect(() => parseSetup({ ...setup, pcMount: { ...pcMount, width: width + 1 } })).toThrow(/case model/);
      for (const deskId of deskIds) {
        const { tower, minimumHeight, support } = pcMountGeometry(deskId, pcMount);
        expect(tower.size).toEqual([width, height, depth]);
        expect(support.at[1] + 7.5).toBe(-minimumHeight + spec.feet);
        expect(contacts({ ...setup, deskId })).toEqual([]);
        const routes = pcCableRoutes({ ...setup, deskId, monitors: makeLayout('dual') })!;
        const [x, y, z] = tower.at;
        expect(routes.psu[0].toArray()).toEqual([x + spec.psuX, y + spec.psuY, z - depth / 2]);
        expect(routes.displays).toHaveLength(2);
        routes.displays.forEach(({ gpu }) => {
          expect(gpu[0].z).toBe(z - depth / 2);
          expect(gpu[0].y).toBe(y + spec.gpuY);
          expect(Math.abs(gpu[0].x - x)).toBeLessThan(width / 2);
        });
      }
    }
  });
});
