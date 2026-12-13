import { CableTube } from './CableTube';
import { speakerCableRoutes, speakerStrap } from './speakerCables';
import { EdifierMr3Scene } from './EdifierMr3Scene';
import { Quaternion, Vector3 } from 'three';
import { boomMount, boomPoints, boomRearSlots, boomSpec, defaultBoomPose, defaultSpeakerAim, desktopSpeakerSpec, nearestRearSlot, speakerMounts, speakerSpec } from './audioAccessories';
import { getDesk } from './catalog';
import { deskGeometry, mm, preview, trayGeometry } from './geometry';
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

function BoomLink({ from, to, width }: { from: Point; to: Point; width: number }) {
  const start = new Vector3(...metres(from));
  const end = new Vector3(...metres(to));
  const axis = end.clone().sub(start);
  const rotation = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), axis.clone().normalize());
  const span = axis.length() / mm(1);
  return <group position={start.lerp(end, 0.5).toArray()} quaternion={rotation.toArray()}>
    <Part size={[width, span - 22, 27]} at={[0, 0, 0]} />
    <Part size={[width - 5, span - 38, 3]} at={[0, 0, 14]} color={edge} />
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
  const { base, elbow, tip } = boomPoints(boomPose);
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
    <BoomLink from={base} to={elbow} width={43} />
    <BoomLink from={elbow} to={tip} width={36} />
    <group position={metres(elbow)} rotation-y={boomPose.yaw * Math.PI / 180}>
      <Pin at={[0, 0, 0]} diameter={32} length={44} side />
    </group>
    <group position={metres(tip)} rotation-y={boomPose.yaw * Math.PI / 180} userData={{ dragSection: 'boom-mic' }}>
      <Pin at={[0, 0, 0]} diameter={22} length={37} side />
      <Pin at={[20, -10, 5]} diameter={16} length={8} side color={rubber} />
      <Pin at={[0, -17, 2]} diameter={12} length={19} color={metal} />
      <group name="example-microphone" position={metres([0, -70, 5])}>
        <Pin at={[0, -6, 0]} diameter={42} length={96} color={dark} />
        <Pin at={[0, 52, 0]} diameter={44} length={24} color={rubber} />
        {[44, 49, 54, 59].map((y) => <Pin key={y} at={[0, y, 0]} diameter={44.6} length={0.8} color={metal} />)}
        <Part size={[9, 76, 15]} at={[-25, 2, 0]} color={edge} />
      </group>
    </group>
    <BoomWire setup={setup} mount={{ x, z, yaw }} points={{ base, elbow, tip }} swivel={boomPose.yaw} />
  </group>;
}

function BoomWire({ setup, mount, points, swivel }: {
  setup: Setup; mount: ReturnType<typeof boomMount>; points: ReturnType<typeof boomPoints>; swivel: number;
}) {
  const axis = new Vector3(0, 1, 0);
  const base = new Vector3(...points.base);
  const elbow = new Vector3(...points.elbow);
  const tip = new Vector3(...points.tip);
  const mic = new Vector3(0, -123, 5).applyAxisAngle(axis, swivel * Math.PI / 180).add(tip);
  const { split } = deskGeometry(setup.deskId, 0);
  const tray = trayGeometry(setup.deskId);
  const slotZ = split - preview.coverCableGap / 2;
  const lane = mount.x < 0 ? 1 : -1;
  const entry = Math.max(-tray.length / 2 + 35, Math.min(tray.length / 2 - 35, mount.x + lane * 40));
  const deskTop = (x: number, y: number, z: number) => new Vector3(x - mount.x, y, z - mount.z).applyAxisAngle(axis, -mount.yaw);
  const rear = setup.boomArm === 'rear';
  const lead = rear ? [deskTop(entry, 14, split + 20)] : [
    deskTop(mount.x + lane * 15, 8, mount.z - 31),
    deskTop(mount.x + lane * 16, 6, split + 92),
    deskTop(entry, 9, split + 47),
  ];
  return <CableTube radius={2.1} color="#25272a" path={[
    mic, mic.clone().add(new Vector3(0, -13, 0)),
    tip.clone().add(new Vector3(0, -17, -22)),
    tip.clone().lerp(elbow, 0.18), elbow.clone().lerp(tip, 0.12),
    elbow.clone().add(new Vector3(0, -8, -13)), elbow.clone().lerp(base, 0.12),
    base.clone().lerp(elbow, 0.12), base.clone().add(new Vector3(0, -9, -5)),
    ...lead, deskTop(entry, 12, slotZ), deskTop(entry, -43, slotZ),
    deskTop(entry, tray.floor + 8, tray.back + 31),
  ]} />;
}

export function SpeakerCableScene({ setup, trayOnly }: { setup: Setup; trayOnly: boolean }) {
  const routes = speakerCableRoutes(setup);
  if (!routes) return null;
  const { left, right, power, socket } = routes;
  const trayPoints = (path: Vector3[]) => trayOnly ? path.slice(8) : path;
  const end = power[power.length - 1].toArray();
  return <group name="edifier-mr3-wiring">
    <CableTube path={[...trayPoints(left), ...[...trayPoints(right)].reverse()]} radius={1.8} color="#252525" />
    <CableTube path={trayPoints(power)} radius={2.3} color="#242426" />
    {socket ? <Part at={[socket[0], socket[1] + 5.5, socket[2]]} size={[20, 11, 23]} color={dark} /> :
      <Part at={end} size={[15, 8, 12]} color={dark} />}
  </group>;
}

export function SpeakerMountScene({ setup }: { setup: Setup }) {
  const thickness = getDesk(setup.deskId).thickness;
  const platformY = speakerSpec.height - thickness - 9;
  const platformZ = speakerSpec.pivotZ;
  return <group name="magnus-speaker-stand-pair">
    {speakerMounts(setup).map(({ x, z }, index) => {
      const aim = setup.speakerAim?.[index] ?? defaultSpeakerAim;
      return <group key={index} position={[mm(x), 0, mm(z)]}>
        <group userData={{ dragSection: 'speaker-slide', dragIndex: index }}>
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
            <Part at={speakerStrap} size={[index === 1 ? 18 : 12, 6, 7]} color={rubber} />
            <group position-y={mm(desktopSpeakerSpec.platformOffset)}>
              <EdifierMr3Scene active={index === 1} />
            </group>
          </group>
        </group>
      </group>;
    })}
  </group>;
}
