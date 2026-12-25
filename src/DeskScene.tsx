import { popupSide, type PopupSide } from './monitorPopup';
import { listenForSceneTap } from './sceneTap';
import MidTowerCase from './MidTowerCase';
import EvoCase from './EvoCase';
import PcCableScene from './PcCableScene';
import { includesPowerStrip, rgbOutlet } from './powerStrip';
import type { SnapGuide } from './monitorSnap';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Box3, Box3Helper, PCFShadowMap, Mesh, Raycaster, Vector2, MathUtils, Shape, Vector3, type Group } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { finishes, getDesk } from './catalog';
import { coverGeometry, coverRotation, deskGeometry, integratedOutletFace, legGeometry, mm, preview, sideFrameGeometry, trayGeometry } from './geometry';
import { type CameraPose, type Point, type Setup, type View } from './setup';
import TabletopScene from './TabletopScene';
import TabletopCables from './TabletopCables';
import { screenSize } from './monitors';
import MonitorScene from './MonitorScene';
import MonitorCableScene from './MonitorCableScene';
import PowerStripScene from './PowerStripScene';
import { BoomArmScene, SpeakerCableScene, SpeakerMountScene } from './AudioAccessoriesScene';
import MagrgbScene from './MagrgbScene';
import { LegSheath } from './CableKitScene';
import DesktopDevicesScene from './DesktopDevicesScene';
import HangerScene from './HangerScene';
import CasterScene from './CasterScene';
import MagpadScene from './MagpadScene';
import { magpadDesign } from './magpad';
import { casterRise, levelerPositions } from './casters';
import { useSceneDrag, type Adjustment, type MonitorDragMode } from './useSceneDrag';
import type { Contact } from './contact';
import { riserGeometry, riserSpec, type Riser } from './riser';
import { ethernetDrawing, ethernetGeometry, ethernetSpec, type EthernetExtender } from './ethernet';

import { pcMountGeometry } from './pcMount';

import { productNames, type Target } from './studio';

interface SceneProps {
  modelRef?: RefObject<Group | null>;
  readOnly?: boolean;
  onPick: (target?: Target, index?: number) => void;
  selection?: Target;
  selectedScreen: number;
  setup: Setup;
  isolate: boolean;
  hideDisplays: boolean;
  monitorDragMode: MonitorDragMode;
  showJaws: boolean;
  cameraReset: number;
  onCameraChange: (pose: CameraPose) => void;
  onAdjustment: (before: Adjustment, update: Adjustment, index: number, snap?: SnapGuide) => void;
  renderedLidAngle: RefObject<number | null>;
  setupLoad: number;
  onContact: (hit?: Contact) => void;
  onLidMoving: () => void;
}

function Box({ size, at, color, children, emissive, ghost = false }: {
  size: Point; at: Point; color: string; children?: ReactNode; emissive?: string; ghost?: boolean;
}) {
  return (
    <mesh position={at.map(mm) as Point} castShadow={!ghost} receiveShadow={!ghost}>
      <boxGeometry args={size.map(mm) as Point} />
      <meshStandardMaterial color={color} metalness={0.31} roughness={0.64}
        emissive={emissive} emissiveIntensity={emissive ? 0.75 : 0}
        wireframe={ghost} transparent={ghost} opacity={ghost ? 0.32 : 1} depthWrite={!ghost} />
      {children}
    </mesh>
  );
}

function Fastener({ at, color, horizontal = false }: { at: Point; color: string; horizontal?: boolean }) {
  return <mesh position={at.map(mm) as Point} rotation-z={horizontal ? Math.PI / 2 : 0}>
    <cylinderGeometry args={[mm(3.4), mm(3.8), mm(1.6), 12]} />
    <meshStandardMaterial color={color} roughness={0.55} metalness={0.45} />
  </mesh>;
}

function footOutline() {
  const edge = preview.footWidth / 2;
  const tip = preview.footDepth / 2;
  const cut = preview.footTipCut;
  const shape = new Shape();
  shape.moveTo(mm(-edge + cut), mm(-tip));
  shape.lineTo(mm(edge - cut), mm(-tip));
  shape.quadraticCurveTo(mm(edge), mm(-tip), mm(edge), mm(-tip + cut));
  shape.lineTo(mm(edge), mm(tip - cut));
  shape.quadraticCurveTo(mm(edge), mm(tip), mm(edge - cut), mm(tip));
  shape.lineTo(mm(-edge + cut), mm(tip));
  shape.quadraticCurveTo(mm(-edge), mm(tip), mm(-edge), mm(tip - cut));
  shape.lineTo(mm(-edge), mm(-tip + cut));
  shape.quadraticCurveTo(mm(-edge), mm(-tip), mm(-edge + cut), mm(-tip));
  return shape;
}

