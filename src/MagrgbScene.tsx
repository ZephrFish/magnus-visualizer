import { useMemo, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { getDesk, type DeskId } from './catalog';
import { AdditiveBlending, Color, Vector3 } from 'three';
import { CableTube } from './CableTube';
import { mm, preview, trayGeometry } from './geometry';
import { trayLead } from './trayLead';
import { powerStripGeometry } from './powerStrip';
import { magrgbColors, magrgbGeometry, magrgbSpec, type MagrgbColor } from './magrgb';

// A soft reflection along the slot keeps the diffuser visible from above.
// Short-range lights illuminate the actual tray and nearby hardware.
type Lid = RefObject<number | null>;
function StripLight({ length, color, top, lid }: { length: number; color: string; top: number; lid: Lid }) {
  const uniforms = useMemo(() => ({ tint: { value: new Color(color) }, closed: { value: 1 } }), [color]);
  useFrame(() => {
    uniforms.closed.value = Math.max(0, 1 - Math.abs(lid.current ?? 0) / 0.18);
  });
  const z = -magrgbSpec.depth / 2 - preview.coverCableGap / 2;
  return <>
    <mesh position={[0, mm(top + 0.6), mm(z)]} rotation-x={-Math.PI / 2} raycast={() => null}>
      <planeGeometry args={[mm(length), mm(144)]} />
      <shaderMaterial transparent depthWrite={false} blending={AdditiveBlending} toneMapped={false}
        uniforms={uniforms}
        vertexShader={`
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
          }
        `}
        fragmentShader={`
          varying vec2 vUv;
          uniform vec3 tint;
          uniform float closed;
          void main() {
            float d = abs(vUv.y - 0.5) * 144.;
            float ends = smoothstep(0., 0.027, min(vUv.x, 1. - vUv.x));
            float core = 1. - smoothstep(4., 11., d);
            float glow = 0.21 * exp(-d / 18.) + 0.51 * core;
            gl_FragColor = vec4(tint, ends * glow * closed);
            #include <colorspace_fragment>
          }
        `} />
    </mesh>
    {Array.from({ length: 7 }, (_, i) =>
      <pointLight key={i} position={[mm((i - 3) * length / 7), 0, mm(z)]}
        color={color} intensity={0.057} distance={0.31} decay={2} />)}
  </>;
}

export default function MagrgbScene({ deskId, mode, outlet, lid }: { lid: Lid; deskId: DeskId; mode: MagrgbColor; outlet?: number }) {
  const strip = magrgbGeometry(deskId);
  if (!strip) return null;
  const { height, depth } = magrgbSpec;
  const y = -getDesk(deskId).thickness - height / 2;
  const color = magrgbColors[outlet === undefined ? 'off' : mode].color;
  const lit = outlet !== undefined && mode !== 'off';
  const tray = trayGeometry(deskId);
  const start = Math.min(strip.length / 2 - 22, tray.length / 2 - 33);
  const controller = new Vector3(start - 118, tray.floor + 7 - y, tray.back + 50 - strip.z);
  const socket = outlet === undefined
    ? [controller.x - 110, tray.floor, tray.back + 70] as const
    : powerStripGeometry(deskId).sockets[outlet];
  const adapter = new Vector3(socket[0], socket[1] + 10 - y, socket[2] - strip.z);
  const origin = new Vector3(0, y, strip.z);
  const from = controller.clone().add(origin).add(new Vector3(-31, 0, 0));
  const lead = outlet === undefined ? [from, adapter.clone().add(origin)]
    : trayLead(deskId, from, [...socket], outlet);
  return <group name="magrgb" position={[0, mm(y), mm(strip.z)]}>
    {lit && <StripLight lid={lid} length={strip.length - 36} color={color} top={-y} />}
    <mesh receiveShadow raycast={() => null}>
      <boxGeometry args={[mm(strip.length), mm(height), mm(depth)]} />
      <meshStandardMaterial color="#303437" roughness={0.65} />
    </mesh>
    <mesh position-z={mm(-depth / 2 - 0.2)} raycast={() => null}>
      <boxGeometry args={[mm(strip.length - 36), mm(height - 2), mm(0.6)]} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={lit ? 1.5 : 0} />
    </mesh>
    <CableTube radius={1.7} color="#26282a" path={[
      new Vector3(strip.length / 2 - 9, 0, -depth / 2),
      new Vector3(start, -7, -depth / 2 - 5),
      new Vector3(start, controller.y + 9, controller.z), controller.clone().add(new Vector3(31, 0, 0)),
    ]} />
    <CableTube radius={1.8} color="#26282a" path={lead.map(point => point.sub(origin))} />
    {[{ at: controller, size: [62, 14, 27] }, { at: adapter, size: [23, 20, 36] }].map(({ at, size }, index) =>
      <mesh key={index} position={at.clone().multiplyScalar(mm(1))} raycast={() => null}>
        <boxGeometry args={[mm(size[0]), mm(size[1]), mm(size[2])]} />
        <meshStandardMaterial color="#292b2d" roughness={0.78} />
      </mesh>)}
    {[-1, 1].map((side) => <mesh key={side} position-x={mm(side * (strip.length / 2 - 9))} raycast={() => null}>
      <boxGeometry args={[mm(18), mm(height + 1), mm(depth + 1)]} />
      <meshStandardMaterial color="#25282a" roughness={0.68} />
    </mesh>)}
  </group>;
}
