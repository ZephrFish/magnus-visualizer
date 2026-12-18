import { ergoArchScreenIndex } from './ergoArch';
import { useEffect, useMemo } from 'react';
import { BufferGeometry, Float32BufferAttribute, Matrix4, Path, Quaternion, Shape, Vector3 } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mm } from './geometry';
import { clampGeometry, curveDepth, headOffset, plateBack, screenRig, screenSize, type Monitor } from './monitors';
import { headRotation, linkDimensions } from './contact';
import type { ArmSection } from './armDragPose';
import type { MonitorDragMode, useSceneDrag } from './useSceneDrag';
import LaptopScene from './LaptopScene';
import ErgoArchScene from './ErgoArchScene';
import { laptopPreview } from './laptop';
import type { Point, Setup } from './setup';

const ink = { shell: '#262a2c', joints: '#3b4143', panel: '#142026', sheath: '#171a1c', bolts: '#899193', accent: '#7e3030' };
const metres = (point: Point) => point.map(mm) as Point;

function Solid({ position, size, color = ink.shell }: { position: Point; size: Point; color?: string }) {
  return <mesh position={metres(position)} castShadow receiveShadow>
    <boxGeometry args={metres(size)} />
    <meshStandardMaterial color={color} metalness={0.28} roughness={0.6} />
  </mesh>;
}

function Housing({ size, position, color, radius }: { size: Point; position: Point; color: string; radius: number }) {
  const [width, height, depth] = size;
  const shape = useMemo(() => new RoundedBoxGeometry(mm(width), mm(height), mm(depth), 3, mm(radius)),
    [width, height, depth, radius]);
  useEffect(() => () => shape.dispose(), [shape]);
  return <mesh geometry={shape} position={metres(position)} castShadow receiveShadow>
    <meshStandardMaterial color={color} metalness={0.28} roughness={0.6} />
  </mesh>;
}

function Round({ at, radius, height, color = ink.joints, face = 'up' }: {
  at: Point; radius: number; height: number; color?: string; face?: 'up' | 'rear' | 'side';
}) {
  return (
    <mesh position={metres(at)} rotation-x={face === 'rear' ? Math.PI / 2 : 0}
      rotation-z={face === 'side' ? Math.PI / 2 : 0} castShadow receiveShadow>
      <cylinderGeometry args={[mm(radius), mm(radius), mm(height), 40]} />
      <meshStandardMaterial color={color} metalness={0.42} roughness={0.56} />
    </mesh>
  );
}

function Clamp({ rig, color }: { rig: ReturnType<typeof screenRig>; color: string }) {
  const { mount, edge, clampX } = rig;
  const fit = clampGeometry(mount, edge, rig.thickness);
  const { plateWidth: width, bite, spineRear, lowerContactY } = fit;
  const screwXs = mount === 'vertical' ? [-width * 0.27, width * 0.27] : [mount === 'dual' ? 0 : width * 0.24];

  return <group name={'monitor-clamp-' + mount} position={[mm(clampX), mm(rig.surfaceY), 0]}
    userData={{ dragIndex: rig.key, dragSection: 'clamp' }}>
    <Solid size={[width, 5, bite + 4]} position={[0, fit.upperContactY + 2.5, edge + (bite - 4) / 2]} color={color} />
    <Solid size={[width - 6, 30, edge - spineRear]} position={[0, -12, (edge + spineRear) / 2]} color={color} />
    <Solid size={[width - 8, 6, 42]} position={[0, lowerContactY - 11, edge + 16]} color={color} />
    <Solid size={[width - 14, 3, 36]} position={[0, lowerContactY - 1.5, edge + 23]} color={ink.sheath} />
    {screwXs.map((x) => <group key={x}>
      <Round at={[x, 5.15, edge + 11]} radius={5.5} height={0.6} color={ink.bolts} />
      <Round at={[x, 5.55, edge + 11]} radius={2.6} height={0.7} color={ink.sheath} />
      <Round at={[x, lowerContactY - 6, edge + 20]} radius={4} height={9} color={ink.bolts} />
    </group>)}
    {mount === 'vertical' && <>
      <Solid size={[74, 389, 42]} position={[0, 205.5, edge + 35]} color={color} />
      <Solid size={[74, 5, 42]} position={[0, 398.5, edge + 35]} color={ink.joints} />
      <Solid size={[21, 366, 2]} position={[0, 202, edge + 13]} color={ink.sheath} />
      {[138, 368].map((y) => <group key={y}>
        <Solid size={[15, 42, 19]} position={[-40, y, edge + 36]} color={ink.joints} />
        <Solid size={[15, 42, 19]} position={[40, y, edge + 36]} color={ink.joints} />
      </group>)}
    </>}
  </group>;
}