function Foot({ x, z, height, color, powered, hasCasters }: {
  x: number; z: number; height: number; color: string; powered: boolean; hasCasters: boolean;
}) {
  const foot = useMemo(footOutline, []);
  const { outer, middle, inner } = legGeometry(height);
  const collar = color === finishes.white.frame ? '#a7aeb6' : color;
  const stages = [
    { span: outer, width: 76, depth: preview.legStageDepths[0] },
    { span: middle, width: 68, depth: preview.legStageDepths[1] },
    { span: inner, width: 60, depth: preview.legStageDepths[2] },
  ];
  return (
    <group position-x={mm(x)}>
      <mesh position={[0, mm(preview.footShellBottom), mm(preview.footCenterZ)]} rotation-x={-Math.PI / 2} castShadow receiveShadow>
        <extrudeGeometry args={[foot, { depth: mm(preview.footHeight - preview.footShellBottom), bevelEnabled: false }]} />
        <meshStandardMaterial color={color} metalness={0.29} roughness={0.65} />
      </mesh>
      {!hasCasters && levelerPositions.map(({ end, z }) => (
        <mesh key={end} position={[0, mm(3), mm(z)]}
          castShadow receiveShadow>
          <cylinderGeometry args={[mm(20), mm(20), mm(6), 24]} />
          <meshStandardMaterial color="#292c2c" roughness={0.9} />
        </mesh>
      ))}
      {stages.map(({ span: [bottom, top], width, depth }) => (
        <Box key={width} size={[width, top - bottom, depth]} at={[0, (bottom + top) / 2, z]} color={color} />
      ))}
      <Box size={[79, 7, 90]} at={[0, outer[1] - 3.5, z]} color={collar} />
      <Box size={[71, 6, 82]} at={[0, middle[1] - 3, z]} color={collar} />
      <Box size={[81, 17, 92]} at={[0, preview.footHeight + 8.5, z]} color={color} />
      {powered && <>
        <Box size={[preview.powerInlet.width, preview.powerInlet.height, 2.5]} at={[0, preview.powerInlet.y, z - 44]} color="#303638" />
        <Box size={[21, 15, 1.5]} at={[0, 59, z - 45.5]} color="#14191a" />
        {[-6, 0, 6].map((pin) => <Box key={pin} size={[2, 4, 1]} at={[pin, pin === 0 ? 62 : 58, z - 46.5]}
          color="#848d8b" />)}
      </>}
    </group>
  );
}

function ExtrudedProfile({ section, start, length, color }: {
  section: Readonly<ReturnType<typeof trayGeometry>['profile']>; start: number; length: number; color: string;
}) {
  const shape = useMemo(() => {
    const contour = new Shape();
    const [[depth, height], ...rest] = section;
    contour.moveTo(-mm(depth), mm(height));
    for (const [z, y] of rest) contour.lineTo(-mm(z), mm(y));
    contour.closePath();
    return contour;
  }, [section]);
  return (
    <mesh position-x={mm(start)} rotation-y={Math.PI / 2} castShadow receiveShadow>
      <extrudeGeometry args={[shape, { depth: mm(length), bevelEnabled: false }]} />
      <meshStandardMaterial color={color} metalness={0.25} roughness={0.72} />
    </mesh>
  );
}

function EthernetScene({ deskId, height, extender }: {
  deskId: Setup['deskId']; height: number; extender: EthernetExtender;
}) {
  const part = ethernetGeometry(deskId, height, extender.leg);
  const baseShape = useMemo(() => {
    const { baseLength, plugBayWidth, plugBayHeight, plugNeckWidth, plugNeckHeight } = ethernetDrawing;
    const edge = ethernetSpec.width / 2;
    const bay = plugBayWidth / 2;
    const neck = plugNeckWidth / 2;
    const outline = new Shape();
    const points = [[-edge, 0], [-neck, 0], [-neck, plugNeckHeight], [-bay, 17], [-bay, plugBayHeight],
      [bay, plugBayHeight], [bay, 17], [neck, plugNeckHeight], [neck, 0], [edge, 0],
      [edge, baseLength - 3], [edge - 3, baseLength], [-edge + 3, baseLength], [-edge, baseLength - 3]];
    outline.moveTo(mm(points[0][0]), mm(points[0][1]));
    for (const [x, y] of points.slice(1)) outline.lineTo(mm(x), mm(y));
    outline.closePath();
    return outline;
  }, []);

  return <group name="magnetic-ethernet-cable-extender">
    <mesh position={[mm(part.x), mm(part.bottom), mm(part.back)]} castShadow receiveShadow>
      <extrudeGeometry args={[baseShape, { depth: mm(ethernetSpec.depth), bevelEnabled: false }]} />
      <meshStandardMaterial color="#303536" metalness={0.25} roughness={0.68} />
    </mesh>
    <Box {...part.upper} color="#3b4142" />
    <Box {...part.outerRail} color="#2d3334" />
    <Box {...part.innerRail} color="#3c4344" />
    <Box size={[33, 22, 3]} at={[part.x, part.bottom + 77, part.front + 1.5]} color="#242929" />
    <Box size={[31, 28, 11]} at={[part.x, part.top - 29, part.front + 5.5]} color="#242929" />
    {[part.upperJack, part.lowerJack].map(({ y, z }, index) => <group key={index} position={[mm(part.x), mm(y), mm(z - 0.06)]}>
      <mesh rotation-y={Math.PI}>
        <planeGeometry args={[mm(22), mm(22)]} />
        <meshStandardMaterial color="#555d5f" roughness={0.8} />
      </mesh>
      <mesh position-z={mm(-0.08)} rotation-y={Math.PI}>
        <planeGeometry args={[mm(13), mm(13)]} />
        <meshStandardMaterial color="#121617" roughness={1} />
      </mesh>
    </group>)}
  </group>;
}

