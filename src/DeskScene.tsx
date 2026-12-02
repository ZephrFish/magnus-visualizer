import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react';
import { Color, MathUtils, Vector3, type Group } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { finishes, getDesk } from './catalog';
import { coverRotation, deskGeometry, mm, preview } from './geometry';
import { type CameraPose, type Point, type Setup, type View } from './setup';

interface SceneProps {
  setup: Setup;
  isolate: boolean;
  cameraReset: number;
  onCameraChange: (pose: CameraPose) => void;
}

function Box({ size, at, color, children, emissive }: {
  size: Point; at: Point; color: string; children?: ReactNode; emissive?: string;
}) {
  return (
    <mesh position={at.map(mm) as Point} castShadow receiveShadow>
      <boxGeometry args={size.map(mm) as Point} />
      <meshStandardMaterial color={color} metalness={0.31} roughness={0.64}
        emissive={emissive} emissiveIntensity={emissive ? 0.75 : 0} />
      {children}
    </mesh>
  );
}

function Foot({ x, z, height, color, powered }: {
  x: number; z: number; height: number; color: string; powered: boolean;
}) {
  const upperY = height - 42;
  const middleY = 334 + (height - 650) / 2;
  const legDepth = 86;
  return (
    <group>
      <Box size={[preview.footWidth, 21, preview.footDepth]} at={[x, 15.5, 20]} color={color} />
      {[-1, 1].map((side) => (
        <Box key={side} size={[47, 5, 40]} at={[x, 2.5, 20 + side * (preview.footDepth / 2 - 37)]}
          color="#222526" />
      ))}
      <Box size={[77, 423, legDepth]} at={[x, preview.footHeight + 211.5, z]} color={color} />
      <Box size={[69, 436, 78]} at={[x, middleY - 45, z]} color={color} />
      <Box size={[60, 410, 69]} at={[x, upperY - 205, z]} color={color} />
      {powered && <Box size={[29, 18, 6]} at={[x, 81, z - legDepth / 2]} color="#151819" />}
    </group>
  );
}

function Desk({ setup, isolate }: Pick<SceneProps, 'setup' | 'isolate'>) {
  const desk = getDesk(setup.deskId);
  const colors = finishes[setup.finish];
  const layout = deskGeometry(setup.deskId, setup.height);
  const cover = useRef<Group>(null);
  const angle = coverRotation(setup.cover);
  const reducedMotion = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)'), []);
  const focusTray = isolate || setup.cover > 0;
  const legZ = -preview.columnSetback;
  const trayColor = focusTray ? '#615549' : colors.frame;
  const tray = desk.tray;
  const thickness = preview.trayWallThickness;
  const trayMidZ = layout.trayBack + tray.depth / 2;
  const shortSideOffset = (tray.length - thickness) / 2;
  const trayLipY = layout.trayFloorY + (tray.channelHeight - thickness) / 2;

  useFrame((_, delta) => {
    if (!cover.current) return;
    const current = cover.current.rotation.x;
    cover.current.rotation.x = reducedMotion.matches || Math.abs(current - angle) < 0.0008
      ? angle
      : MathUtils.damp(current, angle, 12, delta);
  });

  return (
    <group>
      {!isolate && [-1, 1].map((side) => (
        <Foot key={side} x={side * layout.legCenterX} z={legZ}
          height={setup.height} color={colors.frame} powered={side === -1} />
      ))}
      <group position-y={mm(layout.liftY)}>
        {!isolate && <>
          <Box size={[desk.width, desk.thickness, desk.fixedDepth]}
            at={[0, -desk.thickness / 2, layout.topCenterZ]} color={colors.top} />
          <Box size={[desk.clearFootWidth + 102, 39, 94]} at={[0, -43, legZ]} color={colors.frame} />
          <Box size={[124, 5, 37]} at={[desk.width / 2 - 94, -2.8, layout.front - 22]} color="#151a1b" />
          {Array.from({ length: 5 }, (_, index) => (
            <Box key={index} size={[5, 0.6, 3]}
              at={[desk.width / 2 - 141 + index * 10, 0.1, layout.front - 22]} color="#87918d" />
          ))}
          <Box size={[20, 0.7, 3]} at={[desk.width / 2 - 68, 0.1, layout.front - 22]}
            color="#a4cfbd" emissive="#326454" />
        </>}
        {[-1, 1].map((side) => (
          <group key={side} position-x={mm(side * (tray.length / 2 - 37))}>
            <Box size={[25, 86, 17]} at={[0, -46, layout.trayBack + 2]} color={colors.frame} />
            <Box size={[28, 8, 24]} at={[0, -4, layout.back + 5]} color={colors.frame} />
          </group>
        ))}
        <group ref={cover} position={[0, 0, mm(layout.back)]}>
          <Box size={[desk.width, preview.coverThickness, desk.coverDepth - preview.seamWidth]}
            at={[0, -preview.coverThickness / 2, (desk.coverDepth - preview.seamWidth) / 2]}
            color={colors.top} />
        </group>
        <Box size={[tray.length, thickness, tray.depth]}
          at={[0, layout.trayFloorY - thickness / 2, trayMidZ]} color={trayColor} />
        {[layout.trayBack + thickness / 2, layout.trayBack + tray.depth - thickness / 2].map((z) => (
          <Box key={z} size={[tray.length, tray.channelHeight - thickness, thickness]}
            at={[0, trayLipY, z]} color={trayColor} />
        ))}
        {[-shortSideOffset, shortSideOffset].map((x) => (
          <Box key={x} size={[thickness, tray.channelHeight - thickness, tray.depth - thickness * 2]}
            at={[x, trayLipY, trayMidZ]} color={trayColor} />
        ))}
        <Box size={[53, 26, 57]} at={[-layout.legCenterX, layout.trayFloorY + 13, trayMidZ]}
          color="#252b2c" />
        {[-8, 8].map((offset) => (
          <Box key={offset} size={[4, 1, 10]}
            at={[-layout.legCenterX + offset, layout.trayFloorY + 26.1, trayMidZ]} color="#0d1212" />
        ))}
        {setup.deskId === 'magnus-pro-xxl' &&
          <Box size={[56, 16, 102]} at={[0, layout.trayFloorY + 8, trayMidZ]} color={colors.frame} />}
      </group>
    </group>
  );
}

