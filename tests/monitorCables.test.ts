import { describe, expect, it } from 'vitest';
import { deskIds, getDesk } from '../src/catalog';
import { withPose } from '../src/contact';
import { coverGeometry, coverRotation, deskGeometry, preview, trayGeometry } from '../src/geometry';
import { cableRadius, monitorCableRoute, roundedCable } from '../src/monitorCables';
import { changeMountSurface, makeLaptopLayout, makeLayout } from '../src/monitors';
import { hasCables, powerStripGeometry, powerStripSpec } from '../src/powerStrip';
import { riserGeometry, riserSpec } from '../src/riser';
import { defaultSetup, parseSetup } from '../src/setup';

describe('Monitor cables', () => {
  it.each(deskIds)('passes between the desktop and modeled cover throughout its sweep on %s', (deskId) => {
    const route = monitorCableRoute(makeLayout('single'), 0, deskId)!;
    const { back, split } = deskGeometry(deskId, 0);
    const pivotZ = back + preview.coverPivotInset;
    const frontRun = coverGeometry(deskId).panelDepth - preview.coverPivotInset;
    const lowEdge = preview.coverPivotDrop - preview.coverThickness;
    const highEdge = preview.coverPivotDrop;
    for (let percent = 0; percent <= 100; percent++) {
      const angle = coverRotation(percent);
      const front = Math.max(lowEdge * Math.sin(angle), highEdge * Math.sin(angle));
      expect(pivotZ + frontRun * Math.cos(angle) + front + cableRadius).toBeLessThan(route.entry.z);
    }
    const points = roundedCable(route.points);
    const enteringSlot = points.filter((p) => p.y >= -getDesk(deskId).thickness && p.y <= 0);
    for (const point of enteringSlot) {
      expect(point.z + cableRadius).toBeLessThan(split);
      expect(point.x).toBe(route.entry.x);
    }
    expect(points[points.length - 1].y).toBe(powerStripGeometry(deskId).top + 11);
  });

  it('follows the rotated monitor port while keeping the same tray entry', () => {
    const { deskId } = defaultSetup;
    const layout = makeLayout('single');
    const initial = monitorCableRoute(layout, 0, deskId)!;
    const rotated = withPose(layout, 0, { ...layout.screens[0].pose, yaw: 40, tilt: 16 });
    const route = monitorCableRoute(rotated, 0, deskId)!;
    expect(route.socket.distanceTo(initial.socket)).toBeGreaterThan(5);
    expect(route.entry).toEqual(initial.entry);
    expect(roundedCable(route.points).every((point) => point.toArray().every(Number.isFinite))).toBe(true);
  });

  it('routes each shared arm down an independent lane', () => {
    for (const preset of ['dual', 'quad'] as const) {
      const layout = makeLayout(preset);
      const lanes = layout.screens.map((_, index) => monitorCableRoute(layout, index, defaultSetup.deskId)?.entry.x);
      expect(new Set(lanes).size).toBe(layout.screens.length);
    }
  });

  it.each(deskIds)('routes behind the riser and clears the shelf and lid on %s', (deskId) => {
    const riser = { id: riserSpec.id, x: 0 };
    const monitors = changeMountSurface(makeLayout('single'), 'riser');
    const route = monitorCableRoute(monitors, 0, deskId, riser)!;
    const shelf = riserGeometry(deskId, riser.x);
    const rear = shelf.platform[3][0];
    const closed = roundedCable(route.points);
    expect(closed.some(({ x, y, z }) => x === route.entry.x && y < shelf.underside && z < rear + 15)).toBe(true);
    const { split } = deskGeometry(deskId, 0);
    expect(route.entry.z).toBeGreaterThan(trayGeometry(deskId).back);
    expect(route.trayPoints[0].y - cableRadius).toBeGreaterThan(trayGeometry(deskId).rim);
    const anchored = monitorCableRoute(monitors, 0, deskId, riser, undefined, true)!;
    expect(anchored.anchor).toEqual([route.entry.x, (shelf.top + shelf.underside) / 2,
      (rear + shelf.platform[0][0]) / 2]);
    expect(anchored.anchorRotation).toBeLessThan(-Math.PI / 2);
    expect(anchored.points).toEqual(route.points);
    const hingeZ = deskGeometry(deskId, 0).back + preview.coverPivotInset;
    const coverRun = coverGeometry(deskId).panelDepth - preview.coverPivotInset;
    // The cable stays still throughout the lid sweep.
    const samples = closed.flatMap((p, i) => {
      if (!i || p.y > 155 || p.y < -50) return [p];
      const count = Math.ceil(p.distanceTo(closed[i - 1]) / 2);
      return Array.from({ length: count }, (_, j) => p.clone().lerp(closed[i - 1], j / count));
    });
    for (const point of samples) {
      if (point.y > -25 && point.y <= 0) {
        expect(point.z + cableRadius).toBeLessThan(split);
        expect(point.z - cableRadius).toBeGreaterThan(split - preview.coverCableGap);
      }
      for (const { at, size } of shelf.collisions) {
        expect(point.toArray().every((value, axis) => Math.abs(value - at[axis]) < size[axis] / 2 + cableRadius)).toBe(false);
      }
      for (let percent = 0; percent <= 100; percent++) {
        const angle = coverRotation(percent);
        const y = point.y + preview.coverPivotDrop;
        const z = point.z - hingeZ;
        const localY = y * Math.cos(angle) + z * Math.sin(angle);
        const localZ = z * Math.cos(angle) - y * Math.sin(angle);
        if (localZ >= -preview.coverPivotInset - cableRadius && localZ <= coverRun + cableRadius &&
          localY >= preview.coverPivotDrop - preview.coverThickness - cableRadius &&
          localY <= preview.coverPivotDrop + cableRadius) throw new Error('Lid collision at ' + percent + '%: ' + point.toArray());
      }
    }
    expect(monitorCableRoute(makeLaptopLayout(), 0, deskId)).toBeUndefined();
  });

  it('ignores the retired cable visibility field in saved setups', () => {
    const setup = { ...defaultSetup, monitors: makeLayout('dual') };
    expect(parseSetup({ ...setup, monitorCables: true })).toEqual(setup);
    expect(parseSetup({ ...defaultSetup, version: 8 })).toEqual(defaultSetup);
  });
});

