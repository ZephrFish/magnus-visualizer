import { expect, it } from 'vitest';
import { ergoArchGeometry, ergoArchSpec } from '../src/ergoArch';
import { makeLayout } from '../src/monitors';
import { defaultSetup, parseSetup } from '../src/setup';
import { shareHash, sharedSetup } from '../src/sharing/links';
import { adapter, webcamFit, webcams } from '../src/webcams';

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
  }
});

it('keeps older links camera-free and rejects unknown models', () => {
  expect(parseSetup({...defaultSetup,version:20})).toEqual(defaultSetup);
  expect(() => parseSetup({...defaultSetup,webcam:'invalid'})).toThrow(/webcam/);
});

it('drops standalone webcams but preserves webcams in older ErgoArch setups', () => {
  const setup = { ...defaultSetup, monitors: makeLayout('single'), webcam: 'brio500' as const };
  expect(parseSetup(setup).webcam).toBeUndefined();
  expect(sharedSetup(shareHash(setup))).toEqual({ ...defaultSetup, monitors: setup.monitors });
  const unlit = { ...setup, ergoArch: true as const, ergoArchOff: true as const };
  expect(parseSetup(unlit)).toEqual({ ...setup, ergoArch: true });
});
