import { describe, expect, it } from 'vitest';
import { deskIds } from '../src/catalog';
import { checkChange, contacts } from '../src/contact';
import { editPose, editScreen, makeLayout, monitorProblem, tiltRange } from '../src/monitors';
import { fitLayoutWithRiser, fitRiser } from '../src/riserFit';
import { defaultSetup, type Setup } from '../src/setup';
import { shareHash, sharedSetup } from '../src/sharing/links';

describe('choosing a stacked layout with the riser already installed', () => {
  it.each(deskIds)('refits the riser around a Vertical Stand on the %s desk', (deskId) => {
    const base: Setup = { ...defaultSetup, deskId, monitors: makeLayout('single') };
    const installed = { ...base, ...fitRiser(base).placement! };
    for (const preset of ['stacked', 'quad'] as const) {
      const layout = makeLayout(preset);
      expect(checkChange(installed, { ...installed, monitors: layout })).toBeDefined();
      const placement = fitLayoutWithRiser({ ...installed, riser: installed.riser! }, layout);
      expect(placement?.riser).toBeDefined();
      expect(contacts({ ...installed, ...placement! })).toEqual([]);
    }
  });
});

describe('monitor options', () => {
  const layout = makeLayout('single');
  it('edits screen details within their limits', () => {
    const curved = editScreen(layout, 0, { radius: 1800, ratio: '21:9', bezel: 8 }, 'magnus-pro')!;
    expect(curved.screens[0]).toMatchObject({ radius: 1800, ratio: '21:9', bezel: 8, width: null, height: null });
    expect(monitorProblem(curved.screens[0])).toBeUndefined();
    expect(editScreen(layout, 0, { bezel: 90 }, 'magnus-pro')).toBeUndefined();
    expect(editScreen(layout, 0, { diagonal: 49 }, 'magnus-pro')).toBeUndefined();
    expect(editScreen(layout, 0, { diagonal: 31.5 }, 'magnus-pro')?.screens[0].diagonal).toBe(31.5);
  });
  it('angles the screen and clamps tilt to the arm', () => {
    const angled = editPose(layout, 0, 'yaw', 25, 'magnus-pro')!;
    expect(angled.screens[0].pose.yaw).toBe(25);
    expect(contacts({ ...defaultSetup, monitors: angled })).toEqual([]);
    const { max } = tiltRange('single');
    expect(editPose(layout, 0, 'tilt', 500, 'magnus-pro')!.screens[0].pose.tilt).toBe(max);
    expect(editPose(layout, 0, 'yaw', Number.NaN, 'magnus-pro')).toBeUndefined();
  });
  it('round-trips edited screens through share links', () => {
    const edited = editPose(editScreen(layout, 0, { radius: 1500 }, 'magnus-pro')!, 0, 'tilt', -10, 'magnus-pro')!;
    const shared = sharedSetup(shareHash({ ...defaultSetup, monitors: edited }))!;
    expect(shared.monitors.screens[0]).toMatchObject({ radius: 1500, pose: { tilt: -10 } });
  });
});
