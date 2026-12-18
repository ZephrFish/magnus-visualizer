import { describe, expect, it } from 'vitest';
import { deskIds } from '../src/catalog';
import { makeLaptopLayout, makeLayout } from '../src/monitors';
import { pcCableRoutes } from '../src/pcCables';
import { defaultPcMount, pcMountGeometry } from '../src/pcMount';
import { hasCables, powerStripGeometry, rgbOutlet } from '../src/powerStrip';
import { defaultSetup } from '../src/setup';
import { trayGeometry } from '../src/geometry';
import { roundedCable } from '../src/monitorCables';

describe('Mounted PC wiring', () => {
  it('powers a standalone tower and skips laptop slots', () => {
    expect(pcCableRoutes(defaultSetup)).toBeUndefined();
    const setup = { ...defaultSetup, pcMount: defaultPcMount };
    expect(hasCables(setup)).toBe(true);
    expect(pcCableRoutes(setup)?.socket).toEqual(powerStripGeometry(setup.deskId).sockets[0]);
    expect(pcCableRoutes({ ...setup, monitors: makeLaptopLayout() })?.displays).toHaveLength(0);
  });

  it.each(deskIds)('routes four GPU leads and PSU over the tray lip on both sides of %s', deskId => {
    for (const leg of ['left', 'right'] as const) {
      const pcMount = { ...defaultPcMount, leg };
      const setup = { ...defaultSetup, deskId, monitors: makeLayout('quad'), pcMount };
      const { tower } = pcMountGeometry(deskId, pcMount);
      const routes = pcCableRoutes(setup)!;
      const tray = trayGeometry(deskId);
      expect(routes.socket).toEqual(powerStripGeometry(deskId).sockets[4]);
      expect(new Set(routes.displays.map(d => d.gpu[0].x)).size).toBe(4);
      for (const path of [routes.psu, ...routes.displays.map(d => d.gpu)]) {
        expect(path[0].z).toBe(tower.at[2] - pcMount.depth / 2);
        expect(Math.abs(path[0].x - tower.at[0])).toBeLessThan(pcMount.width / 2);
        expect(path.at(-1)!.z).toBeLessThan(tray.back);
        expect(path.at(-1)!.y).toBeGreaterThan(tray.rim);
      }
      for (const path of [routes.inside, ...routes.displays.map(d => d.inside)]) {
        for (const p of roundedCable(path)) expect(p.y).toBeGreaterThan(tray.floor);
      }
      expect(pcCableRoutes({ ...setup, height: 1100 })).toEqual(routes);
    }
  });

  it('leaves MAGRGB disconnected when six outlets are taken', () => {
    const setup = { ...defaultSetup, monitors: makeLayout('quad'), pcMount: defaultPcMount, magrgb: 'blue' as const };
    expect(rgbOutlet(setup)).toBe(5);
    expect(rgbOutlet({ ...setup, speakerStands: true })).toBeUndefined();
    expect(rgbOutlet({ ...setup, speakerStands: true, pcMount: undefined })).toBe(4);
  });
});
