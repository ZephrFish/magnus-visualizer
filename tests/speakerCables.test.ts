import { describe, expect, it } from 'vitest';
import { speakerCableRoutes } from '../src/speakerCables';
import { powerStripGeometry } from '../src/powerStrip';
import { desktopSpeakerGeometry, speakerMounts, speakerSpec } from '../src/audioAccessories';
import { parseSetup, defaultSetup } from '../src/setup';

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

  it('takes AC power to the spare strip outlet automatically', () => {
    expect(speakerCableRoutes(setup)?.socket)
      .toEqual(powerStripGeometry(setup.deskId).sockets.at(-1));
  });
});

describe('Compact speaker pairs', () => {
  it.each(['a2', 'ora'] as const)('saves %s and routes power down the active stand', speakerModel => {
    const setup = parseSetup({ ...defaultSetup, speakerStands: true, speakerModel });
    expect(setup.speakerModel).toBe(speakerModel);
    const { size } = desktopSpeakerGeometry(true, speakerModel);
    expect(size).toEqual(speakerModel === 'a2' ? [102,152,133] : [100,175,141]);
    expect(size[0]).toBeLessThan(speakerSpec.width);
    expect(size[2]).toBeLessThan(speakerSpec.platformDepth);
    const { power, left, right } = speakerCableRoutes(setup)!;
    const mounts = speakerMounts(setup);
    expect(left[6].x).toBe(mounts[0].x + 31);
    expect(right[6].x).toBe(mounts[1].x - 31);
    expect(power[6].x).toBe((speakerModel === 'a2' ? left : right)[6].x);
    expect(power[7].x).toBe(power[6].x);
  });
});