function Desk({ modelRef, readOnly, setup: committed, isolate, hideDisplays, monitorDragMode, showJaws, onAdjustment, onContact, onLidMoving,
  renderedLidAngle, setupLoad, cameraReset }: Omit<SceneProps, 'onCameraChange'>) {
  const { hover, preview: motion, guide } = useSceneDrag(committed, renderedLidAngle, onAdjustment, onContact, onLidMoving,
    cameraReset, monitorDragMode, readOnly);
  const setup = motion ? { ...committed, ...motion } : committed;
  const desk = getDesk(setup.deskId);
  const colors = finishes[setup.finish];
  const layout = deskGeometry(setup.deskId, setup.height);
  const cover = useRef<Group>(null);
  const angle = coverRotation(setup.cover);
  const reducedMotion = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)'), []);
  const legZ = -preview.columnSetback;
  const tray = useMemo(() => trayGeometry(setup.deskId), [setup.deskId]);
  const sideFrame = useMemo(() => sideFrameGeometry(setup.deskId, tray), [setup.deskId, tray]);
  const coverPanel = coverGeometry(setup.deskId);
  const hingeZ = layout.back + preview.coverPivotInset;
  const frameZ = layout.split + 150;
  const casters = setup.casters;
  const targetAngle = useRef(angle);
  targetAngle.current = angle;

  useLayoutEffect(() => {
    if (cover.current) cover.current.rotation.x = targetAngle.current;
    renderedLidAngle.current = targetAngle.current;
    return () => { renderedLidAngle.current = null; };
  }, [renderedLidAngle, setupLoad]);
  useFrame((_, delta) => {
    if (!cover.current) return;
    const current = cover.current.rotation.x;
    cover.current.rotation.x = motion || reducedMotion.matches || Math.abs(current - angle) < 0.0008
      ? angle
      : MathUtils.damp(current, angle, 12, delta);
    renderedLidAngle.current = cover.current.rotation.x;
  });

  return (
    <group ref={modelRef} name="desk">
      {!isolate && casters && [-1, 1].flatMap((side) => levelerPositions.map(({ end, z }) =>
        <CasterScene key={side + '/' + end} x={side * layout.legCenterX} z={z} end={end}
          locked={casters.locked} />))}
      <group position-y={mm(casterRise(casters))}>
        {!isolate && [-1, 1].map((side) => (
          <Foot key={side} x={side * layout.legCenterX} z={legZ}
            height={setup.height} color={colors.frame} powered={side === -1} hasCasters={!!setup.casters} />
        ))}
        {!isolate && setup.ethernet && <EthernetScene deskId={setup.deskId} height={setup.height} extender={setup.ethernet} />}
        {!isolate && setup.cableKit && setup.monitors.screens.some(screen => !screen.laptop) &&
          (['left','right'] as const).map(side => setup.ethernet?.leg !== side &&
            <LegSheath key={side} deskId={setup.deskId} height={setup.height} side={side}
              wired={side === (setup.ethernet?.leg === 'right' ? 'left' : 'right')} design={setup.cableTheme}
              finish={setup.cableKit === 'auto' ? setup.finish : setup.cableKit!} />)}
        <group position-y={mm(layout.liftY)}>
          {!isolate && <>
            <group userData={{ dragSection: 'height' }}>
              <Box size={[desk.width, desk.thickness, desk.fixedDepth]}
                at={[0, -desk.thickness / 2, layout.topCenterZ]} color={colors.top} ghost={showJaws} />
            </group>
            {setup.magpad && !showJaws && <MagpadScene deskId={setup.deskId}
              design={magpadDesign(setup.deskId, setup.finish, setup.magpad)} />}
            {!showJaws && (setup.hub || setup.audioInterface || setup.laptop || setup.charger || setup.pc || setup.mac || setup.spaces) && <TabletopScene setup={setup}/>}
            {!showJaws && setup.keyboard && <DesktopDevicesScene deskId={setup.deskId}
              keyboard={setup.keyboard} mouse={setup.mouse} hasMat={!!setup.magpad} offset={setup.deviceOffset} surface={setup} />}
            <Box size={[desk.width - 82, 25, 145]} at={[0, -32.5, frameZ]} color={colors.frame} />
            <Box size={[244, 2, 111]} at={[0, -45.8, frameZ]} color={colors.frame} />
            <Box size={[158, 21, 73]} at={[0, -57, frameZ]} color="#2c3132" />
            {[-1, 1].map((end) => <Fastener key={end} at={[end * 111, -47, frameZ]} color="#575d5d" />)}
            <ControlPanel x={desk.width / 2 - preview.controlPanel.centerInset} z={layout.front} light={setup.finish === 'white'} />
          </>}
          <SideFrames frame={sideFrame} trayRim={tray.rim} thickness={desk.thickness}
            color={colors.frame} isolate={isolate} />
          {[-1, 1].map((side) => (
            <group key={side} position-x={mm(side * (tray.length / 2 - 37))}>
              <Box size={[41, 4, 31]} at={[0, -desk.thickness - 11, layout.split - 11]} color={colors.frame} />
              <Box size={[25, 15, 22]} at={[0, -17, hingeZ + 8]} color={colors.frame} />
              <mesh position={[0, mm(-preview.coverPivotDrop), mm(hingeZ)]} rotation-z={Math.PI / 2}>
                <cylinderGeometry args={[mm(5), mm(5), mm(30), 16]} />
                <meshStandardMaterial color={colors.frame} roughness={0.57} metalness={0.4} />
              </mesh>
              <Box size={[25, 5, layout.split - hingeZ - 12]}
                at={[0, -29, (layout.split + hingeZ - 12) / 2]} color={colors.frame} />
              {[-12, 12].map((x) => <Fastener key={x} at={[x, -28, layout.split - 8]} color="#686c6d" />)}
            </group>
          ))}
          <group ref={cover} position={[0, mm(-preview.coverPivotDrop), mm(hingeZ)]} userData={{ dragSection: 'lid' }}>
            <FoldedCover {...coverPanel} color={hover?.section === 'lid' ? '#657f77' : colors.cover} ghost={showJaws} />
            {showJaws && <Box size={[78, 3, 17]}
              at={[0, preview.coverPivotDrop - 1.5, coverPanel.panelDepth - preview.coverPivotInset - 10]} color="#83ad9e" />}
          </group>
          <ExtrudedProfile section={tray.profile} start={-tray.length / 2} length={tray.length} color={colors.frame} />
          {tray.flangeSpans.map(([start, end]) => (
            <ExtrudedProfile key={start} section={tray.flange} start={start} length={end - start} color={colors.frame} />
          ))}
          <LegHead x={-layout.legCenterX} z={legZ} color={colors.frame} powered />
          <LegHead x={layout.legCenterX} z={legZ} color={colors.frame} />
          {setup.deskId === 'magnus-pro-xxl' &&
            <Box size={[56, 16, 102]} at={[0, tray.floor + 8, tray.back + desk.tray.depth / 2]} color={colors.frame} />}
          {!isolate && setup.hanger && <HangerScene deskId={setup.deskId} hanger={setup.hanger} finish={setup.finish}
            highlighted={hover?.section === 'hanger'} />}
          {!isolate && setup.pcMount && <PcMountScene deskId={setup.deskId} mount={setup.pcMount} finish={setup.pcMount.caseFinish ?? setup.finish} />}
          {!isolate && setup.riser && <DeskRiser deskId={setup.deskId} riser={setup.riser} deskFinish={setup.finish}
            cutaway={showJaws} highlighted={hover?.section === 'riser'} />}
          {includesPowerStrip(setup) && <PowerStripScene deskId={setup.deskId} />}
          {!isolate && setup.boomArm && <BoomArmScene setup={setup} />}
          {(setup.hub || setup.audioInterface) && <TabletopCables setup={setup} trayOnly={isolate || showJaws} />}
          {setup.speakerStands && <SpeakerCableScene setup={setup} trayOnly={isolate} />}
          {!isolate && setup.speakerStands && <SpeakerMountScene setup={setup} />}
          {setup.magrgb && <MagrgbScene lid={renderedLidAngle} deskId={setup.deskId} mode={setup.magrgb} outlet={rgbOutlet(setup)} />}
          {setup.pcMount && <PcCableScene setup={setup} isolate={isolate} hideDisplays={hideDisplays} />}
          {setup.monitors.screens.some(screen => !screen.laptop) &&
            <MonitorCableScene setup={setup} trayOnly={isolate} hideDisplays={hideDisplays} />}
          {!isolate && <MonitorScene setup={setup} hideDisplays={hideDisplays} monitorDragMode={monitorDragMode} hover={hover} />}
          {!isolate && guide && [8, 4].map((width, index) => <mesh key={width}
            position={guide.start.map((value, axis) => mm((value + guide.end[axis]) / 2)) as Point}
            renderOrder={10 + index} raycast={() => null}>
            <boxGeometry args={guide.start.map((value, axis) => mm(Math.max(width, guide.end[axis] - value))) as Point} />
            <meshBasicMaterial color={index ? '#81ffda' : '#173a34'} depthTest={false} depthWrite={false} toneMapped={false} />
          </mesh>)}
        </group>
      </group>
    </group>
  );
}

