import { useMemo } from 'react';
import { Shape, Vector2 } from 'three';
import type { Finish } from './catalog';
import { mm } from './geometry';
import { hangerProfile, hangerHeadset } from './hanger';

function bandShape(radiusX: number, radiusY: number, centerY: number, thickness: number, inset = 0) {
  const outline = new Shape();
  const steps = 44;
  for (let index = 0; index <= steps; index++) {
    const angle = inset + (Math.PI - 2 * inset) * index / steps;
    const x = mm(Math.cos(angle) * radiusX);
    const y = mm(centerY + Math.sin(angle) * radiusY);
    if (index === 0) outline.moveTo(x, y);
    else outline.lineTo(x, y);
  }
  for (let index = steps; index >= 0; index--) {
    const angle = inset + (Math.PI - 2 * inset) * index / steps;
    outline.lineTo(mm(Math.cos(angle) * (radiusX - thickness)), mm(centerY + Math.sin(angle) * (radiusY - thickness)));
  }
  outline.closePath();
  return outline;
}

const bowl = [[0, -9], [35, -9], [43, -7], [45, -3], [44, 3], [40, 8], [35, 11], [0, 11]];
const plate = [[0, 10], [33, 10], [36, 11.5], [35, 13], [32, 14], [0, 14]];
const cushion = [[43, -5], [46, -8], [46, -15], [43, -21], [36, -23], [30, -22], [27, -17], [27, -10], [33, -6], [43, -5]];
const profile = (points: number[][]) => points.map(([radius, depth]) => new Vector2(mm(radius), mm(depth)));

const shellProfile = profile(bowl);
const plateProfile = profile(plate);
const cushionProfile = profile(cushion);

export default function HeadsetScene({ finish }: { finish: Finish }) {
  const steel = useMemo(() => bandShape(84.5, 92, -78, 3.6), []);
  const strap = useMemo(() => bandShape(79, 78, -78, 2.3, 0.24), []);
  const white = finish === 'white';
  const shell = white ? '#d4d3ce' : '#383b3e';
  const metal = white ? '#adafac' : '#505559';
  const pads = white ? '#c6c4bd' : '#222527';
  return <group name="arctis-nova-pro-wireless-headset"
    position={[0, mm(hangerProfile.saddleTop + hangerProfile.padThickness), mm(hangerHeadset.centerZ)]}>
    <mesh position-z={mm(-15)} castShadow receiveShadow>
      <extrudeGeometry args={[steel, { depth: mm(30), bevelEnabled: false }]} />
      <meshStandardMaterial color={metal} roughness={0.46} metalness={0.68} />
    </mesh>
    <mesh position-z={mm(-15)} castShadow receiveShadow>
      <extrudeGeometry args={[strap, { depth: mm(30), bevelEnabled: false }]} />
      <meshStandardMaterial color={white ? '#babbb8' : '#2a2c30'} roughness={0.91} side={2} />
    </mesh>
    {[-1, 1].map((side) => <group key={side}>
      <mesh position={[mm(side * 79), mm(-78), mm(-3)]} rotation-z={side * -0.13} castShadow>
        <boxGeometry args={[mm(8), mm(28), mm(23)]} />
        <meshStandardMaterial color={shell} roughness={0.66} />
      </mesh>
      <mesh position={[mm(side * 81), mm(-89), mm(-13)]} rotation-x={-0.54} castShadow>
        <boxGeometry args={[mm(9), mm(34), mm(10)]} />
        <meshStandardMaterial color={shell} roughness={0.66} />
      </mesh>
      <group position={[mm(side * hangerHeadset.cupX), mm(hangerHeadset.cupY), 0]} rotation-z={side * -Math.PI / 2}
        scale-z={0.86}>
        <mesh castShadow receiveShadow>
          <latheGeometry args={[shellProfile, 48]} />
          <meshStandardMaterial color={shell} roughness={0.62} />
        </mesh>
        <mesh castShadow receiveShadow>
          <latheGeometry args={[plateProfile, 48]} />
          <meshStandardMaterial color={metal} roughness={0.51} metalness={0.5} />
        </mesh>
        <mesh castShadow receiveShadow>
          <latheGeometry args={[cushionProfile, 48]} />
          <meshStandardMaterial color={pads} roughness={0.85} />
        </mesh>
        <mesh position-y={mm(-11)}>
          <cylinderGeometry args={[mm(28), mm(28), mm(1.5), 36]} />
          <meshStandardMaterial color="#292d30" roughness={1} />
        </mesh>
        {side < 0 && <mesh position={[mm(20), mm(1), mm(39)]} rotation-x={Math.PI / 2}>
          <cylinderGeometry args={[mm(5), mm(5), mm(5), 20]} />
          <meshStandardMaterial color="#25292a" roughness={0.75} />
        </mesh>}
      </group>
    </group>)}
  </group>;
}