export function cameraFor(view: View, setup: Setup, aspect: number): CameraPose {
  const desk = getDesk(setup.deskId);
  const y = mm(setup.height);
  const widthFactor = desk.width / 1500;
  const framing = Math.max(1, 1.15 / Math.max(aspect, 0.58));
  const distance = widthFactor * framing;
  switch (view) {
    case 'front': return { position: [0, y + 0.48, 2.6 * distance], target: [0, y * 0.55, 0] };
    case 'rear': return { position: [0, y + 0.53, -2.65 * distance], target: [0, y * 0.63, 0] };
    case 'top': return { position: [0, y + 2.13 * distance, 0.005], target: [0, y, 0] };
    case 'tray': {
      const trayZ = mm(-desk.depth / 2 + desk.coverDepth / 2);
      return { position: [0.25 * distance, y + 1.55 * distance, trayZ + 0.57 * distance], target: [0, y - 0.045, trayZ] };
    }
    case 'perspective': return { position: [1.48 * distance, y + 0.99 * distance, 2.05 * distance], target: [0, y * 0.52, 0] };
  }
}

function CameraRig({ setup, cameraReset, onCameraChange }: Omit<SceneProps, 'isolate'>) {
  const { camera, gl, size, invalidate } = useThree();
  const controls = useMemo(() => new OrbitControls(camera), [camera]);
  const latest = useRef(setup);
  latest.current = setup;

  useEffect(() => {
    controls.connect(gl.domElement);
    controls.enableDamping = false;
    controls.minDistance = 0.33;
    controls.maxDistance = 12;
    controls.maxPolarAngle = 1.62;
    controls.zoomSpeed = 0.85;
    const saveCamera = () => onCameraChange({
      position: camera.position.toArray(),
      target: controls.target.toArray(),
    });
    controls.addEventListener('end', saveCamera);
    return () => {
      controls.removeEventListener('end', saveCamera);
      controls.dispose();
    };
  }, [camera, controls, gl, onCameraChange]);

  // Working changes to the desk and updates from mouse movement do not reset the view.
  useLayoutEffect(() => {
    const current = latest.current;
    const pose = current.camera ?? cameraFor(current.view, current, size.width / size.height);
    camera.position.set(...pose.position);
    controls.target.set(...pose.target);
    camera.lookAt(new Vector3(...pose.target));
    controls.update();
    invalidate();
  }, [camera, cameraReset, controls, invalidate, size.width, size.height]);

  return null;
}

function Studio() {
  const [gridMajor, gridMinor] = useMemo(() => [new Color('#a1aaa8'), new Color('#bfc7c4')], []);
  return <>
    <color attach="background" args={['#cdd5d2']} />
    <fog attach="fog" args={['#cdd5d2', 3.8, 9.5]} />
    <ambientLight intensity={1.3} />
    <hemisphereLight args={['#f9fffd', '#67716c', 1.35]} />
    <directionalLight position={[-2.6, 4.7, 2.8]} intensity={3.05} castShadow
      shadow-mapSize={[1536, 1536]} shadow-camera-near={0.1} shadow-camera-far={10}
      shadow-camera-left={-2.7} shadow-camera-right={2.7} shadow-camera-top={2.3}
      shadow-camera-bottom={-2.3} shadow-normalBias={0.016} />
    <directionalLight position={[2, 2.4, -2.3]} color="#d6e6e0" intensity={1.15} />
    <mesh rotation-x={-Math.PI / 2} position-y={-0.003} receiveShadow>
      <planeGeometry args={[160, 160]} />
      <meshStandardMaterial color="#cdd5d2" roughness={1} />
    </mesh>
    <gridHelper args={[16, 64, gridMajor, gridMinor]} position-y={-0.001} />
  </>;
}

export default function DeskScene(props: SceneProps) {
  return (
    <Canvas shadows dpr={[1, 1.5]} camera={{ fov: 36, near: 0.02, far: 30 }}
      fallback={<div className="scene-message">3D preview requires WebGL 2. Dimensions remain available.</div>}>
      <Studio />
      <Desk setup={props.setup} isolate={props.isolate} />
      <CameraRig {...props} />
    </Canvas>
  );
}