const caseColors = {
  black: { grille: '#161819', vent: '#505557' },
  white: { grille: '#595d5e', vent: finishes.white.cover },
};

function PcMountScene({ deskId, mount, finish }: {
  deskId: Setup['deskId']; mount: NonNullable<Setup['pcMount']>; finish: Setup['finish'];
}) {
  const { parts, tower, fasteners, marks } = useMemo(() => pcMountGeometry(deskId, mount), [deskId, mount]);
  const [x, y, z] = tower.at;
  const { width, height, depth } = mount;
  const front = z + depth / 2;
  const paint = { ...caseColors[finish], shell: finishes[finish].top, panel: finishes[finish].top, rim: finishes[finish].frame };
  // Reserve the last 5 mm for the fascia and grille inside the collision envelope.
  return <group name="premium-pc-mount">
    {mount.model === 'o11d-evo' ? <EvoCase at={tower.at} finish={finish} /> :
      mount.model ? <MidTowerCase model={mount.model} at={tower.at} finish={finish} /> : <>
    <Box size={[width - 4, height, depth - 5]} at={[x, y, z - 2.5]} color={paint.shell} />
    {[-1, 1].map(side =>
      <Box key={side} size={[2, height - 12, depth - 17]} at={[x + side * (width / 2 - 1), y, z - 2.5]} color={paint.panel} />)}
    <Box size={[width, height, 2]} at={[x, y, front - 4]} color={paint.rim} />
    <Box size={[width - 5, height - 5, 1]} at={[x, y, front - 2.5]} color={paint.shell} />
    <Box size={[width - 28, height - 72, 1]} at={[x, y - 12, front - 1.5]} color={paint.grille} />
    {Array.from({ length: 24 }, (_, i) =>
      <Box key={i} size={[width - 32, 3, 1]} at={[x, y - 12 + (i - 11.5) * (height - 72) / 24, front - 0.5]}
        color={paint.vent} />)}
    <Box size={[20, 5, 2]} at={[x, y + height / 2 - 24, front - 1]} color="#888888" emissive="#eeeeee" />
    </>}
    {parts.map(({ name, size, at, color }, i) => <Box key={name + i} size={size} at={at} color={color} />)}
    {marks.map((mark, i) => <Box key={i} {...mark} />)}
    {fasteners.map((at, i) => <Fastener key={i} at={at} color="#64676b" />)}
  </group>;
}

