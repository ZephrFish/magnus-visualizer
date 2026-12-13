import { useMemo } from 'react';
import { Shape } from 'three';
import { casterPreview, casterSpec } from './casters';
import { mm, preview } from './geometry';

function brakeOutline() {
  const shape = new Shape();
  shape.moveTo(mm(-7), mm(-3));
  shape.lineTo(mm(7), mm(-3));
  shape.quadraticCurveTo(mm(11), mm(2), mm(10), mm(14));
  shape.quadraticCurveTo(mm(9), mm(20), 0, mm(21));
  shape.quadraticCurveTo(mm(-9), mm(20), mm(-10), mm(14));
  shape.quadraticCurveTo(mm(-11), mm(2), mm(-7), mm(-3));
  return shape;
}

export default function CasterScene({ x, z, end, locked }: { x: number; z: number; end: number; locked: boolean }) {
  const { tireRadius, tireWidth, wheelCenterX, axleOffset, brakePivotY, brakePivotZ } = casterPreview;
  const mountingPlane = casterSpec.rise + preview.footShellBottom;
  const brake = useMemo(brakeOutline, []);
  return <group name="lockable-caster" position={[mm(x), 0, mm(z)]} rotation-y={end < 0 ? Math.PI : 0}>
    <mesh position-y={mm(mountingPlane + 3)} castShadow>
      <cylinderGeometry args={[mm(4.5), mm(4.5), mm(12), 18]} />
      <meshStandardMaterial color="#687070" roughness={0.4} metalness={0.72} />
    </mesh>
    <mesh position-y={mm(mountingPlane - 4)} castShadow receiveShadow>
      <cylinderGeometry args={[mm(10.5), mm(10.5), mm(8), 6]} />
      <meshStandardMaterial color="#53595b" roughness={0.45} metalness={0.66} />
    </mesh>
    <mesh position-y={mm(mountingPlane - 12)} castShadow>
      <cylinderGeometry args={[mm(9.7), mm(11), mm(8), 24]} />
      <meshStandardMaterial color="#282c2d" roughness={0.58} />
    </mesh>
    <mesh position={[0, mm(38), mm(axleOffset / 2)]} rotation-x={-0.22} castShadow>
      <boxGeometry args={[mm(16), mm(31), mm(20)]} />
      <meshStandardMaterial color="#292e30" roughness={0.65} />
    </mesh>
    <mesh position={[0, mm(tireRadius), mm(axleOffset)]} rotation-z={Math.PI / 2} castShadow>
      <cylinderGeometry args={[mm(9), mm(9), mm(39), 20]} />
      <meshStandardMaterial color="#2b3032" metalness={0.4} roughness={0.55} />
    </mesh>
    {[-1, 1].map((side) => <group key={side} position={[mm(side * wheelCenterX), mm(tireRadius), mm(axleOffset)]}
      rotation-z={side * -Math.PI / 2}>
      <mesh castShadow receiveShadow>
        <cylinderGeometry args={[mm(tireRadius), mm(tireRadius), mm(tireWidth), 48]} />
        <meshStandardMaterial color="#222526" roughness={0.83} />
      </mesh>
      <mesh position-y={mm(tireWidth / 2 + 0.35)}>
        <cylinderGeometry args={[mm(19.5), mm(21.5), mm(0.7), 40]} />
        <meshStandardMaterial color="#35393b" roughness={0.59} />
      </mesh>
      <mesh position-y={mm(tireWidth / 2 + 0.75)}>
        <cylinderGeometry args={[mm(10.5), mm(11.5), mm(1), 32]} />
        <meshStandardMaterial color="#25292a" roughness={0.65} />
      </mesh>
    </group>)}
    <group position={[0, mm(brakePivotY), mm(brakePivotZ)]} rotation-x={locked ? 0.32 : -0.78}>
      <mesh rotation-x={-Math.PI / 2} scale-y={-1} castShadow receiveShadow>
        <extrudeGeometry args={[brake, { depth: mm(4), bevelEnabled: false, curveSegments: 10 }]} />
        <meshStandardMaterial color="#343839" roughness={0.74} />
      </mesh>
      {[8, 13, 17].map((ridge) => <mesh key={ridge} position={[0, mm(4.5), mm(ridge)]}>
        <boxGeometry args={[mm(12), mm(1), mm(1)]} />
        <meshStandardMaterial color="#232728" roughness={0.84} />
      </mesh>)}
      {locked && <mesh position={[0, mm(4.55), mm(4)]}>
        <boxGeometry args={[mm(5), mm(1), mm(4)]} />
        <meshStandardMaterial color="#a13633" roughness={0.72} />
      </mesh>}
    </group>
  </group>;
}
