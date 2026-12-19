import { makeLayout, screenRig, screenSize, headOffset } from '../src/monitors';
import { clampDeviceOffset, desktopDevicePlacement } from '../src/desktopDevices';
import { expect, it } from 'vitest';
import { deskIds, getDesk } from '../src/catalog';
import { deskGeometry } from '../src/geometry';
import { defaultSetup, parseSetup, type Setup } from '../src/setup';
import { shareHash, sharedSetup } from '../src/sharing/links';
import { riserSpec } from '../src/riser';
import { devicePositions, keyboardFits, moveTableDevice, tabletop } from '../src/tabletop';

const pair: Setup = {
  ...defaultSetup,
  keyboard: 'q6',
  mouse: true,
  charger: { model: 'belkin' },
  audioInterface: { model: 'm2' },
};

it.each(deskIds)(
  'keeps both accessories on %s with a full keyboard, riser and occupied starting positions',
  (deskId) => {
    for (const model of ['anker', 'belkin'] as const)
      for (const audio of ['m2', 'scarlett'] as const) {
        for (const x of [-500, 0, 500]) {
          const setup: Setup = {
            ...pair,
            deskId,
            riser: { id: riserSpec.id, x },
            charger: { model, position: [0, 200] },
            audioInterface: { model: audio, position: [0, 200] },
          };
          const { charger, audioInterface } = devicePositions(setup);
          expect(charger).toBeDefined();
          expect(audioInterface).toBeDefined();
          expect(keyboardFits(setup, [0, 0])).toBe(true);
          const stand = tabletop.charger[model],
            box = tabletop.audioInterface[audio];
          const [cx, cz] = charger!,
            [ax, az] = audioInterface!;
          expect(
            Math.abs(cx - ax) >= (stand.width + box.width) / 2 ||
              Math.abs(cz - az) >= (stand.depth + box.depth) / 2,
          ).toBe(true);
          const edge = moveTableDevice(setup, 'charger', [9999, 9999])!;
          expect(edge[0] + stand.width / 2).toBeLessThanOrEqual(getDesk(deskId).width / 2 - 8);
          expect(edge[1] + stand.depth / 2).toBeLessThanOrEqual(deskGeometry(deskId, 0).front - 8);
        }
      }
  },
);

it('keeps the other device still when dragging and blocks keyboard overlap', () => {
  const { charger, audioInterface } = devicePositions(pair);
  const position = moveTableDevice(pair, 'charger', audioInterface!);
  expect(position).not.toEqual(audioInterface);
  expect(devicePositions({ ...pair, charger: { model: 'belkin', position } }).audioInterface).toEqual(
    audioInterface,
  );
  expect(keyboardFits(pair, [charger![0], -80])).toBe(false);
});

it('round-trips both devices without altering older shared links', () => {
  const setup: Setup = {
    ...pair,
    charger: { model: 'anker', position: [123.45, 0] },
    audioInterface: { model: 'scarlett', position: [-340, 50] },
  };
  expect(sharedSetup(shareHash(setup))).toEqual(setup);
  expect(parseSetup({ ...defaultSetup, version: 21 })).toEqual(defaultSetup);
  for (const invalid of [{ model: 'm2' }, { model: '__proto__' }, { model: 'anker', position: [NaN, 0] }, null]) {
    expect(() => parseSetup({ ...setup, charger: invalid })).toThrow(/device/);
  }
});

it('uses the opening between the supports and accounts for mat thickness', () => {
  const s: Setup = {
    ...defaultSetup,
    riser: { id: riserSpec.id, x: 0 },
    charger: { model: 'anker', position: [120, -115] },
    audioInterface: { model: 'm2', position: [-80, -115] },
  };
  expect(devicePositions(s)).toEqual({ charger: [120, -115], audioInterface: [-80, -115] });
  expect(devicePositions({ ...s, magpad: { design: 'black' } }).charger).not.toEqual([120, -115]);
  expect(moveTableDevice({ ...s, charger: { model: 'belkin' } }, 'charger', [120, -115])![1]).toBeGreaterThan(-50);
  expect(moveTableDevice(s, 'audioInterface', [305, -155])).not.toEqual([305, -155]);
  const dz = -130 - desktopDevicePlacement(s.deskId, 'q4').z;
  expect(clampDeviceOffset(s.deskId, 'q4', [-60, dz], s)).toEqual([-60, dz]);
  expect(clampDeviceOffset(s.deskId, 'q4', [200, dz], s)).not.toEqual([200, dz]);
});

it('lets devices slide under a monitor only when the lower bezel clears them', () => {
  const monitors = makeLayout('single');
  const s: Setup = {
    ...defaultSetup,
    monitors,
    charger: { model: 'belkin' },
    audioInterface: { model: 'scarlett' },
  };
  const screen = monitors.screens[0];
  const [x, y, z] = screenRig(monitors, 0, s.deskId).vesa;
  const target: [number, number] = [x, z + headOffset + screen.depth / 2];
  const setBottom = (mm: number) => {
    screen.offsetY = y - screenSize(screen).height / 2 - mm;
  };
  setBottom(150);
  expect(moveTableDevice(s, 'charger', target)).toEqual(target);
  setBottom(80);
  expect(moveTableDevice(s, 'charger', target)).not.toEqual(target);
  expect(moveTableDevice(s, 'audioInterface', target)).toEqual(target);
  setBottom(40);
  expect(moveTableDevice(s, 'audioInterface', target)).not.toEqual(target);
});

it.each(['element', 'owc', 'ts4'] as const)('fits and shares the %s alongside other devices', (model) => {
  for (const deskId of deskIds) {
    const setup: Setup = {
      ...pair,
      deskId,
      hub: { model, position: [0, -115] },
      riser: { id: riserSpec.id, x: 0 },
    };
    const points = devicePositions(setup);
    expect(points.hub).toBeDefined();
    if (model === 'ts4') expect(points.hub![1]).toBeGreaterThan(-115);
    else expect(points.hub).toEqual([0, -115]);
    for (const kind of ['charger', 'audioInterface'] as const) {
      expect(points[kind]).toBeDefined();
      expect(moveTableDevice(setup, 'hub', points[kind]!)).not.toEqual(points[kind]);
      expect(moveTableDevice(setup, kind, points.hub!)).not.toEqual(points.hub);
    }
    expect(sharedSetup(shareHash(setup))).toEqual(setup);
  }
});

it('loads pre-hub links and rejects invalid hub data', () => {
  expect(parseSetup({ ...pair, version: 22 })).toEqual(pair);
  expect(() => parseSetup({ ...pair, hub: { model: 'anker' } })).toThrow(/device/);
});
