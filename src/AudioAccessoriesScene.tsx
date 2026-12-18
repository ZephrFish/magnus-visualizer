import { micGeometry } from './microphones';
import { MicrophoneScene } from './MicrophoneScene';
import { CompactSpeaker } from './CompactSpeaker';
import { CableTube, CablePlug } from './CableTube';
import { speakerCableRoutes, speakerStrap, trayStart } from './speakerCables';
import { EdifierMr3Scene } from './EdifierMr3Scene';
import { Vector3 } from 'three';
import { boomMount, boomPoints, boomRearSlots, boomSpec, defaultBoomPose, defaultSpeakerAim, desktopSpeakerSpec, speakers, nearestRearSlot, speakerMounts, speakerSpec } from './audioAccessories';
import { getDesk } from './catalog';
import { deskGeometry, mm, preview, sideFrameGeometry, trayGeometry } from './geometry';
import type { Point, Setup } from './setup';

const dark = '#24272a';
const edge = '#383b3e';
const metal = '#474a4c';
const rubber = '#151719';
const metres = (point: Point) => point.map(mm) as Point;

function Part({ size, at, color = dark }: { size: Point; at: Point; color?: string }) {
  return <mesh position={metres(at)} castShadow receiveShadow>
    <boxGeometry args={metres(size)} />
    <meshStandardMaterial color={color} metalness={0.28} roughness={0.68} />
  </mesh>;
}

function Pin({ at, diameter, length, side = false, color = edge }: {
  at: Point; diameter: number; length: number; side?: boolean; color?: string;
}) {
  return <mesh position={metres(at)} rotation-z={side ? Math.PI / 2 : 0} castShadow>
    <cylinderGeometry args={[mm(diameter / 2), mm(diameter / 2), mm(length), 24]} />
    <meshStandardMaterial color={color} metalness={0.4} roughness={0.62} />
  </mesh>;
}

function Clamp({ width, thickness, depth }: { width: number; thickness: number; depth: number }) {
  return <>
    <Part size={[width, 6, depth]} at={[0, 3, depth / 2 - 4]} />
    <Part size={[width - 8, thickness + 9, 6]} at={[0, -thickness / 2 - 2.5, -5]} />
    <Part size={[width - 5, 4, 28]} at={[0, -thickness - 7, 7]} />
    <Part size={[width - 14, 4, 22]} at={[0, -thickness - 2, 10]} color={rubber} />
    <Pin at={[0, 6.6, depth - 16]} diameter={8} length={1.3} color={metal} />
  </>;
}

function BoomLink({ from, to, width, yaw }: { from: Point; to: Point; width: number; yaw: number }) {
  const start = new Vector3(...metres(from));
  const end = new Vector3(...metres(to));
  const axis = end.clone().sub(start);
  const span = axis.length() / mm(1);
  const pitch = Math.atan2(axis.z * Math.cos(yaw * Math.PI/180) + axis.x * Math.sin(yaw * Math.PI/180), axis.y);
  // Estimated 8 mm side recess with a flush magnetic cover.
  return <group position={start.lerp(end, 0.5).toArray()} rotation={[pitch, yaw * Math.PI / 180, 0, 'YXZ']}>
    <Part size={[width - 8, span - 22, 27]} at={[-4, 0, 0]} />
    {[-1, 1].map(side => <Part key={side} size={[8, span - 22, 7]} at={[width/2 - 4, 0, side * 10]} />)}
    <Part size={[2, span - 74, 12]} at={[width/2 - 1, 0, 0]} color={edge} />
    {[-1, 1].map((side) =>
      <Part key={side} size={[2, span - 26, 5]} at={[side * (width / 2 - 2), 0, -12]} color={rubber} />)}
  </group>;
}

