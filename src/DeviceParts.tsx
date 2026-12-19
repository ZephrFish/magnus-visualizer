import { useEffect, useMemo } from 'react';
import { CanvasTexture, SRGBColorSpace } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Point } from './setup';

// All components in this group use mm. Local +z faces the seated user.
export const black = '#16171b',
  graphite = '#34363b',
  silver = '#c1c5cc',
  pale = '#e4e3df';
export function Shell({
  at,
  size,
  color = black,
  r = 1,
  metal = 0.2,
}: {
  at: Point;
  size: Point;
  color?: string;
  r?: number;
  metal?: number;
}) {
  const [w, h, d] = size;
  const shape = useMemo(() => new RoundedBoxGeometry(w, h, d, 3, r), [w, h, d, r]);
  useEffect(() => () => shape.dispose(), [shape]);
  return (
    <mesh geometry={shape} position={at} castShadow receiveShadow>
      <meshStandardMaterial color={color} metalness={metal} roughness={0.43} />
    </mesh>
  );
}
export function Disc({
  at,
  r,
  h,
  color = black,
  axis = 'y',
  metal = 0.15,
}: {
  at: Point;
  r: number;
  h: number;
  color?: string;
  axis?: 'x' | 'y' | 'z';
  metal?: number;
}) {
  return (
    <mesh
      position={at}
      rotation={[axis === 'z' ? Math.PI / 2 : 0, 0, axis === 'x' ? Math.PI / 2 : 0]}
      castShadow
      receiveShadow
    >
      <cylinderGeometry args={[r, r, h, 48]} />
      <meshStandardMaterial color={color} roughness={metal > 0.4 ? 0.26 : 0.53} metalness={metal} />
    </mesh>
  );
}
export function Ring({
  at,
  r,
  t,
  color,
  flat = false,
}: {
  at: Point;
  r: number;
  t: number;
  color: string;
  flat?: boolean;
}) {
  return (
    <mesh position={at} rotation-x={flat ? -Math.PI / 2 : 0}>
      <torusGeometry args={[r, t, 8, 56]} />
      <meshStandardMaterial color={color} metalness={0.28} />
    </mesh>
  );
}
export function Mark({
  at,
  text,
  w,
  h,
  flat = false,
  color = '#eeeeee',
}: {
  at: Point;
  text: string;
  w: number;
  h: number;
  flat?: boolean;
  color?: string;
}) {
  const texture = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 96;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = color;
    ctx.font = 'bold 87px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 51, 502);
    const map = new CanvasTexture(c);
    map.colorSpace = SRGBColorSpace;
    return map;
  }, [text, color]);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <mesh position={at} rotation-x={flat ? -Math.PI / 2 : 0}>
      <planeGeometry args={[w, h]} />
      <meshBasicMaterial map={texture} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  );
}
