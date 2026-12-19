import { describe, expect, it } from 'vitest';
import { deskIds, getDesk } from '../src/catalog';
import { clampDeviceOffset, desktopDevicePlacement, keyboardIds, keyboardLayout, keyboards, mouseSpec } from '../src/desktopDevices';
import { defaultSetup, parseSetup } from '../src/setup';

describe('Desktop device previews', () => {
  it.each(keyboardIds)('fits the %s key layout inside its case without overlapping caps', (id) => {
    const { width, depth } = keyboards[id];
    const { keys } = keyboardLayout(id);
    keys.forEach((key, index) => {
      expect(Math.abs(key.x) + key.width / 2).toBeLessThan(width / 2);
      expect(Math.abs(key.z) + key.depth / 2).toBeLessThan(depth / 2);
      for (const other of keys.slice(index + 1)) {
        expect(Math.abs(key.x - other.x) < (key.width + other.width) / 2 &&
          Math.abs(key.z - other.z) < (key.depth + other.depth) / 2).toBe(false);
      }
    });
  });

  it.each(deskIds)('leaves space for the full-size keyboard and mouse on %s', (deskId) => {
    const desk = getDesk(deskId);
    const { z, mouseX } = desktopDevicePlacement(deskId, 'q6');
    expect(mouseX + mouseSpec.width / 2).toBeLessThan(desk.width / 2);
    expect(mouseX - mouseSpec.width / 2).toBeGreaterThan(keyboards.q6.width / 2);
    expect(z + keyboards.q6.depth / 2).toBeLessThan(desk.depth / 2);
  });

  it('persists the devices and migrates earlier setups', () => {
    const setup = { ...defaultSetup, keyboard: 'q6' as const, mouse: true as const };
    expect(parseSetup(JSON.parse(JSON.stringify(setup)))).toEqual(setup);
    expect(parseSetup({ ...setup, version: 14 })).toEqual(defaultSetup);
    const moved = { ...setup, deviceOffset: [35, -45] as [number, number] };
    expect(parseSetup(JSON.parse(JSON.stringify(moved)))).toEqual(moved);
    expect(parseSetup({ ...moved, version: 15 })).toEqual(setup);
  });

  it.each(keyboardIds)('pairs a saved %s keyboard with the mouse and keeps its position', keyboard => {
    const saved = { ...defaultSetup, keyboard, deviceOffset: [40, -30] };
    expect(parseSetup(saved)).toEqual({ ...saved, mouse: true });
  });

  it('pairs a legacy mouse with the 75% keyboard and leaves empty setups empty', () => {
    expect(parseSetup({ ...defaultSetup, mouse: true })).toEqual({ ...defaultSetup, keyboard: 'q1', mouse: true });
    expect(parseSetup(defaultSetup)).toEqual(defaultSetup);
  });

  it('keeps the shared footprint on the desktop and reserves space at the rear for riser columns', () => {
    const id = 'magnus-pro-compact';
    const z = desktopDevicePlacement(id, 'q6').z;
    const [right, front] = clampDeviceOffset(id, 'q6', [2000, 2000]);
    const [left, back] = clampDeviceOffset(id, 'q6', [-2000, -2000]);
    expect(right + desktopDevicePlacement(id, 'q6').mouseX + mouseSpec.width / 2).toBeLessThan(600);
    expect(left - keyboards.q6.width / 2).toBe(-592);
    expect(z + front + keyboards.q6.depth / 2).toBeLessThan(350);
    expect(clampDeviceOffset(id, 'q6', [0, -2000], { riser: { id: 'magnus-desk-riser', x: 0 } })[1]).toBeGreaterThan(back);
  });
});
