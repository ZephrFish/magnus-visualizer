import { expect, it } from 'vitest';
import { deskIds, getDesk } from '../src/catalog';
import { deskGeometry, preview, trayGeometry } from '../src/geometry';
import { roundedCable } from '../src/monitorCables';
import { riserSpec } from '../src/riser';
import { defaultSetup, type Setup } from '../src/setup';
import { devicePositions, footprint } from '../src/tabletop';
import { tabletopCableRoutes } from '../src/tabletopCableRoutes';

it.each(deskIds)('starts both devices near the rear corners of the %s desktop', (deskId) => {
  const setup: Setup = { ...defaultSetup, deskId, hub: { model: 'owc' }, audioInterface: { model: 'm2' } };
  const { split } = deskGeometry(deskId, 0);
  const positions = devicePositions(setup);
  for (const kind of ['hub', 'audioInterface'] as const) {
    const p = positions[kind]!;
    expect(p.surface).toBe('desk');
    expect(p.position[1] - footprint(setup, kind)!.back - split).toBeCloseTo(34);
    expect(Math.abs(p.position[0])).toBeGreaterThan(getDesk(deskId).width / 4);
  }
  expect(positions.hub!.position[0]).toBeLessThan(0);
  expect(positions.audioInterface!.position[0]).toBeGreaterThan(0);
  expect(devicePositions({ ...setup, hub: { model: 'owc', position: [0, 150] } }).hub?.position).toEqual([0, 150]);
});

it.each(deskIds)('routes %s desktop and shelf leads through the cable gap into the tray', (deskId) => {
  const tray = trayGeometry(deskId);
  const { split } = deskGeometry(deskId, 0);
  const base = { ...defaultSetup, deskId, riser: { id: riserSpec.id, x: 0 } };
  for (const [hub, audioInterface] of [['element', 'scarlett'], ['owc', 'm2'], ['ts4', 'scarlett']] as const) {
    const desktop: Setup = { ...base, hub: { model: hub }, audioInterface: { model: audioInterface } };
    const shelf: Setup = { ...base, hub: { model: hub, surface: 'riser', position: [-150, 0] },
      audioInterface: { model: audioInterface, surface: 'riser', position: [150, 0] } };
    const lower = tabletopCableRoutes(desktop);
    const raised = tabletopCableRoutes(shelf);
    for (const [index, route] of raised.entries()) {
      expect(route.port.y - lower[index].port.y).toBeCloseTo(riserSpec.platformTop);
      expect(route.path[0]).toBe(route.port);
    }
    for (const route of [...lower, ...raised]) {
      const end = route.inside.at(-1)!;
      expect(end.y).toBeGreaterThan(tray.floor);
      expect(end.y).toBeLessThan(tray.rim);
      expect(end.z).toBeGreaterThan(tray.back);
      expect(end.z).toBeLessThan(split);
      expect(Math.abs(end.x)).toBeLessThan(tray.length / 2);
      const samples = roundedCable(route.path);
      for (const y of [-10, -25]) {
        const index = samples.findIndex((point, i) => i > 0 && samples[i - 1].y > y && point.y <= y);
        expect(index).toBeGreaterThan(0);
        const above = samples[index - 1];
        const below = samples[index];
        const z = above.clone().lerp(below, (above.y - y) / (above.y - below.y)).z;
        expect(z + route.radius).toBeLessThan(split);
        expect(z - route.radius).toBeGreaterThan(split - preview.coverCableGap);
      }
    }
  }
  expect(tabletopCableRoutes(base)).toEqual([]);
});
