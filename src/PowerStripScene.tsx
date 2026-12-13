import { useEffect, useMemo } from 'react';
import { Vector3 } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { DeskId } from './catalog';
import { mm } from './geometry';
import { CableTube } from './CableTube';
import { powerStripGeometry, powerStripSpec } from './powerStrip';
import type { Point } from './setup';

function Detail({ at, size, color }: { at: Point; size: Point; color: string }) {
  return <mesh position={at.map(mm) as Point} raycast={() => null}>
    <boxGeometry args={size.map(mm) as Point} />
    <meshStandardMaterial color={color} roughness={0.72} />
  </mesh>;
}

export default function PowerStripScene({ deskId }: { deskId: DeskId }) {
  const { left, z, top, floor, sockets, outlet, plug, strainRelief, feed } =
    useMemo(() => powerStripGeometry(deskId), [deskId]);
  const path = useMemo(() => feed.map((point) => new Vector3(...point)), [feed]);
  const { length, depth, height, usbACount } = powerStripSpec;
  const shell = useMemo(() => new RoundedBoxGeometry(mm(length), mm(height - 2), mm(depth), 2, mm(4)),
    [length, height, depth]);
  const panel = useMemo(() => new RoundedBoxGeometry(mm(length - 10), mm(3), mm(depth - 9), 2, mm(1.5)),
    [length, depth]);
  useEffect(() => () => { shell.dispose(); panel.dispose(); }, [shell, panel]);
  const usbX = left + length - 28;
  return <group name="power-strip">
    <mesh geometry={shell} position={[mm(left + length / 2), mm(floor + (height - 2) / 2), mm(z)]}
      castShadow receiveShadow raycast={() => null}>
      <meshStandardMaterial color="#25282a" roughness={0.66} />
    </mesh>
    <mesh geometry={panel} position={[mm(left + length / 2), mm(top - 1.5), mm(z)]} receiveShadow raycast={() => null}>
      <meshStandardMaterial color="#373a3c" roughness={0.77} />
    </mesh>
    {sockets.map(([x, y, centerZ]) => <group key={x}>
      {[-6.3, 6.3].map((offset) => <Detail key={offset} at={[x + offset, y + 0.13, centerZ + 4]} size={[2, 0.3, 7]} color="#0b0e0f" />)}
      <mesh position={[mm(x), mm(y + 0.15), mm(centerZ - 8)]} raycast={() => null}>
        <cylinderGeometry args={[mm(2.8), mm(2.8), mm(0.3), 12]} />
        <meshStandardMaterial color="#0b0e0f" />
      </mesh>
    </group>)}
    {Array.from({ length: usbACount }, (_, index) => z - 13 + index * 8.5).map((portZ) => <group key={portZ}>
      <Detail at={[usbX, top + 0.15, portZ]} size={[13.2, 0.34, 5.8]} color="#656868" />
      <Detail at={[usbX, top + 0.34, portZ]} size={[11.7, 0.25, 4.2]} color="#0a0b0c" />
    </group>)}
    <Detail at={[usbX, top + 0.22, z + 12.5]} size={[8.5, 0.5, 3.3]} color="#131819" />
    <Detail at={[left + 26, top + 1.1, z]} size={[10, 2.4, 18]} color="#171b1c" />
    <Detail at={[left + 46, top + 0.3, z]} size={[4.5, 0.7, 1.2]} color="#65a37a" />
    <mesh position={[mm(left - 4), mm(strainRelief[1]), mm(z)]} rotation-z={Math.PI / 2} raycast={() => null}>
      <cylinderGeometry args={[mm(4.1), mm(5.5), mm(12), 12]} />
      <meshStandardMaterial color="#191d1e" roughness={0.87} />
    </mesh>
    <Detail at={[plug[0], plug[1], (plug[2] + outlet[2]) / 2]} size={[27, 20, 18]} color="#1c2223" />
    <CableTube path={path} radius={3.9} color="#242a2b" />
  </group>;
}