function ArmLink({ from, to, color, sheathColor, heavy, index, section, highlighted }: {
  from: Point; to: Point; color: string; sheathColor: string; heavy: boolean; index: number; section: ArmSection; highlighted: boolean;
}) {
  const origin = new Vector3(...metres(from));
  const direction = new Vector3(...metres(to)).sub(origin);
  const length = direction.length() * 1000;
  const y = direction.normalize();
  const x = new Vector3().crossVectors(new Vector3(0, 1, 0), y).normalize();
  const z = new Vector3().crossVectors(x, y).normalize();
  const rotation = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z));
  const { width, thickness, endInset } = linkDimensions(heavy);

  return <group name={section + '-arm-with-cable-sheath'}
    position={origin} quaternion={rotation} userData={{ dragIndex: index, dragSection: section }}>
    <Housing radius={4} size={[width, length - endInset * 2, thickness]} position={[0, length / 2, 0]} color={highlighted ? '#83ad9e' : color} />
    <Solid size={[width - 7, length - 51, 3.6]} position={[0, length / 2, thickness / 2 + 1.8]} color={sheathColor} />
    <Solid size={[width - 12, length - 66, 1.4]} position={[0, length / 2, -thickness / 2 - 0.7]}
      color={sheathColor === ink.sheath ? ink.joints : sheathColor} />
    {section === 'upper' && <>
      <Housing position={[0, length - 13, 0]} size={[width - 6, 24, thickness - 6]} radius={7} color={color} />
      <Round at={[0, length - 31, -thickness / 2 - 1.2]} radius={5.5} height={2} face="rear" color={ink.bolts} />
      <Solid size={[13, 1.6, 2]} position={[0, length - 42, -thickness / 2 - 1.3]} color={ink.accent} />
    </>}
  </group>;
}

// Keep the hinge axis horizontal when the display rotates into portrait.
// The axle, end caps and fasteners use separate faces to avoid depth flicker.
function TiltHinge({ heavy, color }: { heavy: boolean; color: string }) {
  const width = heavy ? 52 : 42;
  const radius = heavy ? 21 : 18;
  return <group name="monitor-tilt-hinge">
    <Round at={[0, 0, 0]} radius={radius} height={width} face="side" color={ink.joints} />
    {[-1, 1].map(side => <group key={side} position-x={mm(side * width / 2)}>
      <Round at={[side, 0, 0]} radius={radius - 1} height={2} face="side" color={color} />
      <Round at={[side * 2.25, 0, 0]} radius={radius - 4} height={0.5} face="side" color={ink.sheath} />
      <Round at={[side * 2.75, 0, 0]} radius={5} height={0.5} face="side" color={ink.bolts} />
      <mesh position-x={mm(side * 3.05)} rotation-z={Math.PI / 2}>
        <cylinderGeometry args={[mm(2.4), mm(2.4), mm(0.2), 6]} />
        <meshStandardMaterial color={ink.sheath} />
      </mesh>
    </group>)}
  </group>;
}