function DeskRiser({ deskId, riser, deskFinish, cutaway, highlighted }: {
  deskId: Setup['deskId']; riser: Riser; deskFinish: Setup['finish']; cutaway: boolean; highlighted: boolean;
}) {
  const shape = riserGeometry(deskId, riser.x);
  const finish = finishes[riser.finish ?? deskFinish];
  const surface = highlighted ? '#657f77' : finish.top;
  const edge = shape.x - riserSpec.width / 2;
  const inner = riserSpec.width - shape.sideCoverWidth * 2;

  return <group name="magnus-desk-riser" userData={{ dragSection: 'riser' }}>
    <ExtrudedProfile section={shape.core} start={edge + shape.sideCoverWidth} length={inner} color={finish.frame} />
    <ExtrudedProfile section={shape.cover} start={edge + shape.sideCoverWidth} length={inner} color={surface} />
    {[edge, edge + riserSpec.width - shape.sideCoverWidth].map((start) =>
      <ExtrudedProfile key={start} section={shape.platform} start={start} length={shape.sideCoverWidth} color={surface} />)}
    {shape.clamps.map(({ center, column, jaw, pad, start, width }) => (
      <group key={center < shape.x ? 'left' : 'right'}>
        <Box {...column} color={finish.frame} />
        <ExtrudedProfile section={jaw} start={start} length={width} color={cutaway ? '#61736b' : finish.frame} />
        <Box {...pad} color={cutaway ? '#52655f' : '#242929'} />
      </group>
    ))}
  </group>;
}

function FoldedCover({ panelWidth, panelDepth, color, ghost }: {
  panelWidth: number; panelDepth: number; color: string; ghost: boolean;
}) {
  const centerZ = panelDepth / 2 - preview.coverPivotInset;
  const surface = preview.coverPivotDrop;
  const foldHeight = preview.coverThickness - 3;
  return <>
    <Box size={[panelWidth, 3, panelDepth]} at={[0, surface - 1.5, centerZ]} color={color} ghost={ghost} />
    {[-1, 1].map((side) => (
      <group key={side}>
        <Box size={[panelWidth, foldHeight, 2.5]}
          at={[0, surface - 3 - foldHeight / 2, centerZ + side * (panelDepth / 2 - 1.25)]} color={color} ghost={ghost} />
        <Box size={[2.5, foldHeight, panelDepth - 5]}
          at={[side * (panelWidth / 2 - 1.25), surface - 3 - foldHeight / 2, centerZ]} color={color} ghost={ghost} />
      </group>
    ))}
  </>;
}

function LegHead({ x, z, color, powered = false }: { x: number; z: number; color: string; powered?: boolean }) {
  const rear = z - preview.legHeadRearOffset;
  const front = z + 46;
  const outletY = preview.integratedOutlet.y;
  const face = integratedOutletFace(z);
  const section = useMemo(() => [
    [rear, -28], [front, -28], [front, -60], [z - 39, -75], [rear, -56],
  ] as const, [rear, front, z]);
  return <>
    <Box size={[115, 5, 138]} at={[x, -22.5, z - 9]} color={color} />
    <ExtrudedProfile section={section} start={x - 42} length={84} color={color} />
    {[-49, 49].map((offset) => <Fastener key={offset} at={[x + offset, -25.5, z + 32]} color="#53585a" />)}
    {powered && <>
      <Box size={[33, 24, 2]} at={[x, outletY, face + 2]} color="#373e40" />
      <Box size={[27, 20, 1]} at={[x, outletY, face + 0.8]} color="#23292a" />
      {[-7, 7].map((offset) => <Box key={offset} size={[3, 8, 1]} at={[x + offset, outletY + 2, face]}
        color="#111516" />)}
      <Box size={[4, 5, 1]} at={[x, outletY - 5.5, face]} color="#111516" />
    </>}
  </>;
}

