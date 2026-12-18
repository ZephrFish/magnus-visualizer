import { describe, expect, it } from 'vitest';
import { foldedMicDrag, boomPoints, defaultBoomPose } from '../src/audioAccessories';
import { toggleBoomTuck, contacts, guardBoomPose, guardBoomSlide, guardCover, guardSpeakerAim } from '../src/contact';
import { defaultSetup, parseSetup } from '../src/setup';
import { makeLayout } from '../src/monitors';

describe('boom arm collisions', () => {
  it.each(['mv7', 'podmic', 'sm7b'] as const)('stops the %s above the desktop when lowered', micModel => {
    const setup = parseSetup({ ...defaultSetup, boomArm: 'left', micModel });
    expect(setup.micModel).toBe(micModel);
    const goal = { ...defaultBoomPose, lower: 24, upper: -22 };
    expect(contacts(setup)).toEqual([]);
    expect(contacts({ ...setup, boomPose: goal })).toContainEqual(expect.objectContaining({ first: 'microphone', second: 'desktop' }));
    const result = guardBoomPose(setup, goal);
    expect(result.hit).toMatchObject({ first: 'microphone', second: 'desktop' });
    expect(contacts({ ...setup, boomPose: result.pose })).toEqual([]);
  });

  it.each(['left','right','rear'] as const)('parks and restores the SM7B on the %s edge', boomArm => {
    const boomPose = { ...defaultBoomPose, lower: 76 };
    const setup = { ...defaultSetup, boomArm, boomPose, micModel: 'sm7b' as const };
    const tucked = toggleBoomTuck(setup);
    expect(tucked.update?.boomPose.lower).toBe(88);
    const saved = parseSetup({ ...setup, ...tucked.update });
    expect(contacts(saved)).toEqual([]);
    expect(toggleBoomTuck(saved).update).toEqual({ boomPose, boomReturnPose: undefined });
  });

  it.each(['left', 'right'] as const)('routes around dual displays on the %s side', boomArm => {
    for (const deskId of ['magnus-pro', 'magnus-pro-compact'] as const) {
      const setup = { ...defaultSetup, deskId, boomArm, monitors: makeLayout('dual'), speakerStands: true as const };
      expect(contacts(setup)).toEqual([]);
      const parked = toggleBoomTuck(setup);
      expect(parked.update).toBeDefined();
      const tucked = { ...setup, ...parked.update };
      expect(contacts(tucked)).toEqual([]);
      const {base, elbow, hinge, tip, head, roll} = boomPoints(tucked.boomPose!);
      expect(roll).toBe(Math.PI);
      expect(tip[1] - base[1]).toBeLessThan(90);
      expect(head[1]).toBeGreaterThan(base[1]);
      const lower = elbow.map((v,i) => v - base[i]);
      const upper = tip.map((v,i) => v - hinge[i]);
      const dot = lower.reduce((sum,v,i) => sum + v * upper[i], 0);
      expect(dot / (Math.hypot(...lower)*Math.hypot(...upper))).toBeCloseTo(-1, 5);
      expect(toggleBoomTuck(tucked).update?.boomPose).toEqual(defaultBoomPose);
    }
  });

  it.each(['mv7','sm7b','podmic'] as const)('swivels and tilts a folded %s without losing restore', micModel => {
    const setup = { ...defaultSetup, boomArm: 'left' as const, micModel };
    const parked = toggleBoomTuck(setup).update!;
    const goal = foldedMicDrag(parked.boomPose, 80, 100);
    expect(goal).toMatchObject({ yaw: 44, micTilt: 14, fold: 1 });
    const result = guardBoomPose({ ...setup, ...parked }, goal);
    expect(result.hit).toBeUndefined();
    const saved = parseSetup({ ...setup, ...parked, boomPose: result.pose });
    expect(saved.boomPose).toEqual(goal);
    expect(toggleBoomTuck(saved).update?.boomPose).toEqual(defaultBoomPose);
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
    const setup = { ...defaultSetup, boomArm: 'rear' as const, boomX: -455, speakerStands: true as const,
      boomPose: { yaw: -25, lower: 50, upper: -29 } };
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
