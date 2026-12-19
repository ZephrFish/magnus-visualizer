import { useEffect, useMemo } from 'react';
import { CatmullRomCurve3, TubeGeometry, Vector3 } from 'three';
import { Shell, graphite, silver } from './DeviceParts';
import { deskLaptops, verticalStand, type DeskLaptopModel } from './tabletopLaptop';

const aluminum = '#a9adb4';

function StandArches({ thickness }: { thickness: number }) {
  const { width, depth, height, seatHeight } = verticalStand;
  const radius = 5.5;
  const span = width / 2 - radius;
  const outer = depth / 2 - radius;
  const inner = thickness / 2 + radius;
  const geometry = useMemo(() => {
    const course = new CatmullRomCurve3([
      new Vector3(-span, radius, outer), new Vector3(-0.67 * span, 29, outer * 0.76),
      new Vector3(0, height - radius, inner), new Vector3(0.67 * span, 29, outer * 0.76),
      new Vector3(span, radius, outer),
    ]);
    return new TubeGeometry(course, 40, radius, 12, false);
  }, [span, outer, inner, height]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <group name="bookarc-flex-stand">
    {[-1, 1].map(side => <group key={side} rotation-y={side < 0 ? Math.PI : 0}>
      <mesh geometry={geometry} castShadow receiveShadow>
        <meshStandardMaterial color={graphite} metalness={0.65} roughness={0.4} />
      </mesh>
      {[-span, span].map(x => <mesh key={x} position={[x, radius, outer]} castShadow receiveShadow>
        <sphereGeometry args={[radius, 16, 12]} />
        <meshStandardMaterial color={graphite} metalness={0.65} roughness={0.4} />
      </mesh>)}
    </group>)}
    {[-63, 63].map(x => <Shell key={x} at={[x, seatHeight / 2, 0]} size={[23, seatHeight, thickness + 12]} color="#222328" r={3} />)}
  </group>;
}

function Chassis({ model }: { model: DeskLaptopModel }) {
  const { width, depth, height } = deskLaptops[model];
  const lidThickness = 4.6;
  const baseHeight = height - lidThickness;
  return <>
    <Shell at={[0, baseHeight / 2, 0]} size={[width, baseHeight, depth]} color={aluminum} r={3.8} metal={0.55} />
    <Shell at={[0, baseHeight + lidThickness / 2, 0]} size={[width, lidThickness, depth]} color={silver} r={2.1} metal={0.55} />
    {[-1, 1].flatMap(side => [0, 1, 2].map(index =>
      <Shell key={side + ':' + index} at={[side * (width / 2 - 0.12), baseHeight * 0.62, -depth / 2 + 31 + index * 16]}
        size={[0.23, 2.6, index === 0 ? 12 : 8.5]} color="#292d32" r={0.1} />))}
  </>;
}

export default function DeskLaptopScene({ model }: { model: DeskLaptopModel }) {
  const { depth, height } = deskLaptops[model];
  return <group rotation-y={Math.PI / 2}>
    <StandArches thickness={height} />
    <group name="closed-desk-laptop" position={[0, verticalStand.seatHeight + depth / 2, -height / 2]} rotation-x={Math.PI / 2}>
      <group rotation-y={Math.PI}><Chassis model={model} /></group>
    </group>
  </group>;
}