function Vesa({ screen, heavy, color }: { screen: Monitor; heavy: boolean; color: string }) {
  const shape = useMemo(() => {
    const plate = new Shape();
    const width = mm(heavy ? 124 : 115) / 2;
    const height = mm(113) / 2;
    const corner = mm(7);
    plate.moveTo(-width + corner, -height);
    plate.lineTo(width - corner, -height);
    plate.quadraticCurveTo(width, -height, width, -height + corner);
    plate.lineTo(width, height - corner);
    plate.quadraticCurveTo(width, height, width - corner, height);
    plate.lineTo(-width + corner, height);
    plate.quadraticCurveTo(-width, height, -width, height - corner);
    plate.lineTo(-width, -height + corner);
    plate.quadraticCurveTo(-width, -height, -width + corner, -height);
    for (const distance of [75, 100]) {
      for (const x of [-1, 1]) {
        for (const y of [-1, 1]) {
          const hole = new Path();
          hole.absarc(mm(x * distance / 2), mm(y * distance / 2), mm(3.2), 0, Math.PI * 2, true);
          plate.holes.push(hole);
        }
      }
    }
    return plate;
  }, [heavy]);
  const pattern = typeof screen.vesa === 'number' ? screen.vesa : null;
  return (
    <group name="vesa-quick-release-plate">
      <Housing size={[heavy ? 42 : 35, 42, 20]} position={[0, 0, 14]} radius={5} color={color} />
      {screen.laptop ? <>
        <Solid size={[laptopPreview.adapterWidth, laptopPreview.adapterHeight, 9]} position={[0, 0, headOffset - 2]} color="#34393a" />
        <Solid size={[24, 6, 8]} position={[0, -35, headOffset - 6]} color={ink.joints} />
        {[-19, 19].map((y) => <Round key={y} at={[0, y, headOffset - 6.5]} radius={3.8} height={2.1}
          face="rear" color={ink.bolts} />)}
      </> : <>
        <mesh position-z={mm(plateBack)} castShadow receiveShadow>
          <extrudeGeometry args={[shape, { depth: mm(4), bevelEnabled: false }]} />
          <meshStandardMaterial color={color} metalness={0.46} roughness={0.55} />
        </mesh>
        {heavy && <group name="heavy-duty-vesa-handle">
          {[-1, 1].map(side => <group key={side}>
            <Housing size={[10, 228, 11]} position={[side * 56, 0, plateBack - 5.5]} radius={2} color={ink.shell} />
            <Housing size={[122, 14, 11]} position={[0, side * 112, plateBack - 5.5]} radius={3} color={ink.shell} />
            {[-32, 32].map(y => <Round key={y} at={[side * 56, y, plateBack - 11.5]} radius={3.2}
              height={1.5} face="rear" color={ink.bolts} />)}
          </group>)}
        </group>}
        <Solid size={[28, 8, 9]} position={[0, 58, headOffset - 6]} color={ink.joints} />
      </>}
      {!screen.laptop && pattern !== null && [-1, 1].flatMap((side) => [-1, 1].map((top) =>
        <Round key={side + '-' + top} at={[side * pattern / 2, top * pattern / 2, headOffset - 5.8]}
          radius={4.3} height={2.2} face="rear" color={ink.bolts} />,
      ))}
    </group>
  );
}

