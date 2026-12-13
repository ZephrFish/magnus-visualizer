import { describe, expect, it } from 'vitest';
import { speakerCableRoutes } from '../src/speakerCables';
import { powerStripGeometry } from '../src/powerStrip';
import { defaultSetup } from '../src/setup';

describe('MR3 cable routing', () => {
  const setup = { ...defaultSetup, speakerStands: true as const };

  it('follows an aiming speaker while keeping the tray entry fixed', () => {
    const neutral = speakerCableRoutes(setup)!;
    const aimed = speakerCableRoutes({ ...setup, speakerAim: [{ yaw: 45, tilt: 5 }, { yaw: 0, tilt: 0 }] })!;
    expect(aimed.left[0]).not.toEqual(neutral.left[0]);
    expect(aimed.left.slice(8)).toEqual(neutral.left.slice(8));
    expect(aimed.right).toEqual(neutral.right);
    expect(aimed.power).toEqual(neutral.power);
  });

  it('takes AC power to the spare strip outlet, or leaves the plug in the tray', () => {
    expect(speakerCableRoutes(setup)?.socket).toBeUndefined();
    expect(speakerCableRoutes({ ...setup, powerStrip: true })?.socket)
      .toEqual(powerStripGeometry(setup.deskId).sockets.at(-1));
  });
});
