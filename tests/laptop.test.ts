import { describe, expect, it } from 'vitest';
import { deskIds } from '../src/catalog';
import { contacts, guardMonitors, withPose } from '../src/contact';
import { acceptsLaptop, laptopSpec } from '../src/laptop';
import { changeMountedDevice, changeSingleMount, makeLaptopLayout, makeLayout, tiltRange } from '../src/monitors';
import { fitRiser } from '../src/riserFit';
import { defaultSetup, parseSetup } from '../src/setup';

describe('Laptop Mount Attachment', () => {
  it.each(deskIds)('starts clear of the desk and closed lid on %s', (deskId) => {
    const setup = { ...defaultSetup, deskId, monitors: makeLaptopLayout() };
    expect(contacts(setup)).toEqual([]);
    expect(parseSetup(JSON.parse(JSON.stringify(setup)))).toEqual(setup);
  });

  it.each(['dual', 'stacked'] as const)('replaces one compatible arm payload in the %s layout', (preset) => {
    const monitors = makeLayout(preset);
    const index = monitors.screens.length - 1;
    const changed = changeMountedDevice(monitors, index, true);
    expect(changed.screens[index].laptop).toBe(true);
    expect(changed.screens[0]).toBe(monitors.screens[0]);
    expect(guardMonitors({ ...defaultSetup, monitors }, changed).hit).toBeUndefined();
  });

  it('retains the programmed head tilt limits and rejects Heavy Duty and tray roll', () => {
    const monitors = makeLaptopLayout();
    expect(acceptsLaptop('heavy')).toBe(false);
    expect(changeSingleMount(monitors, 'heavy')).toBe(monitors);
    expect(tiltRange('single', true).min).toBe(90 - laptopSpec.maxAngleFromLevel);
    const rolled = withPose(monitors, 0, { ...monitors.screens[0].pose, roll: 5 });
    expect(() => parseSetup({ ...defaultSetup, monitors: rolled })).toThrow(/joint angle/);
    const heavy = makeLayout('ultrawide');
    expect(changeMountedDevice(heavy, 0, true)).toBe(heavy);
  });

  it('checks for laptop contact while sliding a separate mount across the neighboring arm', () => {
    const monitors = changeMountedDevice(makeLayout('dual', 'single', 'separate'), 0, true);
    const setup = { ...defaultSetup, monitors };
    expect(contacts(setup)).toEqual([]);
    const result = guardMonitors(setup, { ...monitors, clampPositions: { 0: 550 } });
    expect(result.hit?.first + ' ' + result.hit?.second).toContain('laptop');
    expect(contacts({ ...setup, monitors: result.monitors })).toEqual([]);
  });

  it('fits an added riser while keeping the laptop tilt', () => {
    const setup = { ...defaultSetup, monitors: makeLaptopLayout() };
    const result = fitRiser(setup);
    expect(result.placement?.monitors.screens[0].laptop).toBe(true);
    expect(result.placement?.monitors.screens[0].pose.tilt).toBe(setup.monitors.screens[0].pose.tilt);
    expect(contacts({ ...setup, ...result.placement })).toEqual([]);
  });
});
