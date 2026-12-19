import { expect, it } from 'vitest';
import { deskIds, getDesk } from '../src/catalog';
import { tabletopSpeakerBounds } from '../src/contact';
import { clampDeviceOffset, desktopDevicePlacement } from '../src/desktopDevices';
import { deskGeometry } from '../src/geometry';
import { headOffset, makeLayout, screenRig, screenSize } from '../src/monitors';
import { riserSpec } from '../src/riser';
import { deskLaptops, laptopFootprint, verticalStand } from '../src/tabletopLaptop';
import { defaultSetup, parseSetup, type Setup } from '../src/setup';
import { shareHash, sharedSetup } from '../src/sharing/links';
import { overlaps, surfaceBounds } from '../src/surfacePlacement';
import { devicePositions, footprint, keyboardFits, moveTableDevice, tabletop } from '../src/tabletop';

const riser = { id: riserSpec.id, x: 0 };
const pair: Setup = {
  ...defaultSetup,
  keyboard: 'q6',
  mouse: true,
  hub: { model: 'owc' },
  audioInterface: { model: 'm2' },
};

it.each(deskIds)('fits both devices on the %s desktop and keeps them clear of the keyboard', (deskId) => {
  const setup: Setup = {
    ...pair, deskId, riser,
    hub: { model: 'owc', position: [-360, 160] },
    audioInterface: { model: 'm2', position: [-360, 160] },
  };
  const positions = devicePositions(setup);
  expect(positions.audioInterface?.position).toEqual([-360, 160]);
  expect(positions.hub?.position).not.toEqual([-360, 160]);
  expect(keyboardFits(setup, [0, 0])).toBe(true);
  const edge = moveTableDevice(setup, 'hub', [9999, 9999])!;
  expect(edge.position[0] + tabletop.hub.owc.width / 2).toBeLessThanOrEqual(getDesk(deskId).width / 2 - 8);
  expect(edge.position[1] + tabletop.hub.owc.depth / 2).toBeLessThanOrEqual(deskGeometry(deskId, 0).front - 8);
});

it('keeps the other device still when dragging and blocks keyboard overlap', () => {
  const { hub, audioInterface } = devicePositions(pair);
  const next = moveTableDevice(pair, 'hub', audioInterface!.position);
  expect(next?.position).not.toEqual(audioInterface!.position);
  expect(devicePositions({ ...pair, hub: { model: 'owc', ...next } }).audioInterface).toEqual(audioInterface);
  const { z } = desktopDevicePlacement(pair.deskId, 'q6');
  expect(keyboardFits(pair, [hub!.position[0], hub!.position[1] - z])).toBe(false);
});

it('uses the opening between the supports and accounts for the device height', () => {
  const setup: Setup = {
    ...defaultSetup, riser,
    hub: { model: 'element', position: [120, -115] },
    audioInterface: { model: 'm2', position: [-80, -115] },
  };
  expect(devicePositions(setup).hub?.position).toEqual([120, -115]);
  expect(devicePositions(setup).audioInterface?.position).toEqual([-80, -115]);
  expect(moveTableDevice(setup, 'audioInterface', [305, -155])?.position).not.toEqual([305, -155]);
  const tall = { ...setup, hub: { model: 'ts4', position: [120, -115] } } satisfies Setup;
  expect(devicePositions(tall).hub?.position[1]).toBeGreaterThan(-115);
  const dz = -130 - desktopDevicePlacement(setup.deskId, 'q4').z;
  expect(clampDeviceOffset(setup.deskId, 'q4', [-60, dz], setup)).toEqual([-60, dz]);
  expect(clampDeviceOffset(setup.deskId, 'q4', [200, dz], setup)).not.toEqual([200, dz]);
});

