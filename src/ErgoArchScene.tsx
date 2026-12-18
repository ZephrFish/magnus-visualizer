import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { useEffect, useMemo } from 'react';
import { Euler, Object3D, Quaternion, Vector3 } from 'three';
import { headRotation } from './contact';
import { mm } from './geometry';
import { ergoArchGeometry, ergoArchSpec, ergoMount } from './ergoArch';
import type { Monitor } from './monitors';
import type { Point } from './setup';

const position = (point: Point) => point.map(mm) as Point;
const shell = '#2c2f33';
const joint = '#191b1e';

function Part({ at, size, color = shell, radius = 2 }: { at: Point; size: Point; color?: string; radius?: number }) {
  const [w, h, d] = size;
  const geometry = useMemo(() => new RoundedBoxGeometry(mm(w), mm(h), mm(d), 3, mm(radius)), [w, h, d, radius]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry} position={position(at)} castShadow receiveShadow>
    <meshStandardMaterial color={color} roughness={0.53} metalness={0.23} />
  </mesh>;
}

function MagneticConnector() {
  const { padWidth, padHeight, padDepth, padX, contactZ, bridgeY, usb } = ergoMount;
  return <group name="ergoarch-magnetic-yoke">
    {[-1, 1].map(side => <group key={side} position-x={mm(side * padX)}>
      <Part at={[0, 0, contactZ - 1]} size={[padWidth - 2, padHeight - 2, 2]} color={joint} radius={0.7} />
      <Part at={[0, 0, contactZ - 1 - padDepth / 2]} size={[padWidth, padHeight, padDepth - 2]} radius={3} />
      <Part at={[0, 0, 3]} size={[padWidth - 5, padHeight - 6, 4]} color="#43474b" />
      <Part at={[-side * 4, 29, 4]} size={[20, 18, 20]} radius={4} />
    </group>)}
    <Part at={[0, bridgeY, 3]} size={[72, 19, 18]} radius={4} />
    <Part at={[0, 39, -4]} size={[42, 28, 22]} radius={5} />
    <Part at={usb} size={[14, 7, 2]} color={joint} radius={1} />
    <Part at={[0, usb[1], -22]} size={[11, 5.5, 14]} color="#414448" />
    <Part at={[0, usb[1], -30]} size={[5, 4, 6]} color={joint} radius={1} />
  </group>;
}

function Link({ from, to, width, index, highlighted }: { from: Point; to: Point; width: number; index?: number; highlighted?: boolean }) {
  const start = new Vector3(...position(from));
  const end = new Vector3(...position(to));
  const direction = end.clone().sub(start);
  const rotation = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), direction.clone().normalize());
  return <mesh position={start.lerp(end, 0.5).toArray()} quaternion={rotation.toArray()} castShadow
    userData={index === undefined ? undefined : { dragSection: 'light-height', dragIndex: index }}>
    <boxGeometry args={[mm(width), direction.length(), mm(15)]} />
    <meshStandardMaterial color={highlighted ? '#50766d' : shell} roughness={0.67} metalness={0.28} />
  </mesh>;
}

export default function ErgoArchScene({ screen, on, heightOffset, index, highlighted }: {
  screen: Monitor; on: boolean; heightOffset: number; index: number; highlighted: boolean;
}) {
  const { lower, knee, light } = ergoArchGeometry(screen, heightOffset);
  const { length, diameter } = ergoArchSpec;
  const target = useMemo(() => new Object3D(), []);
  const inverse = new Quaternion().setFromEuler(new Euler(...headRotation(screen.pose))).invert();
  const aim = new Vector3(0, -0.65, 0.34).applyQuaternion(inverse).toArray();
  return <group name="ergoarch-monitor-light-bar">
    <MagneticConnector />
    <Link from={lower} to={knee} width={36} index={index} highlighted={highlighted} />
    <Link from={knee} to={light} width={32} index={index} highlighted={highlighted} />
    {[lower, knee].map((pivot, index) => <mesh key={index} position={position(pivot)}
      rotation-z={Math.PI / 2} raycast={() => null}>
      <cylinderGeometry args={[mm(10), mm(10), mm(42), 40]} />
      <meshStandardMaterial color={joint} roughness={0.63} />
    </mesh>)}
    <group position={position(light)} userData={{ dragSection: 'light-height', dragIndex: index }}>
      <mesh userData={{ dragHandle: true }}>
        <boxGeometry args={position([length + 12, diameter + 30, diameter + 24])} />
        <meshBasicMaterial visible={false} />
      </mesh>
      <mesh rotation-z={Math.PI / 2} castShadow>
        <capsuleGeometry args={[mm(diameter / 2), mm(length - diameter), 4, 18]} />
        <meshStandardMaterial color={highlighted ? '#50766d' : shell} roughness={0.54} metalness={0.29} />
      </mesh>
      <mesh position={[0, mm(-10), 0]} raycast={() => null}>
        <boxGeometry args={position([length - 20, 2, 9])} />
        <meshStandardMaterial color={on ? '#f0dfbf' : '#77736b'} emissive="#ffe0af" emissiveIntensity={on ? 0.65 : 0} />
      </mesh>
      {on && <>
        <primitive object={target} position={aim} />
        <spotLight position={[0, mm(-16), 0]} target={target} color="#ffe3bc"
          intensity={17} angle={0.54} penumbra={0.83} distance={1.55} decay={2}
          castShadow shadow-mapSize={[768, 768]} shadow-camera-near={0.025} shadow-normalBias={0.004} />
      </>}
    </group>
  </group>;
}