function panelGeometry(width: number, height: number, front: number, back: number, radius: number) {
  const segments = radius ? 32 : 1;
  const points: number[] = [];
  const uv: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= segments; i++) {
    const x = width * (i / segments - 0.5);
    const bend = curveDepth(x, radius);
    for (const [y, z] of [[-height / 2, front], [height / 2, front], [height / 2, back], [-height / 2, back]]) {
      uv.push(i / segments, y / height + 0.5);
      points.push(mm(x), mm(y), mm(z + bend));
    }
  }
  for (let i = 0; i < segments; i++) {
    const start = i * 4;
    for (let side = 0; side < 4; side++) {
      const a = start + side;
      const b = start + (side + 1) % 4;
      indices.push(a, a + 4, b, b, a + 4, b + 4);
    }
  }
  const end = segments * 4;
  indices.push(0, 1, 2, 0, 2, 3, end, end + 2, end + 1, end, end + 3, end + 2);
  const geometry = new BufferGeometry();
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geometry.setAttribute('position', new Float32BufferAttribute(points, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// Two luminous curves meet at the panel edges, including on adjacent screens.
const wallpaper = {
  vertexShader: `varying vec2 point;
    void main() {
      point = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: `varying vec2 point;
    void main() {
      float x = point.x * 6.283185;
      float y = point.y - 0.5;
      float a = abs(y - 0.18*sin(x));
      float b = abs(y + 0.13*sin(x) + 0.04*cos(x));
      float glow = exp(-13.0*a) + 0.65*exp(-15.0*b);
      vec3 color = vec3(0.004,0.011,0.024) + vec3(0.045,0.23,0.55)*glow;
      color += vec3(0.44,0.65,0.82)*(exp(-160.0*a)+0.6*exp(-120.0*b));
      gl_FragColor = vec4(color, 1.0);
      #include <colorspace_fragment>
    }`,
};

function Display({ screen, index, highlighted, fineAdjustments }: {
  screen: Monitor; index: number; highlighted: boolean; fineAdjustments: boolean;
}) {
  const { width, height } = screenSize(screen);
  const widthIn = width - screen.bezel * 2;
  const heightIn = height - screen.bezel * 2;
  const geometry = useMemo(() => panelGeometry(width, height, screen.depth, 0, screen.radius),
    [width, height, screen.depth, screen.radius]);
  const face = useMemo(() => panelGeometry(widthIn, heightIn, screen.depth + 0.8, screen.depth - 0.2, screen.radius),
    [widthIn, heightIn, screen.depth, screen.radius]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => face.dispose(), [face]);

  return (
    <group name="generic-monitor-housing"
      userData={{ dragIndex: index, dragSection: 'screen', rotationCorner: fineAdjustments ? [mm(width / 2 - 70), mm(height / 2 - 70)] : undefined }}
      position={metres([-screen.offsetX, -screen.offsetY,
      headOffset - curveDepth(screen.offsetX, screen.radius)])}>
      <mesh geometry={geometry} castShadow receiveShadow><meshStandardMaterial color={highlighted ? "#3288ff" : "#25272b"} roughness={0.72} /></mesh>
      <mesh geometry={face} receiveShadow>
        <shaderMaterial {...wallpaper} />
      </mesh>
      {fineAdjustments && <group position={metres([width / 2 - 22, height / 2 - 22, curveDepth(width / 2 - 22, screen.radius) + screen.depth / 2])}
        userData={{ dragIndex: index, dragSection: 'rotation' }}>
        <Solid size={[27, 27, screen.depth + 6]} position={[0, 0, 0]} color="#83ad9e" />
        <mesh userData={{ dragHandle: true }}>
          <boxGeometry args={metres([55, 55, screen.depth + 12])} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      </group>}
    </group>
  );
}

export default function MonitorScene({ setup, hideDisplays, monitorDragMode, hover }: {
  setup: Setup; hideDisplays: boolean; monitorDragMode: MonitorDragMode; hover: ReturnType<typeof useSceneDrag>['hover'];
}) {
  const { monitors: layout, deskId, finish } = setup;
  const rigs = layout.screens.map((_, index) => screenRig(layout, index, deskId, setup.riser));
  // Mount a single light on the highest arm tier so stacked displays stay clear.
  const litIndex = setup.ergoArch ? ergoArchScreenIndex(layout.screens, rigs) : -1;
  const hoveredClamp = hover?.section === 'clamp' ? rigs[hover.index]?.key : undefined;
  return <group name="monitor-mounts">
    {rigs.map((rig, index) => {
      const screen = layout.screens[index];
      const { pivot, mount, elbow, vesa } = rig;
      const heavy = mount === 'heavy';
      const white = (setup.armFinish ?? finish) === 'white' && (mount === 'single' || mount === 'dual');
      const color = white ? '#ddddda' : ink.shell;
      const sheathColor = white ? color : ink.sheath;
      const clampColor = hoveredClamp === rig.key ? '#83ad9e' : color;
      const highlighted = hover?.index === index && (hover.section === 'screen' || monitorDragMode === 'position' && hover.section === 'clamp');
      return <group key={index} name={'screen-arm-' + (index + 1)}>
        {index === rig.key && <Clamp rig={rig} color={clampColor} />}
        {mount === 'vertical' && <Solid size={[49, 36, 31]} position={pivot} color={color} />}
        <group userData={{ dragIndex: rig.key, dragSection: 'clamp' }}>
          <Round at={[pivot[0], mount === 'vertical' ? pivot[1] : (pivot[1] + rig.surfaceY + 5) / 2, pivot[2]]}
            radius={heavy ? 23 : 18} height={mount === 'vertical' ? 18 : pivot[1] - rig.surfaceY - 5} color={clampColor} />
        </group>
        <ArmLink from={pivot} to={elbow} color={color} sheathColor={sheathColor} heavy={heavy} index={index} section="lower"
          highlighted={hover?.index === index && hover.section === 'lower'} />
        <Round at={elbow} radius={heavy ? 24 : 19} height={heavy ? 49 : 41} color={color} />
        <Round at={[elbow[0], elbow[1] + 17, elbow[2]]} radius={7} height={4} color={ink.bolts} />
        <ArmLink from={elbow} to={vesa} color={color} sheathColor={sheathColor} heavy={heavy} index={index} section="upper"
          highlighted={hover?.index === index && hover.section === 'upper'} />
        <group position={metres(vesa)} rotation-y={headRotation(screen.pose)[1]}>
          <TiltHinge heavy={heavy} color={color} />
        </group>
        <group position={metres(vesa)} rotation={headRotation(screen.pose)}>
          <Vesa screen={screen} heavy={heavy} color={color} />
          {index === litIndex && <ErgoArchScene screen={screen} on={!setup.ergoArchOff}
            heightOffset={setup.ergoArchHeight ?? 0} index={index} highlighted={hover?.section === 'light-height'} />}
          {screen.laptop ? <LaptopScene index={index} showComputer={!hideDisplays} highlighted={highlighted} />
            : !hideDisplays && <Display screen={screen} index={index} fineAdjustments={monitorDragMode === 'fine' && index !== litIndex} highlighted={highlighted} />}
        </group>
      </group>;
    })}
  </group>;
}