function ControlPanel({ x, z, light }: { x: number; z: number; light: boolean }) {
  const face = light ? '#dddeda' : '#1d2122';
  const marking = light ? '#606663' : '#a0a8a7';
  return <group position={[mm(x), mm(-10), mm(z)]} userData={{ dragSection: 'height' }}>
    <Box size={[preview.controlPanel.width, 15, 1.2]} at={[0, 0, 0]} color={face} />
    <Box size={[28, 8, 0.8]} at={[-54, 0, 0.8]} color="#172321" />
    {[-61, -54, -47].map((digit) => <Box key={digit} size={[3.2, 3, 0.5]} at={[digit, 0, 1.45]}
      color="#b9d6cd" emissive="#426a5b" />)}
    {[-25, -9, 8, 24, 40].map((button) => <Box key={button} size={[5, 2, 0.7]}
      at={[button, 0, 1]} color={marking} />)}
    <Box size={[11, 5, 1]} at={[66, 0, 1]} color={marking} />
    <Box size={[3.5, 4, 0.7]} at={[67, 0, 1.7]} color={face} />
  </group>;
}

function SideFrames({ frame, trayRim, thickness, color, isolate }: {
  frame: ReturnType<typeof sideFrameGeometry>; trayRim: number; thickness: number; color: string; isolate: boolean;
}) {
  const railWidth = preview.sideRailWidth;
  const railHeight = preview.sideRailHeight;
  const railDepth = frame.railFront - frame.railRear;
  const railMidZ = (frame.railRear + frame.railFront) / 2;
  const mountWidth = frame.outerX - frame.mountInnerX;
  const mountMidX = (frame.outerX + frame.mountInnerX) / 2;
  const mountMidZ = (frame.mountRear + frame.mountFront) / 2;

  return <>{[-1, 1].map((side) => (
    <group key={side}>
      {!isolate && <>
        <Box size={[3, railHeight, railDepth]}
          at={[side * (frame.outerX - 1.5), -thickness - railHeight / 2, railMidZ]} color={color} />
        <Box size={[railWidth, 3, railDepth]}
          at={[side * (frame.outerX - railWidth / 2), -thickness - railHeight + 1.5, railMidZ]} color={color} />
        <Box size={[3, 13, railDepth]}
          at={[side * (frame.outerX - railWidth + 1.5), -thickness - railHeight + 6.5, railMidZ]} color={color} />
        <Box size={[railWidth, railHeight - 3, 9]}
          at={[side * (frame.outerX - railWidth / 2), -thickness - railHeight / 2 + 1.5, frame.railFront + 2]}
          color={color} />
      </>}
      <ExtrudedProfile section={frame.mountSide} start={side > 0 ? frame.outerX - 6 : -frame.outerX}
        length={6} color={color} />
      <Box size={[mountWidth, 5, 53]} at={[side * mountMidX, trayRim - 8, mountMidZ]} color={color} />
      {[31, 54].map((offset) => <Fastener key={offset}
        at={[side * (frame.outerX + 0.5), trayRim - 17, frame.mountRear + offset]}
        color="#727776" horizontal />)}
    </group>
  ))}</>;
}

export function cameraFor(view: View, setup: Setup, aspect: number): CameraPose {
  const desk = getDesk(setup.deskId);
  const y = mm(setup.height + casterRise(setup.casters));
  const widthFactor = desk.width / 1500;
  const framing = Math.max(1, 1.33 / aspect);
  const distance = widthFactor * framing;
  const screens = setup.monitors.screens.length > 0;
  const tall = setup.monitors.preset === 'quad' || setup.monitors.preset === 'stacked';
  const focus = screens ? (tall ? 0.77 : 0.58) : 0.52;
  const viewDistance = screens ? distance * (tall ? 1.42 : 1.26) : distance * 1.04;
  switch (view) {
    case 'front': return { position: [0, y + 0.48, 2.6 * viewDistance], target: [0, screens ? y + 0.05 : y * 0.55, 0] };
    case 'rear': return { position: [0, y + 0.53, -2.65 * viewDistance], target: [0, screens ? y + 0.05 : y * 0.63, 0] };
    case 'top': return { position: [0, y + 2.13 * distance, 0.005], target: [0, y, 0] };
    case 'tray': {
      const trayZ = mm(-desk.depth / 2 + desk.coverDepth / 2);
      return { position: [0.25 * distance, y + 1.55 * distance, trayZ + 0.57 * distance], target: [0, y - 0.045, trayZ] };
    }
    case 'mount': {
      const edge = mm(desk.coverDepth - desk.depth / 2);
      return { position: [0.43 * distance, y + 0.87 * distance, edge - 0.65 * distance], target: [0, y + 0.035, edge + 0.04] };
    }
    case 'perspective': return {
      position: [-1.15 * viewDistance, y + 0.75 * viewDistance, 2.06 * viewDistance],
      target: [0, screens ? y + (focus - 0.70) : y * focus, 0],
    };
  }
}

