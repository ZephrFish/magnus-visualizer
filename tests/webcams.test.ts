import { expect, it } from 'vitest';
import { ergoArchGeometry, ergoArchSpec } from '../src/ergoArch';
import { makeLayout, makeLaptopLayout, screenRig } from '../src/monitors';
import { defaultPcMount, pcMountGeometry } from '../src/pcMount';
import { defaultSetup, parseSetup } from '../src/setup';
import { shareHash, sharedSetup } from '../src/sharing/links';
import { adapter, webcamFit, webcams } from '../src/webcams';
import { webcamCable } from '../src/webcamCable';

it.each(['brio500','c920s'] as const)('keeps %s on the ErgoArch magnetic mount throughout travel', webcam => {
  const spec = webcams[webcam];
  expect(spec.mass).toBeLessThanOrEqual(adapter.limit);
  expect(spec.clipWidth).toBeLessThanOrEqual(adapter.width);
  for (const preset of ['single','ultrawide','stacked'] as const) {
    const monitors = makeLayout(preset);
    for (const screen of monitors.screens) {
      for (const offset of [-100,0,100]) {
        const { light } = ergoArchGeometry(screen,offset);
        const fit = webcamFit(screen,webcam,offset);
        expect(fit.seat[1]-adapter.rise).toBeCloseTo(light[1]+ergoArchSpec.diameter/2);
        expect(fit.seat[2]-fit.gap/2).toBeCloseTo(light[2]);
        expect(fit.hinge).toBeGreaterThan(fit.gap);
      }
    }
    const setup = { ...defaultSetup, webcam, monitors, ergoArch: true as const };
    expect(sharedSetup(shareHash(setup))).toEqual(setup);
    const cable = webcamCable(setup)!;
    expect(cable.length).toBeGreaterThan(0);
    expect(cable.inside.at(-1)!.y).toBeLessThan(0);
    const pc = webcamCable({...setup,pcMount:defaultPcMount})!;
    const {tower} = pcMountGeometry(setup.deskId,defaultPcMount);
    expect(pc.inside.at(-1)!.z).toBe(tower.at[2]-defaultPcMount.depth/2);
    expect(pc.needsExtension).toBe(pc.length>spec.cable);
    expect(pc.path[0].y).toBeGreaterThan(Math.max(...monitors.screens.map((_,i)=>screenRig(monitors,i,setup.deskId).vesa[1])));
  }
});

it('keeps older links camera-free and rejects unknown models', () => {
  expect(parseSetup({...defaultSetup,version:20})).toEqual(defaultSetup);
  expect(() => parseSetup({...defaultSetup,webcam:'invalid'})).toThrow(/webcam/);
  for (const monitors of [makeLayout('empty'),makeLaptopLayout()]) {
    expect(webcamCable({...defaultSetup,webcam:'brio500',ergoArch:true,monitors})).toBeUndefined();
  }
});

it('drops standalone webcams but keeps them when the mounted light is switched off', () => {
  const setup = { ...defaultSetup, monitors: makeLayout('single'), webcam: 'brio500' as const };
  expect(webcamCable(setup)).toBeUndefined();
  expect(parseSetup(setup).webcam).toBeUndefined();
  expect(sharedSetup(shareHash(setup))).toEqual({ ...defaultSetup, monitors: setup.monitors });
  const unlit = { ...setup, ergoArch: true as const, ergoArchOff: true as const };
  expect(parseSetup(unlit)).toEqual(unlit);
  expect(webcamCable(unlit)).toBeDefined();
});
