import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { useEffect, useMemo } from 'react';
import { speakers, type SpeakerModel } from './audioAccessories';
import { portsFor } from './speakerCables';
import { mm } from './geometry';

function Disc({ x = 0, y, z, r, depth = 1, color = '#17181a' }: {
  x?: number; y: number; z: number; r: number; depth?: number; color?: string;
}) {
  return <mesh position={[x,y,z]} rotation-x={Math.PI/2}>
    <cylinderGeometry args={[r,r,depth,48]} /><meshStandardMaterial color={color} />
  </mesh>;
}

// Local millimeters. Driver positions, roundovers and rear-panel details are visual estimates.
export function CompactSpeaker({ model, active }: { model: Exclude<SpeakerModel, 'mr3'>; active: boolean }) {
  const { width, height, cabinetDepth } = speakers[model];
  const ora = model === 'ora';
  const front = cabinetDepth / 2;
  const body = useMemo(() => new RoundedBoxGeometry(width, height, cabinetDepth - 4, 4, ora ? 7 : 3),
    [width, height, cabinetDepth, ora]);
  useEffect(() => () => body.dispose(), [body]);
  const ports = portsFor(model);
  const woofer = ora ? 71 : 61;
  const tweeter = ora ? 139 : 119;
  const radius = ora ? 38 : 35;
  return <group scale={mm(1)} name={speakers[model].name}>
    <mesh geometry={body} position={[0,height/2,-2]} castShadow receiveShadow>
      <meshStandardMaterial color={ora ? '#292a2c' : '#202123'} roughness={0.52}/>
    </mesh>
    <group position-z={front-4}>
      <Disc y={tweeter} z={0.5} r={ora ? 26 : 20} color="#121315"/>
      <Disc y={tweeter} z={1} r={15} color="#363839"/>
      <mesh position={[0,tweeter,1]} scale-z={0.31}>
        <sphereGeometry args={[9.5,32,18]}/><meshStandardMaterial color="#191a1c"/>
      </mesh>
      <Disc y={woofer} z={0.5} r={radius+4} color="#111214"/>
      <Disc y={woofer} z={1.1} r={radius-2} color={ora ? '#39393a' : '#353638'}/>
      <mesh position={[0,woofer,1.2]}>
        <torusGeometry args={[radius-4,3.6,12,48]}/><meshStandardMaterial color="#202022"/>
      </mesh>
      <mesh position={[0,woofer,1.6]} scale-z={0.21}>
        <sphereGeometry args={[11,32,16]}/><meshStandardMaterial color="#1a1b1d"/>
      </mesh>
      {!ora && <mesh position={[0,10,0.5]}><boxGeometry args={[83,7,1]}/><meshStandardMaterial color="#080809"/></mesh>}
      {ora && active && <>
        <Disc x={29} y={18} z={2} depth={4} r={11} color="#101113"/>
        <Disc x={29} y={18} z={3.8} r={9.7} color="#38393b"/>
        <Disc x={10} y={18} z={1} r={1.2} color="#87ccff"/>
      </>}
    </group>
    <group rotation-y={Math.PI} position-z={-front}>
      {ora && <Disc y={137} z={0} r={17} color="#08090a"/>}
      <mesh position={[0,active ? 52 : 32,0]}><boxGeometry args={[active ? 76 : 42,active ? 87 : 28,1]}/>
        <meshStandardMaterial color="#111214"/></mesh>
      {active && <>
        {!ora && <Disc y={82} z={2} depth={4} r={9} color="#454647"/>}
        {[-12,12].map(x => <Disc key={x} x={x} y={57} z={1} r={4} color={x>0?'#b33431':'#dbdada'}/>)}
      </>}
      {(active ? [ports.active,ports.power] : [ports.passive]).map(([x,y]) =>
        <Disc key={x} x={-x} y={y} z={1} depth={2} r={5} color="#48484a"/>)}
    </group>
  </group>;
}