function CameraRig({ setup, cameraReset, onCameraChange, frame }: Pick<SceneProps, 'setup' | 'cameraReset' | 'onCameraChange'> & { frame: RefObject<HTMLDivElement | null> }) {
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
    const popup = gl.domElement.closest<HTMLElement>('.popup-mode');
    let settle: number | undefined;
    const moving = () => {
      if (!popup) return;
      popup.dataset.moving = 'true';
      clearTimeout(settle);
      settle = window.setTimeout(() => { delete popup.dataset.moving; }, 150);
    };
    controls.addEventListener('change', moving);
    controls.addEventListener('end', saveCamera);
    return () => {
      controls.removeEventListener('change', moving);
      clearTimeout(settle);
      if (popup) delete popup.dataset.moving;
      controls.removeEventListener('end', saveCamera);
      controls.dispose();
    };
  }, [camera, controls, gl, onCameraChange]);

  // Measure the available area only on mount, viewport resize or an explicit
  // camera change. Menus overlay the scene without moving the projection.
  const framedAspect = useRef(0);
  useLayoutEffect(() => {
    const area = frame.current;
    if (!area || !('isPerspectiveCamera' in camera)) return;
    const { width, height } = size;
    const w = Math.max(1, area.clientWidth);
    const h = Math.max(1, area.clientHeight);
    const aspect = w / h;
    if (framedAspect.current === 0) framedAspect.current = Math.min(aspect, 1.33);
    camera.zoom = (h / height) * Math.min(1, aspect / framedAspect.current);
    camera.setViewOffset(width, height, (width - w) / 2 - area.offsetLeft,
      (height - h) / 2 - area.offsetTop, width, height);
    invalidate();
  }, [camera, frame, size.width, size.height, cameraReset, invalidate]);

  // Only an explicit reset or view change reapplies the preset to the live camera.
  useLayoutEffect(() => {
    const current = latest.current;
    const area = frame.current;
    const aspect = area ? area.clientWidth / Math.max(1, area.clientHeight) : 1;
    const pose = current.camera ?? cameraFor(current.view, current, aspect);
    camera.position.set(...pose.position);
    controls.target.set(...pose.target);
    camera.lookAt(new Vector3(...pose.target));
    controls.update();
    invalidate();
  }, [camera, cameraReset, controls, frame, invalidate]);

  return null;
}

// Keep the cue outside the exported desk and follow the live, uncommitted drag.
function ScreenCue({ index, screen, swivel }: {
  index: number; screen: Setup['monitors']['screens'][number]; swivel: boolean;
}) {
  const ref = useRef<Group>(null);
  const { scene, gl } = useThree();
  const side = useRef<PopupSide | undefined>(undefined);
  const lastAnchor = useRef<string>('');
  const popup = useMemo(() => gl.domElement.closest<HTMLElement>('.popup-mode'), [gl]);
  const center = useMemo(() => new Vector3(), []);
  const { height } = screenSize(screen);
  const { depth } = screen;
  const [housing, setHousing] = useState<Mesh>();
  useLayoutEffect(() => {
    const part = scene.getObjectByName('screen-arm-' + (index + 1))?.getObjectByName('generic-monitor-housing');
    const mesh = part?.children[0];
    setHousing(mesh instanceof Mesh ? mesh : undefined);
  }, [scene, index, screen]);
  const arrow = useMemo(() => {
    const path = new Shape();
    path.moveTo(-100, 0);
    path.lineTo(-76, 6);
    path.lineTo(-81, -5);
    path.quadraticCurveTo(0, -37, 81, -5);
    path.lineTo(76, 6);
    path.lineTo(100, 0);
    path.lineTo(86, -21);
    path.lineTo(84, -11);
    path.quadraticCurveTo(0, -44, -84, -11);
    path.lineTo(-86, -21);
    path.closePath();
    return path;
  }, []);
  useFrame(({ camera, size }) => {
    if (!housing) return;
    housing.getWorldPosition(center);
    if (ref.current) {
      ref.current.position.copy(center);
      housing.getWorldQuaternion(ref.current.quaternion);
    }
    // ScreenCue is keyed by screen. Only a settled pose can change its side.
    if (!popup || popup.dataset.moving || popup.dataset.screenDrag) return;
    if (!housing.geometry.boundingBox) housing.geometry.computeBoundingBox();
    const bounds = housing.geometry.boundingBox;
    if (!bounds) return;
    camera.updateMatrixWorld();
    let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
    for (const x of [bounds.min.x, bounds.max.x]) {
      for (const y of [bounds.min.y, bounds.max.y]) {
        for (const z of [bounds.min.z, bounds.max.z]) {
          center.set(x, y, z).applyMatrix4(housing.matrixWorld).project(camera);
          if (Math.abs(center.z) > 1) continue;
          const px = (1 + center.x) * size.width / 2;
          const py = (1 - center.y) * size.height / 2;
          left = Math.min(left, px);
          right = Math.max(right, px);
          top = Math.min(top, py);
          bottom = Math.max(bottom, py);
        }
      }
    }
    if (!Number.isFinite(top)) return;
    const x = Math.round((left + right) / 2);
    top = Math.floor(top);
    bottom = Math.ceil(bottom);
    const anchor = [x, top, bottom, size.width, size.height].join(',');
    if (lastAnchor.current === anchor) return;
    lastAnchor.current = anchor;
    popup.style.setProperty('--screen-x', x + 'px');
    popup.style.setProperty('--screen-top', top + 'px');
    popup.style.setProperty('--screen-bottom', bottom + 'px');
    // Slide beside View before flipping below the screen on narrow canvases.
    const clearance = size.width < 920 ? 70 : 10;
    side.current = popupSide(top - clearance, size.height - bottom - 10, side.current);
    popup.toggleAttribute('data-below', side.current === 'below');
    popup.toggleAttribute('data-near-view', side.current === 'above' && top < 148 && size.width >= 920);
    popup.style.setProperty('--popup-clearance', clearance + 'px');
  });
  if (!housing) return null;
  return <group ref={ref}>
    <lineSegments raycast={() => {}}>
      <edgesGeometry args={[housing.geometry, 30]} />
      <lineBasicMaterial color="#439bff" toneMapped={false} />
    </lineSegments>
    {swivel && <mesh position={[0, mm(-height / 2 - 20), mm(depth + 15)]} scale={mm(1)} raycast={() => {}}>
      <shapeGeometry args={[arrow]} />
      <meshBasicMaterial color="#439bff" toneMapped={false} />
    </mesh>}
  </group>;
}

