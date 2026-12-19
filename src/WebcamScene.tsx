import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Shape } from 'three';
import { ergoArchSpec } from './ergoArch';
import { useEffect, useMemo } from 'react';
import { mm } from './geometry';
import type { Monitor } from './monitors';
import type { Point } from './setup';
import { adapter, webcamFit, webcams, type WebcamId } from './webcams';

const ink = '#16171b', graphite = '#414347', rubber = '#222327';
const position = (v: Point) => v.map(mm) as Point;
function Block({ at, size, color = rubber, radius = 1, tilt = 0 }: {
  at: Point; size: Point; color?: string; radius?: number; tilt?: number;
}) {
  const [w,h,d] = size;
  const geometry = useMemo(() => new RoundedBoxGeometry(mm(w),mm(h),mm(d),3,mm(radius)), [w,h,d,radius]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry} position={position(at)} rotation-x={tilt} castShadow receiveShadow>
    <meshStandardMaterial color={color} roughness={0.58}/>
  </mesh>;
}

function Drum({ at, r, length, axis = 'z', color = ink, gloss = false }: {
  at: Point; r: number; length: number; axis?: 'x'|'y'|'z'; color?: string; gloss?: boolean;
}) {
  return <mesh position={position(at)} rotation={[axis === 'z' ? Math.PI/2 : 0, 0, axis === 'x' ? Math.PI/2 : 0]} castShadow>
    <cylinderGeometry args={[mm(r), mm(r), mm(length), 48]}/>
    <meshStandardMaterial color={color} roughness={gloss ? 0.12 : 0.5} metalness={gloss ? 0.42 : 0.16}/>
  </mesh>;
}

function Lens({ z }: { z: number }) {
  return <group position-z={mm(z)}>
    <Drum at={[0,0,0]} r={7.4} length={1} color="#42444b"/>
    <Drum at={[0,0,0.55]} r={6.8} length={0.25} color="#09090c"/>
    <Drum at={[0,0,0.75]} r={4.8} length={0.25} color="#28384b" gloss/>
    <Drum at={[0,0,0.92]} r={3.4} length={0.2} color="#080916" gloss/>
    <Drum at={[-1.6,1.8,1.05]} r={0.72} length={0.1} color="#8098b0"/>
  </group>;
}

// Cross-section follows the light tube. The outer profile and angle
// are estimates from the side view in Secretlab's assembly guide.
function Saddle() {
  const section = useMemo(() => {
    const r = mm(ergoArchSpec.diameter/2);
    const shape = new Shape();
    shape.absarc(0,0,r,Math.PI/6,5*Math.PI/6,false);
    shape.absarc(0,0,r+mm(3),5*Math.PI/6,Math.PI/6,true);
    shape.closePath();
    return shape;
  },[]);
  return <group name="ergoarch-magnetic-webcam-saddle">
    <Block at={[0,-adapter.rise/2,-adapter.depth/2]} size={[adapter.width,adapter.rise,adapter.depth]} radius={2.5} color={graphite}/>
    <mesh position={position([-adapter.width/2,-adapter.rise-ergoArchSpec.diameter/2,-adapter.depth/2])}
      rotation-y={Math.PI/2} castShadow>
      <extrudeGeometry args={[section,{depth:mm(adapter.width),bevelEnabled:false,curveSegments:24}]}/>
      <meshStandardMaterial color={rubber}/>
    </mesh>
  </group>;
}

function Brio() {
  const {width,bodyHeight} = webcams.brio500;
  return <>
    <Drum axis="x" at={[-2,0,0]} r={bodyHeight/2} length={width-4} color="#505154"/>
    <Drum axis="x" at={[52,0,0]} r={15.4} length={4} color={rubber}/>
    <Drum axis="x" at={[54.5,0,0]} r={14.8} length={1} color="#484a4d"/>
    <Block at={[0,0,14]} size={[18,17,4]} color="#101116" radius={0.1}/>
    {[-1,1].map(s => <Drum key={s} at={[s*9,0,14]} r={8.5} length={4} color="#101116"/>)}
    <Lens z={16}/>
    <Drum at={[-12,0,16.1]} r={0.85} length={0.3} color="#858888"/>
    {[-1,1].map(s => <Block key={s} at={[s*40,0,15.65]} size={[6,1.4,0.6]} color={ink}/>)}
  </>;
}

// Both microphone grilles share one geometry and draw call.
function Grilles() {
  const points = useMemo(() => {
    const values: number[] = [];
    for (const side of [-1,1]) for (let row=-4; row<=4; row++) for (let col=0; col<6; col++) {
      const x = side*(29+col*2.1+Math.abs(row%2)*1.05), y = row*2.05;
      for (let i=0; i<8; i++) {
        values.push(mm(x), mm(y), mm(13.1));
        for (const j of [i,i+1]) values.push(mm(x+0.64*Math.cos(j*Math.PI/4)),mm(y+0.64*Math.sin(j*Math.PI/4)),mm(13.1));
      }
    }
    return new Float32Array(values);
  },[]);
  return <mesh>
    <bufferGeometry><bufferAttribute attach="attributes-position" args={[points,3]}/></bufferGeometry>
    <meshStandardMaterial color="#090a0b"/>
  </mesh>;
}

function C920s() {
  const spec = webcams.c920s;
  return <>
    <Block at={[0,0,-0.5]} size={[spec.width,spec.bodyHeight,27]} radius={6} color="#303237"/>
    <Grilles/>
    <Block at={[0,0,12]} size={[55,27,4]} radius={2} color="#090a0f"/>
    {[-1,1].map(s => <Block key={s} at={[s*25,0,14]} size={[1.1,19,0.5]} color="#344c69"/>)}
    <Drum at={[0,0,14]} r={12.5} length={0.6} color="#37393f"/>
    <Drum at={[0,0,14.4]} r={11.8} length={0.5}/>
    <Lens z={14.7}/>
  </>;
}

export default function WebcamScene({ screen, id, lightHeight }: { screen: Monitor; id: WebcamId; lightHeight: number }) {
  const { seat, centerY, gap, hinge, outlet } = webcamFit(screen,id,lightHeight);
  const spec = webcams[id];
  const neck = centerY - spec.bodyHeight / 2 - 4;
  const drop = 12;
  const run = hinge-gap-3;
  return <group name="webcam" position={position(seat)}>
    <Saddle/>
    <group name="webcam-adapter-clip">
      <Block at={[0,2,-hinge/2]} size={[spec.clipWidth,4,hinge+3]} radius={1.5}/>
      <Block at={[0,-1,1.5]} size={[spec.clipWidth,10,3]}/>
      <Drum axis="x" at={[0,2,-hinge]} r={3} length={spec.clipWidth} color={graphite}/>
      <Block at={[0,2-drop/2,-hinge+run/2]} size={[spec.clipWidth-5,4,Math.hypot(run,drop)]} tilt={Math.atan2(drop,run)}/>
      <Block at={[0,2-drop,-gap-2]} size={[spec.clipWidth-4,10,4]} color="#343537"/>
      {id === 'brio500' ? <>
        <Drum axis="y" at={[0,4+neck/2,0]} r={10} length={neck+1}/>
        <Drum axis="y" at={[0,5.5,0]} r={11} length={3} color={graphite}/>
      </> : <Block at={[0,4+neck/2,0]} size={[43,neck+1,19]} radius={2}/>}
    </group>
    <group name={spec.name} position-y={mm(centerY)}>{id==='brio500'?<Brio/>:<C920s/>}</group>
    <Drum at={[0,outlet[1],outlet[2]-3]} r={2.8} length={8} color={rubber}/>
  </group>;
}
