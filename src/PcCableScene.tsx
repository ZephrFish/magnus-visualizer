import { useMemo } from 'react';
import type { Vector3 } from 'three';
import { CablePlug, CableTube } from './CableTube';
import { mm } from './geometry';
import { pcCableRoutes } from './pcCables';
import type { Setup } from './setup';

function RearPlug({ at, power = false }: { at: Vector3; power?: boolean }) {
  const width = power ? 28 : 18;
  const height = power ? 20 : 10;
  return <group position={at.toArray().map(mm) as [number, number, number]}>
    <mesh position-z={mm(-1.5)}>
      <boxGeometry args={[mm(width + 5), mm(height + 5), mm(3)]} />
      <meshStandardMaterial color="#65696b" metalness={0.45} />
    </mesh>
    <mesh position-z={mm(-14)} castShadow>
      <boxGeometry args={[mm(width), mm(height), mm(24)]} />
      <meshStandardMaterial color="#252729" />
    </mesh>
    <mesh position-z={mm(-32)} rotation-x={Math.PI / 2}>
      <cylinderGeometry args={[mm(5), mm(3.6), mm(12), 12]} />
      <meshStandardMaterial color="#343638" />
    </mesh>
  </group>;
}

export default function PcCableScene({ setup, isolate, hideDisplays }: {
  setup: Setup; isolate: boolean; hideDisplays: boolean;
}) {
  const routes = useMemo(() => pcCableRoutes(setup), [setup]);
  if (!routes) return null;
  const { psu, socket, inside, displays } = routes;
  return <group name="PC power and display leads">
    {!isolate && <RearPlug at={psu[0]} power />}
    <CableTube path={isolate ? inside : [...psu.slice(0, -1), ...inside]} radius={3.5} color="#252728" />
    <CablePlug socket={socket} />
    {displays.map(({ arm, inside, gpu, rotation }, index) => <group key={index}>
      {!isolate && <RearPlug at={gpu[0]} />}
      {!isolate && !hideDisplays && <mesh position={arm[0].clone().multiplyScalar(mm(1)).toArray()} rotation={[rotation.x, rotation.y, rotation.z, rotation.order]}>
        <boxGeometry args={[mm(18), mm(9), mm(16)]} />
        <meshStandardMaterial color="#393b3d" />
      </mesh>}
      <CableTube radius={2.6} color="#383b3d" path={[
        ...(!isolate && !hideDisplays ? arm : []), ...inside,
        ...(!isolate ? gpu.slice(0, -1).reverse() : []),
      ]} />
    </group>)}
  </group>;
}
