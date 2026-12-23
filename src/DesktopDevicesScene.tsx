import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import {
  BufferGeometry, CanvasTexture, Color, ExtrudeGeometry, Float32BufferAttribute,
  InstancedMesh, Matrix4, Shape, SRGBColorSpace,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { clampDeviceOffset, desktopDevicePlacement, keyboardLayout, keyboards, mice, mouseAngle, mouseOf, mouseSpec, mouseZ,
  type DeviceOffset, type KeyboardId } from './desktopDevices';
import type { Setup } from './setup';
import type { DeskId } from './catalog';
import { mm } from './geometry';
import { magpadPreview } from './magpad';

const keyColors = ['#46494e', '#282c31', '#a43b43'].map((color) => new Color(color));

function Keyboard({ id }: { id: KeyboardId }) {
  const { width, depth, height, angle } = keyboards[id];
  const lean = angle * Math.PI / 180;
  const rise = depth * Math.tan(lean);
  const { keys, knob } = useMemo(() => keyboardLayout(id), [id]);
  const cap = useMemo(() => new RoundedBoxGeometry(mm(17.7), mm(10), mm(17.7), 2, mm(2.3)), []);
  const caps = useRef<InstancedMesh>(null);
  const wedge = useMemo(() => {
    const profile = new Shape();
    profile.moveTo(mm(-depth / 2 + 2), mm(2.2));
    profile.lineTo(mm(depth / 2 - 2), mm(2.2));
    profile.lineTo(mm(depth / 2 - 2), mm(height - 1.3));
    profile.lineTo(mm(-depth / 2 + 2), mm(height + rise - 1.3));
    profile.closePath();
    return new ExtrudeGeometry(profile, { depth: mm(width - 4), bevelEnabled: true,
      bevelThickness: mm(2), bevelSize: mm(1.25), bevelSegments: 2, steps: 1 });
  }, [width, depth, height, rise]);
  const legends = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = Math.round(1024 * depth / width);
    const ctx = canvas.getContext('2d')!;
    const scale = canvas.width / width;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const key of keys) {
      ctx.font = '600 ' + (key.label.length > 2 ? 2.85 : 4.1) * scale + 'px sans-serif';
      ctx.fillStyle = key.tone === 2 ? '#fff2eb' : '#d9dce1';
      ctx.fillText(key.label, (key.x + width / 2) * scale, (key.z + depth / 2) * scale);
    }
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 8;
    return texture;
  }, [width, depth, keys]);
  useEffect(() => () => wedge.dispose(), [wedge]);
  useEffect(() => () => cap.dispose(), [cap]);
  useEffect(() => () => legends.dispose(), [legends]);
  useLayoutEffect(() => {
    const mesh = caps.current;
    if (!mesh) return;
    keys.forEach((key, index) => {
      const transform = new Matrix4().makeScale(key.width / 17.7, 1, key.depth / 17.7);
      transform.setPosition(mm(key.x), mm(5.8), mm(key.z));
      mesh.setMatrixAt(index, transform);
      mesh.setColorAt(index, keyColors[key.tone]);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [keys]);
  return <group name="keychron-keyboard">
    <mesh geometry={wedge} position-x={mm(width / 2 - 2)} rotation-y={-Math.PI / 2} castShadow receiveShadow>
      <meshStandardMaterial color="#292c30" roughness={0.57} metalness={0.35} />
    </mesh>
    <group position-y={mm(height + rise / 2)} rotation-x={lean}>
      <instancedMesh ref={caps} args={[cap, undefined, keys.length]} castShadow receiveShadow>
        <meshStandardMaterial roughness={0.76} />
      </instancedMesh>
      <mesh position-y={mm(10.94)} rotation-x={-Math.PI / 2} raycast={() => null}>
        <planeGeometry args={[mm(width), mm(depth)]} />
        <meshBasicMaterial map={legends} transparent alphaTest={0.13} depthWrite={false} />
      </mesh>
      {knob && <mesh position={[mm(knob.x), mm(5), mm(knob.z)]} castShadow raycast={() => null}>
        <cylinderGeometry args={[mm(7.5), mm(8.2), mm(10), 48]} />
        <meshStandardMaterial color="#34383e" metalness={0.6} roughness={0.46} />
      </mesh>}
    </group>
    <mesh position={[mm(-width / 2 + 39), mm(height + rise - 6), mm(-depth / 2 - 0.1)]} raycast={() => null}>
      <boxGeometry args={[mm(9), mm(3.5), mm(1.1)]} />
      <meshStandardMaterial color="#101214" />
    </mesh>
  </group>;
}

// Width and crown height stations from the Superlight 2 top and side views.
const mouseProfile = [[0, 20, 14], [0.06, 49, 21], [0.19, 59, 26], [0.35, 57, 31],
  [0.49, 58, 36], [0.65, 63.5, 40], [0.79, 61, 37], [0.91, 47, 28], [0.975, 25, 17], [1, 7, 7]];

function mouseShell() {
  const vertices: number[] = [];
  const indices: number[] = [];
  const sides = 48;
  for (let row = 0; row < mouseProfile.length - 1; row++) {
    const start = mouseProfile[row];
    const end = mouseProfile[row + 1];
    for (let step = 0; step < 4; step++) addRing(start.map((value, index) => value + (end[index] - value) * step / 4));
  }
  addRing(mouseProfile[mouseProfile.length - 1]);
  function addRing([fraction, width, crown]: number[]) {
    const row = vertices.length / 3 / sides;
    for (let index = 0; index < sides; index++) {
      const angle = index / sides * Math.PI * 2;
      const sine = Math.sin(angle);
      const cosine = Math.cos(angle);
      const y = cosine > 0 ? 5 + (crown - 5) * cosine ** 0.57 : 5 + 4.5 * cosine;
      vertices.push(mm(width / 2 * Math.sign(sine) * Math.abs(sine) ** 0.74), mm(y), mm((fraction - 0.5) * mouseSpec.depth));
      if (row) {
        const a = (row - 1) * sides + index;
        const b = (row - 1) * sides + (index + 1) % sides;
        indices.push(a, a + sides, b, b, a + sides, b + sides);
      }
    }
  }
  const last = vertices.length / 3 - sides;
  for (let i = 1; i < sides - 1; i++) {
    indices.push(0, i, i + 1, last, last + i + 1, last + i);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function Mouse() {
  const shell = useMemo(mouseShell, []);
  const badge = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    ctx.strokeStyle = '#999ea4';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(32, 32, 19, 0.2, Math.PI * 1.74);
    ctx.stroke();
    ctx.fillStyle = '#999ea4';
    ctx.fillRect(30, 30, 24, 7);
    return new CanvasTexture(canvas);
  }, []);
  useEffect(() => () => shell.dispose(), [shell]);
  useEffect(() => () => badge.dispose(), [badge]);
  return <group name="logitech-g-pro-x-superlight-2">
    <mesh geometry={shell} castShadow receiveShadow>
      <meshStandardMaterial color="#292c31" roughness={0.61} />
    </mesh>
    {mouseProfile.slice(0, 4).map(([start, , height], index) => {
      const [end, , next] = mouseProfile[index + 1];
      const run = mouseSpec.depth * (end - start);
      return <mesh key={start} position={[0, mm((height + next) / 2 + 0.15), mm(mouseSpec.depth * ((start + end) / 2 - 0.5))]}
        rotation-x={-Math.atan2(next - height, run)} raycast={() => null}>
        <boxGeometry args={[mm(0.8), mm(0.35), mm(Math.hypot(run, next - height))]} />
        <meshStandardMaterial color="#121417" />
      </mesh>;
    })}
    <mesh position={[0, mm(25.5), mm(-32)]} rotation-z={Math.PI / 2} raycast={() => null}>
      <cylinderGeometry args={[mm(9.5), mm(9.5), mm(7), 32]} />
      <meshStandardMaterial color="#141619" roughness={0.9} />
    </mesh>
    {Array.from({ length: 15 }, (_, index) => index * Math.PI / 15).map((angle) =>
      <mesh key={angle} position={[0, mm(25.5 + 9.45 * Math.sin(angle)), mm(-32 + 9.45 * Math.cos(angle))]}
        rotation-x={angle} raycast={() => null}>
        <boxGeometry args={[mm(6.3), mm(0.55), mm(0.65)]} />
        <meshStandardMaterial color="#383a3e" />
      </mesh>)}
    {[-24, -7].map((z) => <mesh key={z} position={[mm(-27.9), mm(11.5), mm(z)]} rotation-x={-0.17} raycast={() => null}>
      <boxGeometry args={[mm(3.8), mm(5), mm(13)]} />
      <meshStandardMaterial color="#191b20" roughness={0.7} />
    </mesh>)}
    <mesh position={[0, mm(8.4), mm(-63)]} raycast={() => null}>
      <boxGeometry args={[mm(8), mm(3.2), mm(1.3)]} />
      <meshStandardMaterial color="#111317" />
    </mesh>
    <mesh position={[0, mm(38.3), mm(28)]} rotation-x={-Math.PI / 2 + 0.33} raycast={() => null}>
      <planeGeometry args={[mm(14), mm(14)]} />
      <meshBasicMaterial map={badge} transparent alphaTest={0.2} depthWrite={false} />
    </mesh>
  </group>;
}

// Logitech MX Ergo at its flat 0° setting. Only the overall size is published; the shell, ball and buttons are estimated.
function Trackball() {
  const { width, depth, height } = mice.mxErgo;
  return <group name="logitech-mx-ergo">
    <mesh position={[0, mm(3), 0]} scale={[mm(width / 2), mm(height - 3), mm(depth / 2)]} castShadow receiveShadow>
      <sphereGeometry args={[1, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2]} />
      <meshStandardMaterial color="#2c2e33" roughness={0.7} />
    </mesh>
    <mesh position={[0, mm(1.5), 0]} scale={[mm(width / 2 - 2), 1, mm(depth / 2 - 2)]} receiveShadow>
      <cylinderGeometry args={[1, 1, mm(3), 48]} />
      <meshStandardMaterial color="#5f6268" metalness={0.6} roughness={0.35} />
    </mesh>
    <mesh position={[mm(-width / 2 + 24), mm(30), mm(depth / 2 - 42)]} raycast={() => null}>
      <sphereGeometry args={[mm(17.5), 32, 16]} />
      <meshStandardMaterial color="#4d5f86" roughness={0.25} />
    </mesh>
    <mesh position={[mm(10), mm(height - 1), mm(-depth / 2 + 34)]} rotation-z={Math.PI / 2} raycast={() => null}>
      <cylinderGeometry args={[mm(6), mm(6), mm(6), 24]} />
      <meshStandardMaterial color="#141619" roughness={0.9} />
    </mesh>
  </group>;
}

export default function DesktopDevicesScene({ deskId, keyboard, mouse, hasMat, offset, surface }: {
  deskId: DeskId; keyboard: KeyboardId; mouse?: Setup['mouse']; hasMat: boolean; offset?: DeviceOffset;
  surface: Pick<Setup, 'monitors' | 'magpad' | 'riser'>;
}) {
  const model = mouseOf(mouse);
  const { z, mouseX } = desktopDevicePlacement(deskId, keyboard, model);
  const [x, dz] = clampDeviceOffset(deskId, keyboard, offset, { ...surface, mouse });
  return <group position={[mm(x), mm(hasMat ? magpadPreview.thickness : 0), mm(z + dz)]}
    userData={{ dragSection: 'desktop-devices' }}>
    <Keyboard key={keyboard} id={keyboard} />
    <group position={[mm(mouseX), 0, mm(mouseZ)]} rotation-y={mouseAngle}>{model === 'mxErgo' ? <Trackball /> : <Mouse />}</group>
  </group>;
}