export function BoomArmScene({ setup }: { setup: Setup }) {
  const { deskId, boomArm, boomPose = defaultBoomPose } = setup;
  if (!boomArm) return null;
  const rearX = boomArm === 'rear' ? nearestRearSlot(boomRearSlots(setup), setup.boomX ?? 0) : undefined;
  if (boomArm === 'rear' && rearX === undefined) return null;
  const { x, z, yaw } = boomMount(deskId, boomArm, rearX);
  const thickness = getDesk(deskId).thickness;
  const points = boomPoints(boomPose, setup.micModel === 'podmic');
  const { base, elbow, hinge, tip, wrist, roll, pitch } = points;
  return <group name="magnus-boom-arm" position={[mm(x), 0, mm(z)]} rotation-y={yaw}>
    <group userData={boomArm === 'rear' ? { dragSection: 'boom-clamp' } : undefined}>
      <Clamp width={boomSpec.clampWidth} thickness={thickness} depth={boomSpec.clampDepth} />
    </group>
    <Part size={[41, 11, 45]} at={[0, 10, 20]} />
    <Pin at={[0, 24, 21]} diameter={26} length={31} />
    <Pin at={[17, 21, 21]} diameter={12} length={11} side color={rubber} />
    <group rotation-y={boomPose.yaw * Math.PI / 180}>
      <Pin at={base} diameter={32} length={44} side />
    </group>
    <BoomLink yaw={boomPose.yaw} from={base} to={elbow} width={43} />
    <BoomLink yaw={boomPose.yaw} from={hinge} to={tip} width={36} />
    <group position={metres(elbow)} rotation-y={boomPose.yaw * Math.PI / 180}>
      {!!wrist && <group rotation-x={-14*Math.PI/180}>
        <Part at={[0,0,18]} size={[38,30,36]} />
        <Pin at={[0,0,36]} diameter={32} length={44} side />
      </group>}
      <Pin at={[0, 0, 0]} diameter={32} length={44} side />
    </group>
    <group position={metres(tip)} rotation-y={boomPose.yaw * Math.PI / 180} userData={{ dragSection: 'boom-mic' }}>
      <Pin at={[0, 0, 0]} diameter={22} length={37} side />
      {!!wrist && <Part at={[0,0,wrist/2]} size={[17,16,wrist]} />}
      <group position-z={mm(wrist)} rotation={[pitch,0,roll,'YXZ']}>
      <Pin at={[20, -10, 5]} diameter={16} length={8} side color={rubber} />
      <Pin at={[0, -17, 2]} diameter={12} length={19} color={metal} />
      <MicrophoneScene model={setup.micModel} />
      </group>
    </group>
    <BoomWire setup={setup} mount={{ x, z, yaw }} points={points} swivel={boomPose.yaw} />
  </group>;
}

function BoomWire({ setup, mount, points, swivel }: {
  setup: Setup; mount: ReturnType<typeof boomMount>; points: ReturnType<typeof boomPoints>; swivel: number;
}) {
  const axis = new Vector3(0, 1, 0);
  const base = new Vector3(...points.base);
  const elbow = new Vector3(...points.elbow);
  const tip = new Vector3(...points.tip);
  const side = new Vector3(1, 0, 0).applyAxisAngle(axis, swivel * Math.PI / 180);
  const offset = (point: Vector3, distance: number) => point.clone().addScaledVector(side, distance);
  const { exit, spec } = micGeometry(setup.micModel);
  const headPoint = (x: number, y: number, z: number) =>
    new Vector3(x,y,z).applyAxisAngle(new Vector3(0,0,1), points.roll)
      .applyAxisAngle(new Vector3(1,0,0), points.pitch)
      .applyAxisAngle(axis, swivel * Math.PI / 180).add(new Vector3(...points.head));
  const loopX = (spec.width / 2 + 16) * (points.wrist ? -1 : 1);
  // Enter each channel before its cover and loop outside the pivot caps.
  const channel = (from: Vector3, to: Vector3, width: number) => {
    const along = to.clone().sub(from).normalize();
    return [offset(from, 30).addScaledVector(along, 18),
      offset(from, width / 2 - 5).addScaledVector(along, 33),
      offset(to, width / 2 - 5).addScaledVector(along, -33),
      offset(to, 30).addScaledVector(along, -18)];
  };
  const { split } = deskGeometry(setup.deskId, 0);
  const tray = trayGeometry(setup.deskId);
  const slotZ = split - preview.coverCableGap / 2;
  const lane = mount.x < 0 ? 1 : -1;
  const entry = Math.max(-tray.length / 2 + 35, Math.min(tray.length / 2 - 35, mount.x + lane * 40));
  const deskTop = (x: number, y: number, z: number) => new Vector3(x - mount.x, y, z - mount.z).applyAxisAngle(axis, -mount.yaw);
  const rear = setup.boomArm === 'rear';
  // Side-mounted photos show the drop at the clamp. The concealed run is
  // estimated: wrap under the rail, enter its open lip and follow it rearward.
  const frame = sideFrameGeometry(setup.deskId, tray);
  const underside = -getDesk(setup.deskId).thickness;
  const below = underside - preview.sideRailHeight - 8;
  const inner = frame.outerX - preview.sideRailWidth;
  const rail = frame.outerX - 18;
  const drop = mount.z - 43;
  const atSide = (distance: number, y: number, z: number) => deskTop(-lane * distance, y, z);
  const lead = rear ? [
    deskTop(entry, 14, split + 20), deskTop(entry, 12, slotZ), deskTop(entry, -43, slotZ),
  ] : [
    atSide(Math.abs(mount.x) - 12, 12, drop),
    atSide(Math.abs(mount.x) + 9, 8, drop),
    atSide(Math.abs(mount.x) + 9, below, drop),
    atSide(inner - 12, below, drop - 6),
    atSide(inner - 12, underside - 8, drop - 14),
    atSide(inner + 14, underside - 8, drop - 25),
    atSide(rail, underside - 18, drop - 55),
    atSide(rail, underside - 18, frame.railRear + 18),
    atSide(rail, underside - 14, split - 30),
    deskTop(entry, underside - 14, split - 43),
    deskTop(entry, tray.floor + 23, tray.back + 58),
  ];
  return <CableTube radius={2.1} color="#25272a" path={[
    headPoint(...exit), headPoint(exit[0], exit[1], exit[2] - 22),
    headPoint(loopX, exit[1] + 4, exit[2] - 27),
    headPoint(loopX, -43, -40), headPoint(Math.sign(loopX)*36, -24, -8), offset(tip, 32),
    ...channel(tip, new Vector3(...points.hinge), 36), offset(elbow, 34),
    ...channel(elbow, base, 43), offset(base, 31),
    offset(base, 34).add(new Vector3(0, -22, 0)),
    ...lead,
    deskTop(entry, tray.floor + 8, tray.back + 31),
  ]} />;
}

