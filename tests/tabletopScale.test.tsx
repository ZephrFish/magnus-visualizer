import { act, createRoot, extend } from '@react-three/fiber';
import * as THREE from 'three';
import { afterEach, expect, test, vi } from 'vitest';
import TabletopScene from '../src/TabletopScene';
import { riserSpec } from '../src/riser';
import { defaultSetup } from '../src/setup';

import { footprint } from '../src/tabletop';
import { deskLaptops, verticalStand } from '../src/tabletopLaptop';

const {
  Group,
  Mesh,
  MeshStandardMaterial,
  MeshBasicMaterial,
  ExtrudeGeometry,
  CylinderGeometry,
  TorusGeometry,
  PlaneGeometry,
  SphereGeometry,
} = THREE;
extend({
  Group,
  Mesh,
  MeshStandardMaterial,
  MeshBasicMaterial,
  ExtrudeGeometry,
  CylinderGeometry,
  TorusGeometry,
  PlaneGeometry,
  SphereGeometry,
});

function sizeMm(object: THREE.Object3D) {
  return new THREE.Box3().setFromObject(object, true).getSize(new THREE.Vector3()).multiplyScalar(1000).toArray();
}
function matches(actual: number[], expected: number[]) {
  expected.forEach((value, i) => expect(Math.abs(actual[i] - value)).toBeLessThan(0.05));
}

afterEach(() => vi.unstubAllGlobals());

test('tabletop models use metre-scale geometry', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ({ fillText() {} }) }) });
  const scene = new THREE.Scene();
  const root = createRoot({} as HTMLCanvasElement);
  await root.configure({
    scene,
    frameloop: 'never',
    size: { width: 100, height: 100, top: 0, left: 0 },
    gl: { render() {}, setSize() {}, setPixelRatio() {} } as unknown as THREE.WebGLRenderer,
  });
  try {
    for (const [model, expected] of [
      ['scarlett', [180, 47.5, 117]],
      ['m2', [190.5, 46.45, 124.66]],
    ] as const) {
      const setup = { ...defaultSetup, riser: { id: riserSpec.id, x: 0 },
        audioInterface: { model, surface: 'riser' as const, position: [0, 0] as [number, number] } };
      await act(async () => { root.render(<TabletopScene setup={setup} />); });
      scene.updateMatrixWorld(true);
      const group = scene.getObjectByName('audioInterface')!;
      const bounds = new THREE.Box3().setFromObject(group, true);
      const { x, y, z } = group.getWorldPosition(new THREE.Vector3());
      const f = footprint(setup, 'audioInterface')!;
      expect(bounds.min.y * 1000).toBeCloseTo(riserSpec.platformTop, 3);
      matches(
        [x - bounds.min.x, bounds.max.x - x, z - bounds.min.z, bounds.max.z - z, bounds.max.y - y]
          .map((value) => value * 1000),
        [f.left, f.right, f.back, f.front, f.height],
      );
      matches(sizeMm(group), [...expected]);
      if (model === 'm2') {
        const parts: number[][] = [];
        group.traverse((child) => { if (child instanceof Mesh) parts.push(sizeMm(child)); });
        matches(parts.sort((a, b) => b[0] - a[0])[0], [190.5, 44.45, 107.95]);
      }
    }
    for (const [model, dimensions] of [
      ['element', [114, 18, 70]],
      ['owc', [178, 22, 78]],
      ['ts4', [42, 141, 113.4]],
    ] as const) {
      const setup = { ...defaultSetup, hub: { model } };
      await act(async () => {
        root.render(<TabletopScene setup={setup} />);
      });
      scene.updateMatrixWorld(true);
      const group = scene.getObjectByName('hub')!;
      const bounds = new THREE.Box3().setFromObject(group, true);
      expect(bounds.min.y).toBeCloseTo(0, 6);
      matches(sizeMm(group), [...dimensions]);
      const f = footprint(setup, 'hub')!;
      matches([f.left + f.right, f.height, f.back + f.front], [...dimensions]);
    }
    for (const model of ['macbook14', 'macbook16'] as const) {
      const spec = deskLaptops[model];
      const setup = { ...defaultSetup, laptop: { model } };
      await act(async () => { root.render(<TabletopScene setup={setup} />); });
      scene.updateMatrixWorld(true);
      const stand = scene.getObjectByName('bookarc-flex-stand')!;
      const closed = scene.getObjectByName('closed-desk-laptop')!;
      matches(sizeMm(closed), [spec.height, spec.depth, spec.width]);
      const [width, height, depth] = sizeMm(stand);
      expect(width).toBeCloseTo(verticalStand.depth, 1);
      expect(depth).toBeCloseTo(verticalStand.width, 1);
      expect(Math.abs(height - verticalStand.height)).toBeLessThan(0.5);
    }
  } finally {
    await act(async () => root.unmount());
  }
});
