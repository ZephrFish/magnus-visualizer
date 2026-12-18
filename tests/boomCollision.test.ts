import { describe, expect, it } from 'vitest';
import { defaultBoomPose } from '../src/audioAccessories';
import { contacts, guardBoomPose, guardBoomSlide, guardCover, guardSpeakerAim } from '../src/contact';
import { defaultSetup } from '../src/setup';
import { makeLayout } from '../src/monitors';

describe('boom arm collisions', () => {
  it('stops the microphone above the desktop when the boom is lowered', () => {
    const setup = { ...defaultSetup, boomArm: 'left' as const };
    const goal = { ...defaultBoomPose, lower: 24, upper: -22 };
    expect(contacts(setup)).toEqual([]);
    expect(contacts({ ...setup, boomPose: goal })).toContainEqual(expect.objectContaining({ first: 'microphone', second: 'desktop' }));
    const result = guardBoomPose(setup, goal);
    expect(result.hit).toMatchObject({ first: 'microphone', second: 'desktop' });
    expect(contacts({ ...setup, boomPose: result.pose })).toEqual([]);
  });

  it('stops the upper link crossing the monitor even when both endpoints are clear', () => {
    const setup = { ...defaultSetup, boomArm: 'rear' as const, boomX: -400, monitors: makeLayout('single'),
      boomPose: { yaw: -70, lower: 50, upper: -25 } };
    const goal = { ...setup.boomPose, yaw: 85 };
    expect(contacts(setup)).toEqual([]);
    expect(contacts({ ...setup, boomPose: goal })).toEqual([]);
    const result = guardBoomPose(setup, goal);
    expect(result.hit).toMatchObject({ first: 'boom arm upper link', second: 'monitor 1' });
    expect(contacts({ ...setup, boomPose: result.pose })).toEqual([]);
  });

  it('stops an adjusted speaker platform against the boom arm', () => {
    const setup = { ...defaultSetup, boomArm: 'rear' as const, boomX: -460, speakerStands: true as const,
      boomPose: { yaw: -25, lower: 50, upper: -35 } };
    expect(contacts(setup)).toEqual([]);
    const result = guardSpeakerAim(setup, 0, { yaw: 100, tilt: 10 });
    expect(result.hit).toMatchObject({ first: 'boom arm lower link', second: 'left speaker platform' });
    expect(contacts({ ...setup, speakerAim: [result.aim, { yaw: 0, tilt: 0 }] })).toEqual([]);
  });

  it('keeps the rear clamp from jumping through the neighboring monitor clamp', () => {
    const setup = { ...defaultSetup, boomArm: 'rear' as const, boomX: -400, monitors: makeLayout('single'),
      boomPose: { yaw: 0, lower: 85, upper: 55 } };
    expect(contacts(setup)).toEqual([]);
    const result = guardBoomSlide(setup, 400);
    expect(result.hit).toMatchObject({ first: 'boom arm clamp', second: 'rear-edge hardware' });
    expect(result.x).toBeLessThan(0);
    expect(result.x).toBeGreaterThan(-400);
    expect(contacts({ ...setup, boomX: result.x })).toEqual([]);
  });

  it('allows an older overlapping setup to move clear', () => {
    const setup = { ...defaultSetup, boomArm: 'left' as const, boomPose: { ...defaultBoomPose, lower: 24, upper: -22 } };
    expect(contacts(setup).length).toBeGreaterThan(0);
    const result = guardBoomPose(setup, defaultBoomPose);
    expect(result).toEqual({ pose: defaultBoomPose, hit: undefined });
  });

  it('stops at the boom midway through the lid swing even when both endpoints clear', () => {
    const setup = { ...defaultSetup, deskId: 'magnus-pro-xl' as const, boomArm: 'rear' as const,
      boomPose: { yaw: 136, lower: 15, upper: -25 } };
    expect(contacts({ ...setup, cover: 100 })).toEqual([]);
    expect(contacts(setup)).toEqual([]);
    const result = guardCover(setup, 100);
    expect(result.hit).toMatchObject({ first: 'boom arm lower link', second: 'tray lid' });
    expect(result.cover).toBeGreaterThan(0);
    expect(contacts({ ...setup, cover: result.cover })).toEqual([]);
    expect(result.cover).toBeLessThan(100);
  });
});
