import { useMemo } from 'react';
import { Path, Shape } from 'three';
import { mm } from './geometry';
import { laptopBase, laptopHinge, laptopPreview, laptopSpec, laptopVents } from './laptop';
import type { Point } from './setup';

function roundedRect(path: Shape | Path, left: number, bottom: number, right: number, top: number, r: number) {
  path.moveTo(mm(left + r), mm(bottom));
  path.lineTo(mm(right - r), mm(bottom));
  path.quadraticCurveTo(mm(right), mm(bottom), mm(right), mm(bottom + r));
  path.lineTo(mm(right), mm(top - r));
  path.quadraticCurveTo(mm(right), mm(top), mm(right - r), mm(top));
  path.lineTo(mm(left + r), mm(top));
  path.quadraticCurveTo(mm(left), mm(top), mm(left), mm(top - r));
  path.lineTo(mm(left), mm(bottom + r));
  path.quadraticCurveTo(mm(left), mm(bottom), mm(left + r), mm(bottom));
  path.closePath();
}

function MetalPanel({ outline, z, depth, color }: { outline: Shape; z: number; depth: number; color: string }) {
  return <mesh position-z={mm(z)} castShadow receiveShadow>
    <extrudeGeometry args={[outline, { depth: mm(depth), bevelEnabled: false, curveSegments: 8 }]} />
    <meshStandardMaterial color={color} metalness={0.42} roughness={0.57} />
  </mesh>;
}

function Part({ size, at, color, metal = 0.22, emissive }: {
  size: Point; at: Point; color: string; metal?: number; emissive?: string;
}) {
  return <mesh position={at.map(mm) as Point} castShadow receiveShadow>
    <boxGeometry args={size.map(mm) as Point} />
    <meshStandardMaterial color={color} roughness={0.62} metalness={metal} emissive={emissive}
      emissiveIntensity={emissive ? 0.25 : 0} />
  </mesh>;
}

const dimensions = laptopPreview;
const corner = laptopSpec.width / 2;
const deckTop = dimensions.panelZ + dimensions.gauge;

export default function LaptopScene({ index, highlighted, showComputer }: {
  index: number; highlighted: boolean; showComputer: boolean;
}) {
  const { deck, apron, grilles, padHoles } = useMemo(() => {
    const deck = new Shape();
    const apron = new Shape();
    const handle = new Path();
    roundedRect(deck, -corner, dimensions.frontBend, corner, dimensions.rear, 9);
    roundedRect(apron, -corner + 1, dimensions.front, corner - 1, dimensions.frontBend + 2, 8);
    roundedRect(handle, 23, dimensions.front + 4, 110, dimensions.frontBend - 2, 5);
    apron.holes.push(handle);
    const grilles = laptopVents.map(({ x, low, high }) => {
      const opening = new Path();
      roundedRect(opening, x - 4.1, low, x + 4.1, high, 4);
      deck.holes.push(opening);
      const inset = new Shape();
      roundedRect(inset, x - 4.4, low - 0.3, x + 4.4, high + 0.3, 4);
      return inset;
    });
    const padHoles = [-1, 1].flatMap((side) => [-68, 88].map((y) => [side * 130, y] as const));
    return { deck, apron, grilles, padHoles };
  }, []);
  const color = highlighted ? '#657f77' : '#313637';
  return <group name={'laptop-attachment-' + (index + 1)} userData={{ dragIndex: index, dragSection: 'screen' }}>
    <MetalPanel outline={deck} z={dimensions.panelZ} depth={dimensions.gauge} color={color} />
    <MetalPanel outline={apron} z={26.5} depth={3} color={color} />
    <Part size={[276, 4, 9.5]} at={[0, dimensions.frontBend + 1, 31]} color={color} />
    {[-1, 1].map((side) => <Part key={side} size={[91, 3.3, 11]} at={[side * 83, dimensions.frontBend + 5, deckTop + 5]} color="#25292b" />)}
    {grilles.map((shape, i) => <mesh key={i} position-z={mm(dimensions.panelZ - 0.9)} receiveShadow>
      <shapeGeometry args={[shape, 8]} />
      <meshStandardMaterial color="#525859" roughness={0.9} metalness={0.12} wireframe />
    </mesh>)}
    {padHoles.map(([x, y]) => <mesh key={x + '/' + y} position={[mm(x), mm(y), mm(deckTop + 0.75)]}>
      <cylinderGeometry args={[mm(7), mm(7), mm(1.5), 24]} />
      <meshStandardMaterial color="#1e2324" roughness={0.91} />
    </mesh>)}
    {showComputer && <LaptopComputer />}
  </group>;
}

function LaptopComputer() {
  const { deviceWidth, deviceDepth, baseThickness, baseFront, baseBottom, deviceHeight, hingePitch, screenThickness } = dimensions;
  const top = baseBottom + baseThickness;
  const keyDepth = 12;
  return <group name="generic-laptop">
    <Part size={[deviceWidth, deviceDepth, baseThickness]} at={laptopBase} color="#6a7174" metal={0.55} />
    <Part size={[276, 84, 1]} at={[0, baseFront + 155, top + 0.5]} color="#313638" />
    {Array.from({ length: 5 }, (_, row) => <group key={row} position-y={mm(baseFront + 122 + row * 16)}>
      {Array.from({ length: 14 }, (_, column) => <Part key={column} size={[16, keyDepth, 1.15]}
        at={[(column - 6.5) * 19, 0, top + 1.2]} color="#1c2224" />)}
    </group>)}
    <Part size={[105, 63, 0.7]} at={[0, baseFront + 49, top + 0.45]} color="#596165" />
    <Part size={[25, 2, 1]} at={[deviceWidth / 2 - 20, baseFront + 18, baseBottom + 5]} color="#25292c" />
    <group position={laptopHinge.map(mm) as Point} rotation-x={hingePitch}>
      <Part size={[deviceWidth, deviceHeight, screenThickness]} at={[0, deviceHeight / 2, 0]} color="#3f464a" metal={0.51} />
      <Part size={[deviceWidth - 12, deviceHeight - 15, 0.8]} at={[0, deviceHeight / 2 + 1, screenThickness / 2 + 0.38]}
        color="#263c4c" emissive="#152b3a" />
      <Part size={[3.8, 2.9, 0.5]} at={[0, deviceHeight - 3.4, screenThickness / 2 + 0.35]} color="#141819" />
    </group>
  </group>;
}