it('lets devices slide under a monitor only when the lower bezel clears them', () => {
  const monitors = makeLayout('single');
  const setup: Setup = { ...defaultSetup, monitors, audioInterface: { model: 'scarlett' } };
  const screen = monitors.screens[0];
  const [x, y, z] = screenRig(monitors, 0, setup.deskId).vesa;
  const target: [number, number] = [x, z + headOffset + screen.depth / 2];
  const setBottom = (mm: number) => {
    screen.offsetY = y - screenSize(screen).height / 2 - mm;
  };
  setBottom(80);
  expect(moveTableDevice(setup, 'audioInterface', target)?.position).toEqual(target);
  setBottom(40);
  expect(moveTableDevice(setup, 'audioInterface', target)?.position).not.toEqual(target);
});

it.each(['element', 'owc', 'ts4'] as const)('can drag the %s onto the shelf and back down', (model) => {
  const setup: Setup = { ...defaultSetup, riser, hub: { model } };
  const bounds = surfaceBounds(setup, 'riser')!;
  const aim: [number, number] = [bounds.right, (bounds.front + bounds.back) / 2];
  const up = moveTableDevice(setup, 'hub', [200, 160], aim)!;
  expect(up.surface).toBe('riser');
  const raised: Setup = { ...setup, hub: { model, ...up } };
  const placed = devicePositions(raised).hub!;
  expect(placed.y).toBe(riserSpec.platformTop);
  expect(placed.position[0] + footprint(raised, 'hub')!.right).toBeLessThanOrEqual(bounds.right - 8);
  expect(devicePositions({ ...raised, riser: { ...riser, x: -60 } }).hub?.position[0]).toBeCloseTo(placed.position[0] - 60);
  const down = moveTableDevice(raised, 'hub', [0, 180], [0, bounds.front + 1])!;
  expect(down).toEqual({ position: [0, 180] });
  expect(devicePositions({ ...raised, riser: undefined }).hub?.y).toBe(0);
  expect(moveTableDevice({ ...setup, riser: undefined }, 'hub', [200, 160], aim)?.surface).toBeUndefined();
  expect(sharedSetup(shareHash(raised))).toEqual(raised);
});

it('allows shelf and desktop devices to overlap in plan only when vertically clear', () => {
  const setup: Setup = { ...defaultSetup, riser, hub: { model: 'owc', position: [0, -100] },
    audioInterface: { model: 'scarlett', position: [0, 0], surface: 'riser' } };
  expect(devicePositions(setup).hub?.position).toEqual([0, -100]);
  const shelf = devicePositions(setup).audioInterface!;
  const second = moveTableDevice(setup, 'hub', [0, 180], shelf.position)!;
  expect(second.surface).toBe('riser');
  expect(second.position).not.toEqual([0, 0]);
  expect(devicePositions({ ...setup, hub: { model: 'owc', ...second } }).audioInterface).toEqual(shelf);
});

it('keeps riser-mounted monitor clamps clear of devices on the shelf', () => {
  const monitors = { ...makeLayout('single'), mountSurface: 'riser' as const };
  const setup: Setup = { ...defaultSetup, monitors, riser, hub: { model: 'element' } };
  const rig = screenRig(monitors, 0, setup.deskId, riser);
  const bounds = surfaceBounds(setup, 'riser')!;
  const target: [number, number] = [rig.clampX, bounds.back + 55];
  const move = moveTableDevice(setup, 'hub', [200, 100], target)!;
  expect(move.surface).toBe('riser');
  const placed = devicePositions({ ...setup, hub: { model: 'element', ...move } }).hub!;
  expect(placed.position).not.toEqual(target);
});

it('loads older links and rejects invalid models and shelf placements', () => {
  expect(parseSetup({ ...defaultSetup, version: 21 })).toEqual(defaultSetup);
  const audioInterface = { model: 'scarlett', position: [0, 180] };
  expect(parseSetup({ ...defaultSetup, version: 22, audioInterface }).audioInterface).toEqual(audioInterface);
  for (const hub of [{ model: 'other' }, { model: 'element', surface: 'riser' },
    { model: 'element', surface: 'shelf', position: [0, 10] }, { model: 'ts4', position: [0, NaN] }]) {
    expect(() => parseSetup({ ...defaultSetup, hub })).toThrow(/device/);
  }
});