describe('Power strip', () => {
  it('includes a strip with wired accessories without changing the saved preference', () => {
    expect(hasCables(defaultSetup)).toBe(false);
    expect(hasCables({ ...defaultSetup, monitors: makeLaptopLayout() })).toBe(false);
    expect(hasCables({ ...defaultSetup, monitors: makeLayout('single') })).toBe(true);
    expect(hasCables({ ...defaultSetup, speakerStands: true })).toBe(true);
    expect(hasCables({ ...defaultSetup, magrgb: 'off' })).toBe(true);
  });

  it.each(deskIds)('keeps automatic tray runs above the floor and below the lid on %s', deskId => {
    const layout = makeLayout('quad');
    const tray = trayGeometry(deskId);
    layout.screens.forEach((_, index) => {
      const route = monitorCableRoute(layout, index, deskId)!;
      expect(route.stripSocket).toEqual(powerStripGeometry(deskId).sockets[index]);
      for (const point of roundedCable(route.trayPoints)) {
        expect(point.y - cableRadius).toBeGreaterThanOrEqual(tray.floor);
        expect(point.y + cableRadius).toBeLessThan(-preview.coverThickness);
        if (deskId === 'magnus-pro-xxl' && Math.abs(point.x) < 31) {
          expect(point.y - cableRadius).toBeGreaterThan(tray.floor + 16);
        }
      }
    });
  });
  it.each(deskIds)('sits on the tray floor and feeds the left integrated outlet on %s', (deskId) => {
    const strip = powerStripGeometry(deskId);
    const tray = trayGeometry(deskId);
    const { legCenterX } = deskGeometry(deskId, 0);
    expect(strip.floor).toBe(tray.floor);
    expect(strip.left).toBeGreaterThan(-tray.length / 2);
    expect(strip.left + powerStripSpec.length).toBeLessThan(deskId === 'magnus-pro-xxl' ? -28 : tray.length / 2);
    expect(strip.z - powerStripSpec.depth / 2).toBeGreaterThan(tray.profile[1][0]);
    expect(strip.z + powerStripSpec.depth / 2).toBeLessThan(tray.profile[2][0]);
    expect(strip.top + 19 + cableRadius).toBeLessThan(-preview.coverThickness);
    expect(strip.outlet).toEqual([-legCenterX, preview.integratedOutlet.y,
      -preview.columnSetback - preview.legHeadRearOffset - preview.integratedOutlet.faceOffset]);
    expect(strip.feed.at(-1)).toEqual(strip.plug);
    expect(strip.plug[2]).toBeLessThan(strip.outlet[2]);
    expect(strip.feed.every(([, y, z]) => y >= tray.floor + 3.9 && z >= tray.profile[1][0])).toBe(true);
  });

  it('connects every monitor to a separate socket and leaves a laptop slot unused', () => {
    const { deskId } = defaultSetup;
    const strip = powerStripGeometry(deskId);
    const quad = makeLayout('quad');
    const plugged = quad.screens.map((_, index) => monitorCableRoute(quad, index, deskId, undefined, strip)!);
    expect(plugged.map((route) => route.stripSocket)).toEqual(strip.sockets.slice(0, 4));
    for (const route of plugged) {
      const [x, y, z] = route.stripSocket!;
      expect(route.trayPoints.at(-1)?.toArray()).toEqual([x, y + 11, z]);
      expect(route.trayPoints[0].toArray()).toEqual([route.entry.x, -43, route.entry.z]);
    }
    const mixed = { ...quad, screens: [{ ...quad.screens[0], laptop: makeLaptopLayout().screens[0].laptop }, ...quad.screens.slice(1)] };
    expect(monitorCableRoute(mixed, 0, deskId, undefined, strip)).toBeUndefined();
    expect(monitorCableRoute(mixed, 1, deskId, undefined, strip)?.stripSocket).toEqual(strip.sockets[0]);
  });

  it('round-trips the strip and ignores retired visibility in older setups', () => {
    const setup = { ...defaultSetup, powerStrip: true as const };
    expect(parseSetup(JSON.parse(JSON.stringify(setup)))).toEqual(setup);
    expect(parseSetup({ ...setup, version: 9, monitorCables: true })).toEqual(defaultSetup);
    expect(() => parseSetup({ ...setup, powerStrip: false })).toThrow(/power strip settings/);
  });
});
