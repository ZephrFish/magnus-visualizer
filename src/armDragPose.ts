import { Matrix3 } from 'three/src/math/Matrix3.js';
import { Vector3 } from 'three/src/math/Vector3.js';
import { poses, type Pose } from './monitors';

export type ArmSection = 'lower' | 'upper';
type ArmJoint = 'baseYaw' | 'elbowYaw' | 'lift';
type Pixel = readonly [number, number];
type Projection = (pose: Pose) => readonly [number, number, number];

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function derivative(pose: Pose, joint: ArmJoint, project: Projection) {
  const { min, max } = poses[joint];
  const lower = Math.max(min, pose[joint] - 0.4);
  const upper = Math.min(max, pose[joint] + 0.4);
  return new Vector3(...project({ ...pose, [joint]: upper }))
    .sub(new Vector3(...project({ ...pose, [joint]: lower }))).divideScalar(upper - lower);
}

function followTarget(current: Pose, joints: readonly ArmJoint[], target: Vector3, project: Projection): Pose {
  let estimate = { ...current };
  const position = new Vector3();
  const system = new Matrix3();
  for (let step = 0; step < 10; step++) {
    const error = target.clone().sub(position.set(...project(estimate)));
    const errorSquared = error.lengthSq();
    if (errorSquared < 0.15 || !Number.isFinite(errorSquared)) break;

    // Solve damped least squares in projected space. Damping limits jumps near an edge-on joint.
    const columns = joints.map((joint) => derivative(estimate, joint, project));
    system.identity().multiplyScalar(0.12);
    for (const { x, y, z } of columns) {
      const e = system.elements;
      e[0] += x * x; e[1] += x * y; e[2] += x * z;
      e[3] += y * x; e[4] += y * y; e[5] += y * z;
      e[6] += z * x; e[7] += z * y; e[8] += z * z;
    }
    const correction = error.applyMatrix3(system.invert());
    let accepted = false;
    for (const scale of [1, 0.5, 0.25]) {
      const candidate = { ...estimate };
      for (const [i, joint] of joints.entries()) {
        const { min, max } = poses[joint];
        const delta = clamp(columns[i].dot(correction), -14, 14) * scale;
        candidate[joint] = clamp(candidate[joint] + delta, min, max);
      }
      if (target.distanceToSquared(position.set(...project(candidate))) < errorSquared - 0.0001) {
        estimate = candidate;
        accepted = true;
        break;
      }
    }
    if (!accepted) break;
  }
  return estimate;
}

export function dragArmPose(
  current: Pose, section: ArmSection, target: Pixel, project: (pose: Pose) => Pixel,
): Pose {
  const joints: ArmJoint[] = section === 'lower' ? ['baseYaw'] : ['elbowYaw', 'lift'];
  return followTarget(current, joints, new Vector3(...target, 0), (pose) => [...project(pose), 0]);
}

export function dragMonitorPose(current: Pose, target: Pixel, depth: number, project: Projection): Pose {
  return followTarget(current, ['baseYaw', 'elbowYaw', 'lift'], new Vector3(...target, depth), project);
}