export function SpeakerCableScene({ setup, trayOnly }: { setup: Setup; trayOnly: boolean }) {
  const routes = speakerCableRoutes(setup);
  if (!routes) return null;
  const { left, right, power, socket } = routes;
  const trayPoints = (path: Vector3[]) => trayOnly ? path.slice(trayStart) : path;
  return <group name="speaker-wiring">
    <CableTube path={[...trayPoints(left), ...[...trayPoints(right)].reverse()]} radius={1.8} color="#252525" />
    <CableTube path={trayPoints(power)} radius={2.3} color="#242426" />
    <CablePlug socket={socket} />
  </group>;
}

export function SpeakerMountScene({ setup }: { setup: Setup }) {
  const thickness = getDesk(setup.deskId).thickness;
  const platformY = speakerSpec.height - thickness - 9;
  const model = setup.speakerModel ?? 'mr3';
  const powered = speakers[model].poweredSide;
  const platformZ = speakerSpec.pivotZ;
  return <group name="magnus-speaker-stand-pair">
    {speakerMounts(setup).map(({ x, z }, index) => {
      const aim = setup.speakerAim?.[index] ?? defaultSpeakerAim;
      return <group key={index} name="magnus-speaker-stand" position={[mm(x), 0, mm(z)]}>
        <group userData={{ dragSection: 'speaker-slide', dragIndex: index }}>
          {[44, platformY - 34].map(y => <group key={y} position={metres([index ? -26 : 26,y,12])}>
            <Part at={[index ? -10 : 10,0,0]} size={[2,10,22]} color={rubber}/>
            {[-10,10].map(z => <Part key={z} at={[index ? -5 : 5,0,z]} size={[10,10,2]} color={rubber}/>)}
          </group>)}
          <Clamp width={speakerSpec.clampWidth} thickness={thickness} depth={46} />
          <Part size={[52, platformY - 12, 36]} at={[0, (platformY - 12) / 2 + 3, 14]} />
          <Part size={[38, platformY - 25, 1.5]} at={[0, (platformY - 12) / 2 + 3, -4.7]} color={edge} />
        </group>
        <Pin at={[0, platformY - 10, platformZ]} diameter={34} length={15} />
        <group position={metres([0, platformY - 3, platformZ])} rotation-y={aim.yaw * Math.PI / 180}
          userData={{ dragSection: 'speaker-aim', dragIndex: index }}>
          <group rotation-x={aim.tilt * Math.PI / 180}>
            <Part size={[speakerSpec.width, 6, speakerSpec.platformDepth]} at={[0, 0, 0]} />
            {[-speakerSpec.platformDepth / 2, speakerSpec.platformDepth / 2].map((lip) =>
              <Part key={lip} size={[speakerSpec.width - 16, 9, speakerSpec.depth - speakerSpec.platformDepth]}
                at={[0, -1.5, lip]} color={edge} />)}
            {[-42, 42].map((side) => <Part key={side} size={[29, 1.3, 167]} at={[side, 3.55, 0]} color={rubber} />)}
            <Pin at={[0, 3.55, 0]} diameter={26} length={1.3} />
            <Part at={[0, -4, speakerStrap[2]]} size={[22, 2, 6]} color={edge} />
            <Part at={speakerStrap} size={[index === powered ? 18 : 12, 6, 7]} color={rubber} />
            <group position-y={mm(desktopSpeakerSpec.platformOffset)}>
              {model === 'mr3' ? <EdifierMr3Scene active={index === powered} />
                : <CompactSpeaker model={model} active={index === powered} />}
            </group>
          </group>
        </group>
      </group>;
    })}
  </group>;
}
