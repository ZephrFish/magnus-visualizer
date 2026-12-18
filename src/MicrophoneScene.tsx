import { Vector3 } from 'three';
import { CableTube } from './CableTube';
import { useEffect, useMemo } from 'react';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { micGeometry, type MicModel } from './microphones';
import { mm } from './geometry';

const black = '#17181a';
const steel = '#45474b';
function Barrel({ radius, length, z, color = black, metal = 0.35 }: {
  radius: number; length: number; z: number; color?: string; metal?: number;
}) {
  return <mesh position-z={z} rotation-x={Math.PI/2} castShadow>
    <cylinderGeometry args={[radius,radius,length,48]} />
    <meshStandardMaterial color={color} metalness={metal} roughness={metal ? 0.47 : 1}/>
  </mesh>;
}

export function MicrophoneScene({model = 'mv7'}: {model?: MicModel}) {
  const {spec, y, z, top, socket} = micGeometry(model);
  const {length, width, diameter, rear, plug} = spec;
  const sm7b = model === 'sm7b';
  const usb = model === 'mv7';
  const radius = diameter/2;
  const fork = radius+4;
  const front = length-rear;
  const grille = sm7b ? 94.7 : usb ? 84 : 81;
  const shell = length-grille;
  const cap = useMemo(() => new RoundedBoxGeometry(12,7,plug,2,2), [plug]);
  useEffect(() => () => cap.dispose(), [cap]);
  return <group name={spec.name}>
    {sm7b && <CableTube radius={1.7} color="#121315" path={[
      new Vector3(-22,y+12,z-48), new Vector3(-34,y+17,z-51),
      new Vector3(-44,y+35,z-39), new Vector3(-34,top-19,z-17), new Vector3(-10,top-19,z-7),
    ]}/>}
    <group scale={mm(1)}>
    <group position={[0,top-9,z]} rotation-x={Math.PI/2}>
      <Barrel radius={12.7} length={20} z={0} color={steel}/>
      <Barrel radius={13} length={2} z={6}/>
    </group>
    <mesh position={[0,top-19,z]}><boxGeometry args={[fork*2+4,5,21]}/><meshStandardMaterial color={black}/></mesh>
    {[-1,1].map(side => <group key={side}>
      <mesh position={[side*fork,(top-19+y)/2,z]} castShadow>
        <boxGeometry args={[4,top-19-y,21]}/><meshStandardMaterial color="#303134"/>
      </mesh>
      <group position={[0,y,z]} rotation-y={side*Math.PI/2}>
        <Barrel radius={12} length={width/2-radius+1} z={(width/2+radius-1)/2} color={steel}/>
        <Barrel radius={10} length={3} z={width/2-1.5}/>
        <Barrel radius={4} length={1} z={width/2} color={usb ? steel : '#b18b49'}/>
      </group>
    </group>)}
    <group position={[0,y,z]}>
      <Barrel radius={radius-2} length={shell} z={shell/2-rear} color="#292a2d"/>
      <Barrel radius={radius-4} length={2} z={-rear+1}/>
      <Barrel radius={radius-1} length={3} z={front-grille} color={steel}/>
      {usb || sm7b ? <>
        <Barrel radius={radius} length={grille-12} z={front-grille/2-6} color="#202023" metal={0}/>
        <mesh position-z={front-12} scale-z={12/radius}><sphereGeometry args={[radius,48,24]}/>
          <meshStandardMaterial color="#202023" roughness={1}/></mesh>
        {sm7b ? <>
          {[-10,10].map(x => <group key={x} position={[x,0,-rear]}>
            <mesh><boxGeometry args={[5,16,2]}/><meshStandardMaterial color="#08090a"/></mesh>
            <mesh position={[0,-4,-1]}><boxGeometry args={[3,5,2]}/><meshStandardMaterial color={steel}/></mesh>
          </group>)}
          <Barrel radius={radius} length={5} z={front-grille+3} color="#131416"/>
        </> : <>
        {Array.from({length:22},(_,i) => <group key={i} rotation-z={(i-10.5)*0.088}>
          <mesh position={[0,radius-2,16]}><boxGeometry args={[2,1,4]}/>
            <meshBasicMaterial color={i<16?'#54e1bc':'#3976ad'}/></mesh>
        </group>)}
        <group position-x={-5}><Barrel radius={12} length={2} z={-rear} color={steel}/>
          <Barrel radius={10} length={1} z={-rear-1}/></group>
        <group position={[12,-13,0]}><Barrel radius={3} length={1} z={-rear}/></group>
        </>}
      </> : <>
        <Barrel radius={radius-2} length={grille} z={front-grille/2} />
        <mesh rotation-x={Math.PI/2} position-z={front-grille/2}>
          <cylinderGeometry args={[radius-1,radius-1,grille,64,42]}/>
          <meshStandardMaterial wireframe color="#606164" metalness={0.6}/>
        </mesh>
        {[2,27,54,79].map(d => <Barrel key={d} radius={radius} length={4} z={front-d} color="#28292a"/>)}
      </>}
    </group>
    {sm7b && <group position={socket}>
      <Barrel radius={12} length={40} z={20} color="#28292b"/>
      <Barrel radius={12.5} length={3} z={1} color={steel}/>
    </group>}
    <group position={socket}>
      {usb ? <mesh geometry={cap} position-z={-plug/2}><meshStandardMaterial color={black}/></mesh> : <>
        <Barrel radius={10} length={30} z={-15} color="#7d8084"/>
        <Barrel radius={9} length={14} z={-37}/>
        <Barrel radius={5} length={9} z={-48.5} color={steel}/>
      </>}
    </group>
    </group>
  </group>;
}
