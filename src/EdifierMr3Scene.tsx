import { speakerPorts } from './speakerCables';
import { useEffect, useMemo } from 'react';
import { CanvasTexture, CircleGeometry, DoubleSide, Path, Shape, SRGBColorSpace, Vector2 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { desktopSpeakerSpec } from './audioAccessories';
import { mm } from './geometry';
import type { Point } from './setup';

const cabinet = '#19191a';
const faceColor = '#242426';
const black = '#0c0c0d';
const copper = '#b96f55';
const { width, height, cabinetDepth, activeDepth } = desktopSpeakerSpec;
const front = cabinetDepth / 2;
const baffleZ = front - 0.15;
const footHeight = 2.5;
const wooferY = 91;
const tweeterY = 181;
const metres = ([x, y, z]: Point): Point => [mm(x), mm(y), mm(z)];

function Box({ at, size, color }: { at: Point; size: Point; color: string }) {
  return <mesh position={metres(at)}>
    <boxGeometry args={metres(size)} />
    <meshStandardMaterial color={color} roughness={0.78} />
  </mesh>;
}

function Disc({ at, radius, depth = 1, color = black, metalness = 0 }: {
  at: Point; radius: number; depth?: number; color?: string; metalness?: number;
}) {
  return <mesh position={metres(at)} rotation-x={Math.PI / 2}>
    <cylinderGeometry args={[mm(radius), mm(radius), mm(depth), 40]} />
    <meshStandardMaterial color={color} roughness={0.45} metalness={metalness} />
  </mesh>;
}

function DriverProfile({ points, color, metalness = 0, roughness = 0.66 }: {
  points: readonly (readonly [number, number])[]; color: string; metalness?: number; roughness?: number;
}) {
  return <mesh rotation-x={Math.PI / 2}>
    <latheGeometry args={[points.map(([radius, depth]) => new Vector2(mm(radius), mm(depth))), 64]} />
    <meshStandardMaterial color={color} metalness={metalness} roughness={roughness} side={DoubleSide} />
  </mesh>;
}

const wooferBevel = [[45, -4.5], [48, -3], [52, 0], [53.5, 0]] as const;
const wooferSurround = [[36, -5.2], [38, -3], [40, -1.8], [42, -1.6], [44, -2.1], [46, -4.5]] as const;
const wooferCone = [[21, -8], [25, -8.2], [30, -7.1], [36.5, -5.1]] as const;
const wooferCap = [[0, -5], [4, -5], [9, -5.4], [15, -6.4], [22, -8.1]] as const;
const tweeterGuide = [[12.6, -4.5], [16, -4.1], [21, -3.3], [26, -1.9], [30.5, 0]] as const;
const tweeterDome = [[0, -0.1], [4, -0.3], [8, -1], [11, -2.6], [12.7, -4.5]] as const;

function Baffle() {
  const shape = useMemo(() => {
    const outline = new Shape();
    const left = mm(-width / 2 + 2.2);
    const right = -left;
    outline.moveTo(left, mm(12));
    outline.lineTo(mm(-width / 2 + 9), mm(footHeight + 3));
    outline.lineTo(mm(width / 2 - 9), mm(footHeight + 3));
    outline.lineTo(right, mm(12));
    outline.lineTo(right, mm(height - 1.2));
    outline.lineTo(left, mm(height - 1.2));
    outline.closePath();
    for (const [y, radius] of [[wooferY, 53], [tweeterY, 30]]) {
      const hole = new Path();
      hole.absarc(0, mm(y), mm(radius), 0, 2 * Math.PI, true);
      outline.holes.push(hole);
    }
    return outline;
  }, []);
  return <mesh position-z={mm(baffleZ)} receiveShadow>
    <shapeGeometry args={[shape, 32]} />
    <meshStandardMaterial color={faceColor} roughness={0.82} />
  </mesh>;
}

function Wordmark() {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const context = canvas.getContext('2d');
    if (!context) return null;
    context.font = '500 39px sans-serif';
    context.fillStyle = '#9b9995';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText('EDIFIER', 128, 32);
    const result = new CanvasTexture(canvas);
    result.colorSpace = SRGBColorSpace;
    return result;
  }, []);
  useEffect(() => () => texture?.dispose(), [texture]);
  return texture && <mesh position={metres([0, 26, baffleZ + 0.06])} raycast={() => null}>
    <planeGeometry args={[mm(27), mm(6.75)]} />
    <meshBasicMaterial map={texture} transparent depthWrite={false} toneMapped={false} />
  </mesh>;
}

function TweeterDimples() {
  const dimples = useMemo(() => {
    const discs = [18, 21, 24].flatMap((radius, ring) => Array.from({ length: 20 }, (_, index) => {
      const angle = (index + ring * 0.5) * Math.PI / 10;
      return new CircleGeometry(mm(0.56), 8).translate(mm(Math.cos(angle) * radius), mm(Math.sin(angle) * radius),
        mm(-3.3 + ring * 0.65));
    }));
    const geometry = mergeGeometries(discs);
    discs.forEach((disc) => disc.dispose());
    return geometry;
  }, []);
  useEffect(() => () => dimples.dispose(), [dimples]);
  return <mesh geometry={dimples}><meshStandardMaterial color="#161617" roughness={0.85} /></mesh>;
}

