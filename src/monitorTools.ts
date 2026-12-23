import { guardMonitors, withPose } from './contact';
import { makeLayout, poses, screenRig, tiltRange, type Pose } from './monitors';
import type { Setup } from './setup';

export const angles = { aim: 'yaw', tilt: 'tilt', rotate: 'roll' } as const;
export type AngleMode = keyof typeof angles;

export function angleRange(setup: Setup, index: number, mode: AngleMode) {
  return mode === 'tilt'
    ? tiltRange(screenRig(setup.monitors, index, setup.deskId, setup.riser).mount)
    : poses[angles[mode]];
}

export function adjustMonitor(setup: Setup, index: number, mode?: AngleMode, value = 0) {
  const layout = setup.monitors;
  const pose = layout.screens[index].pose;
  let target: Pose;
  if (mode) {
    const { min, max } = angleRange(setup, index, mode);
    target = { ...pose, [angles[mode]]: Math.min(max, Math.max(min, value)) };
  } else {
    target = makeLayout(layout.preset, layout.singleMount, layout.dualMount).screens[index].pose;
  }
  return guardMonitors(setup, withPose(layout, index, target), true);
}
