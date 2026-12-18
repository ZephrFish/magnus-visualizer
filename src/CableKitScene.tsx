import { useMemo } from 'react';
import { Vector3 } from 'three';
import { cableKitSpec, legSheathGeometry } from './cableKit';
import type { DeskId, Finish } from './catalog';
import { mm } from './geometry';
import { CableTube } from './CableTube';
import type { Point } from './setup';

const metres = (point: Point) => point.map(mm) as Point;
const housing = (finish: Finish) => finish === 'white' ? '#dededa' : '#282a2c';

function Piece({ size, at, color }: { size: Point; at: Point; color: string }) {
  return <mesh position={metres(at)} receiveShadow castShadow raycast={() => null}>
    <boxGeometry args={metres(size)} />
    <meshStandardMaterial color={color} roughness={0.73} />
  </mesh>;
}

export function CableAnchor({ at, finish, rotation = 0 }: { at: Point; finish: Finish; rotation?: number }) {
  const { width, height, depth } = cableKitSpec.anchor;
  const color = housing(finish);
  return <group position={metres(at)} rotation-x={rotation} name="magnetic-cable-anchor">
    <Piece at={[0, 1.2, 0]} size={[width, 2.4, depth]} color={color} />
    {[-1, 1].map((side) => <Piece key={side} at={[side * 8.1, height / 2, 0]}
      size={[9.5, height - 4, depth]} color={color} />)}
    <Piece at={[0, height - 0.8, 0]} size={[width, 1.6, depth]} color={color} />
  </group>;
}

export function LegSheath({ deskId, height, side, finish }: {
  deskId: DeskId; height: number; side: 'left' | 'right'; finish: Finish;
}) {
  const { at, cable } = useMemo(() => legSheathGeometry(deskId, height, side), [deskId, height, side]);
  const path = useMemo(() => cable.map((point) => new Vector3(...point)), [cable]);
  const { width, height: length, depth } = cableKitSpec.sheath;
  const color = housing(finish);
  return <group name="magnetic-leg-cable-sheath">
    <group position={metres(at)}>
      <Piece at={[0, 0, -depth / 2 + 1.3]} size={[width, length, 2.6]} color={color} />
      {[-1, 1].map((edge) => <Piece key={edge} at={[edge * (width / 2 - 1.3), 0, 1.3]}
        size={[2.6, length, depth - 2.6]} color={color} />)}
    </group>
    <CableTube path={path} radius={3} color="#424b4b" />
  </group>;
}