function RearPanel({ active }: { active: boolean }) {
  return <group position-z={mm(-front)} rotation-y={Math.PI}>
    <group position={metres([0, 185, -3.6])} scale={[1.72, 1, 1]}>
      <DriverProfile points={[[0, 0], [14, 0], [19, 1.4], [23, 3.45], [24.5, 3.6]]} color={black} roughness={0.28} />
    </group>
    {active && <>
      <Box at={[0, 83, -0.75]} size={[108, 149, 1.3]} color="#212122" />
      {[92, 111].map((y) => <Disc key={y} at={[29, y, -0.65]} radius={8.5} depth={1.2} color="#373739" />)}
      {[49, 68].map((y) => <Disc key={y} at={[30, y, -0.45]} radius={4.4} depth={0.8} color="#999895" metalness={0.65} />)}
      {[{ x: 16, color: '#d3d1ce' }, { x: 30, color: '#a33429' }].map(({ x, color }) =>
        <Disc key={x} at={[x, 26, -0.5]} radius={4} depth={0.9} color={color} />)}
      <Box at={[-24, 23, -0.6]} size={[21, 9, 1.1]} color={black} />
    </>}
    <group position={metres([-(active ? speakerPorts.active[0] : speakerPorts.passive[0]), active ? speakerPorts.active[1] : speakerPorts.passive[1], 0])}>
      <Box at={[0, 0, -0.7]} size={[43, 21, 1.3]} color={black} />
      <Box at={[6, 1, -0.4]} size={[7, 6, 0.7]} color="#af2822" />
      <Box at={[-6, 1, -0.4]} size={[7, 6, 0.7]} color="#303032" />
    </group>
  </group>;
}

export function EdifierMr3Scene({ active }: { active: boolean }) {
  const shell = useMemo(() => new RoundedBoxGeometry(mm(width), mm(height - footHeight), mm(cabinetDepth - 14), 2, mm(1.2)), []);
  useEffect(() => () => shell.dispose(), [shell]);
  const knobDepth = activeDepth - cabinetDepth;
  return <group name={active ? 'edifier-mr3-right-active' : 'edifier-mr3-left-passive'}>
    <mesh geometry={shell} position={metres([0, (height + footHeight) / 2, -3])} castShadow receiveShadow>
      <meshStandardMaterial color={cabinet} roughness={0.85} />
    </mesh>
    {[-1, 1].map((side) => <Box key={side} at={[side * (width / 2 - 1.2), (height + footHeight) / 2, front - 5]}
      size={[2.4, height - footHeight - 2, 10]} color={cabinet} />)}
    <Box at={[0, height - 0.7, front - 5]} size={[width - 2.4, 1.4, 10]} color={cabinet} />
    <Box at={[0, footHeight + 2, front - 5]} size={[width - 2.4, 4, 10]} color={cabinet} />
    {[-48, 48].flatMap((x) => [-65, 65].map((z) => <Box key={x + ':' + z}
      at={[x, footHeight / 2, z]} size={[12, footHeight, 12]} color={black} />))}
    {[-1, 1].map((side) => <Box key={side} at={[side * (width / 2 - 2.5), (height + footHeight) / 2, -front + 2]}
      size={[5, height - footHeight, 4]} color={cabinet} />)}
    {[footHeight + 2.5, height - 2.5].map((y) => <Box key={y} at={[0, y, -front + 2]}
      size={[width - 10, 5, 4]} color={cabinet} />)}
    <Baffle />
    <group position={metres([0, wooferY, baffleZ])}>
      <DriverProfile points={wooferBevel} color="#1d1d1f" />
      <DriverProfile points={wooferSurround} color="#111112" roughness={0.43} />
      <DriverProfile points={wooferCone} color="#262427" />
      <DriverProfile points={wooferCap} color={copper} metalness={0.62} roughness={0.34} />
    </group>
    <group position={metres([0, tweeterY, baffleZ])}>
      <DriverProfile points={tweeterGuide} color="#28282a" />
      <DriverProfile points={tweeterDome} color="#101012" roughness={0.24} />
      <TweeterDimples />
    </group>
    <Wordmark />
    {active && <>
      <Box at={[-36, 26, front + 0.22]} size={[27, 13, 0.44]} color="#171719" />
      {[-43, -30].map((x) => <Disc key={x} at={[x, 26, front + 0.7]} radius={2.6} color="#080809" />)}
      <Disc at={[28, 26, front + 0.24]} radius={0.85} depth={0.46} color="#638557" />
      <Disc at={[45, 26, front + (knobDepth - 1) / 2]} radius={8} depth={knobDepth - 1} />
      <Disc at={[45, 26, front + knobDepth - 0.55]} radius={6.4} depth={1.1} color={copper} metalness={0.6} />
    </>}
    <RearPanel active={active} />
  </group>;
}