it.each(['macbook14', 'macbook16'] as const)('shares and places the %s in a front-to-back stand', model => {
  const setup: Setup = { ...defaultSetup, riser, laptop: { model } };
  const shelf = surfaceBounds(setup, 'riser')!;
  const aim: [number, number] = [0, shelf.front - 1];
  const move = moveTableDevice(setup, 'laptop', [300, 170], aim)!;
  expect(move.surface).toBe('riser');
  const raised = { ...setup, laptop: { model, ...move } };
  const placed = devicePositions(raised).laptop!;
  expect(placed).toMatchObject({ surface: 'riser', y: riserSpec.platformTop });
  expect(placed.position[1] + verticalStand.width / 2).toBeLessThan(shelf.front);
  expect(placed.position[1] + deskLaptops[model].width / 2).toBeGreaterThan(shelf.front);
  expect(sharedSetup(shareHash(raised))).toEqual(raised);
  expect(parseSetup({ ...raised, laptop: { ...raised.laptop, vertical: true } })).toEqual(raised);
  expect(parseSetup({ ...setup, version: 24 }).laptop).toBeUndefined();
  expect(() => parseSetup({ ...setup, laptop: { model, vertical: 'yes' } })).toThrow(/device/);
});

it('resolves a laptop clipping an angled speaker as a default or dragged desktop placement', () => {
  const setup: Setup = { ...defaultSetup, speakerStands: true, speakerModel: 'mr3',
    speakerAim: [{ yaw: 20, tilt: 0 }, { yaw: -20, tilt: -10 }], laptop: { model: 'macbook16' } };
  const withoutSpeakers = devicePositions({ ...setup, speakerStands: undefined }).laptop!;
  const placed = devicePositions(setup).laptop!;
  const moved = moveTableDevice(setup, 'laptop', withoutSpeakers.position)!;
  const footprint = laptopFootprintFor(setup);
  const boxes = tabletopSpeakerBounds(setup, placed.y, placed.y + footprint.height);
  expect(boxes.some(box => overlaps(box, laptopArea(withoutSpeakers.position, footprint)))).toBe(true);
  for (const { position } of [placed, moved]) {
    expect(boxes.some(box => overlaps(box, laptopArea(position, footprint)))).toBe(false);
  }
});

it('keeps the tall laptop clear of an inward-angled speaker on the riser', () => {
  const setup: Setup = { ...defaultSetup, riser, speakerStands: true, speakerModel: 'mr3',
    speakerPositions: [-490, 490], speakerAim: [{ yaw: 40, tilt: 0 }, { yaw: -40, tilt: 0 }],
    laptop: { model: 'macbook16' } };
  const shelf = surfaceBounds(setup, 'riser')!;
  const aim: [number, number] = [shelf.right - 55, (shelf.back + shelf.front) / 2];
  const clear = moveTableDevice({ ...setup, speakerStands: undefined }, 'laptop', [300, 170], aim)!;
  const move = moveTableDevice(setup, 'laptop', [300, 170], aim)!;
  expect(move.surface).toBe('riser');
  expect(move.position).not.toEqual(clear.position);
  const placed = devicePositions({ ...setup, laptop: { model: 'macbook16', ...move } }).laptop!;
  const footprint = laptopFootprintFor(setup);
  const boxes = tabletopSpeakerBounds(setup, placed.y, placed.y + footprint.height);
  expect(boxes.some(box => overlaps(box, laptopArea(placed.position, footprint)))).toBe(false);
});

function laptopArea([x, z]: [number, number], f: ReturnType<typeof laptopFootprintFor>) {
  return { left: x - f.left, right: x + f.right, back: z - f.back, front: z + f.front };
}

function laptopFootprintFor(setup: Setup) {
  return laptopFootprint(setup.laptop!.model);
}