function Selection({ monitorDragMode, onPick, selection, selectedScreen, setup, isolate, hideDisplays }: SceneProps) {
  const { gl, scene, camera } = useThree();
  const callback = useRef(onPick);
  callback.current = onPick;
  useEffect(() => {
    const canvas = gl.domElement;
    return listenForSceneTap(canvas, e => {
      const rect = canvas.getBoundingClientRect();
      const ray = new Raycaster();
      ray.setFromCamera(new Vector2(2*(e.clientX-rect.left)/rect.width-1,1-2*(e.clientY-rect.top)/rect.height),camera);
      const hit = ray.intersectObject(scene.getObjectByName('desk')!).find(({object})=>object instanceof Mesh && object.visible);
      let index: number | undefined;
      for (let node = hit?.object; node; node = node.parent ?? undefined) {
        if (node.name.startsWith('screen-arm-')) index = Number(node.name.slice(11))-1;
        if (node.userData.dragSection === 'lid') return callback.current('cables');
        if (productNames[node.name]) return callback.current(productNames[node.name],index);
      }
      callback.current(hit ? 'desk' : undefined);
    });
  },[gl,scene,camera]);
  useEffect(()=>{
    if (!selection || selection==='desk' || selection==='monitors' || isolate) return;
    const names = Object.keys(productNames).filter(name=>productNames[name]===selection);
    const helpers = names.flatMap(name => scene.getObjectsByProperty('name', name)).map(part => {
      const helper = new Box3Helper(new Box3(),0x378aff);
      helper.onBeforeRender = () => { helper.box.setFromObject(part); };
      helper.box.setFromObject(part);
      scene.add(helper);
      return helper;
    });
    return ()=>helpers.forEach(helper=>{scene.remove(helper);helper.dispose()});
  },[selection,selectedScreen,scene,setup,hideDisplays,isolate]);
  const screen = setup.monitors.screens[selectedScreen];
  if (selection !== 'monitors' || !screen || screen.laptop || hideDisplays || isolate) return null;
  return <ScreenCue key={selectedScreen} index={selectedScreen} screen={screen} swivel={monitorDragMode === 'aim'} />;
}

// White paint needs less fill to preserve shadow detail under the riser
// and separate vertical faces from the desktop.
const lighting = {
  black: {
    ambient: 1.14, hemisphere: 1.55, key: 2.35, position: [-2.6, 4.7, 2.8] as Point,
    rim: 1.65, front: 0.85, bounce: 0.55, radius: 6, bias: 0.016,
  },
  white: {
    ambient: 0.28, hemisphere: 0.78, key: 2.6, position: [-3, 5, 1.2] as Point,
    rim: 0.85, front: 0.38, bounce: 0.18, radius: 3, bias: 0.003,
  },
};

function Studio({ finish }: { finish: Setup['finish'] }) {
  const light = lighting[finish];
  return <>
    <ambientLight intensity={light.ambient} />
    <hemisphereLight args={['#ffffff', '#b1bec7', light.hemisphere]} />
    <directionalLight position={light.position} intensity={light.key} castShadow
      shadow-mapSize={[1024, 1024]} shadow-radius={light.radius} shadow-camera-near={0.1} shadow-camera-far={10}
      shadow-camera-left={-2.7} shadow-camera-right={2.7} shadow-camera-top={2.3}
      shadow-camera-bottom={-2.3} shadow-normalBias={light.bias} />
    <directionalLight position={[2, 2.4, -2.3]} color="#edf4ff" intensity={light.rim} />
    <directionalLight position={[3.4, 1.5, 3.4]} color="#fff6ec" intensity={light.front} />
    <directionalLight position={[-1.4, -1.8, 1.9]} color="#e9f2ff" intensity={light.bounce} />
    <mesh rotation-x={-Math.PI / 2} position-y={-0.003} receiveShadow>
      <planeGeometry args={[160, 160]} />
      <shadowMaterial transparent opacity={0.22} />
    </mesh>

  </>;
}

export default function DeskScene(props: SceneProps) {
  const frame = useRef<HTMLDivElement>(null);
  return <>
    <div className="camera-frame" ref={frame} aria-hidden />
    <Canvas shadows={{type:PCFShadowMap}} dpr={[1, 1.5]} camera={{ fov: 36, near: 0.02, far: 30 }}
      fallback={<div className="scene-message">3D preview requires WebGL 2. Dimensions remain available.</div>}>
      <Studio finish={props.setup.finish} />
      {!props.readOnly && <Selection {...props} />}
      <Desk {...props} />
      <CameraRig {...props} frame={frame} />
    </Canvas>
  </>;
}
