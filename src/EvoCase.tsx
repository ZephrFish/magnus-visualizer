import { Panel, useCaseMaps } from './CaseParts';
import { finishes, type Finish } from './catalog';
import { mm } from './geometry';
import { evo } from './pcMount';
import type { Point } from './setup';

export default function EvoCase({ at, finish }: { at: Point; finish: Finish }) {
  const white = finish === 'white';
  const { top, frame } = finishes[finish];
  const trim = white ? '#b6baba' : '#505456';
  const dark = '#16191b';
  const maps = useCaseMaps(white);
  const { width, height, depth } = evo.dimensions;
  const base = -height / 2 + evo.feet;
  const front = depth / 2;
  function fan(p: Point, rotation: Point) {
    return <group position={p} rotation={rotation}>
      <Panel p={[0,0,-12]} s={[119,119,24]} c={frame} />
      <mesh position-z={0.1}><planeGeometry args={[118,118]} />
        <meshStandardMaterial map={maps[0]} emissiveMap={maps[0]} emissive="#45494b" />
      </mesh>
      <mesh position-z={0.6}><ringGeometry args={[53,55,48]} />
        <meshBasicMaterial color="#b1d6df" />
      </mesh>
    </group>;
  }
  return <group name={evo.name} position={at.map(mm) as Point} scale={mm(1)}>
    <Panel p={[0,224,0]} s={[width,11,depth]} c={top} />
    <Panel p={[0,base+6,0]} s={[width,12,depth]} c={frame} />
    {[-1,1].map(side => <Panel key={side} p={[0,base-evo.feet/2,side*194]} s={[268,evo.feet,47]} c={frame} />)}
    <Panel p={[140.5,11,0]} s={[4,415,depth]} c={top} />
    <Panel p={[0,11,-230.5]} s={[277,415,4]} c={frame} />
    <Panel p={[51,11,0]} s={[5,415,453]} c={trim} />
    <Panel p={[-140.5,11,-2]} s={[4,415,461]} c="#839399" glass />
    <Panel p={[-44,11,front-2]} s={[197,415,4]} c="#839399" glass />
    <Panel p={[99,11,front-2]} s={[87,415,4]} c={top} />
    <Panel p={[-135,11,222]} s={[7,415,8]} c={frame} />
    <Panel p={[-135,11,-222]} s={[7,415,8]} c={frame} />
    <mesh position={[55,11,front-1]}><boxGeometry args={[2.8,411,2]} />
      <meshBasicMaterial color="#a6e3f5" /></mesh>
    <Panel p={[130,183,front-1]} s={[25,25,2]} c={trim} />
    <Panel p={[130,183,front-0.3]} s={[21,21,0.6]} c={frame} />
    <Panel p={[-51,-217,223]} s={[155,21,18]} c={top} />
    {[-99,-71,-42,-15].map((x,i) => <Panel key={x} p={[x,-217,232]} s={[i<2?14:i===2?9:5,5,1]} c={dark} />)}
    {[-1,1].map(side => <mesh key={side} position={[142.51,11,side*124]} rotation-y={Math.PI/2}>
      <planeGeometry args={[155,374]} /><meshStandardMaterial map={maps[1]} /></mesh>)}
    <mesh position={[-39,229.51,0]} rotation-x={-Math.PI/2}>
      <planeGeometry args={[165,410]} /><meshStandardMaterial map={maps[1]} /></mesh>
    <Panel p={[42,20,-83]} s={[9,304,250]} c={dark} />
    <Panel p={[15,92,-113]} s={[50,82,82]} c={trim} />
    {[0,1,2,3].map(i => <Panel key={i} p={[17,80,-50+i*11]} s={[45,125,6]} c={i%2 ? trim : frame} />)}
    <Panel p={[evo.gpuX,evo.gpuY-12,-64]} s={[147,52,328]} c={dark} />
    <Panel p={[-116,evo.gpuY-10,-64]} s={[3,29,302]} c={trim} />
    {[-120,0,120].map(i => <group key={i}>
      {fan([23,12+i,143],[0,-Math.PI/2,0])}
      {fan([-42,194,i],[Math.PI/2,0,0])}
      {fan([-42,-171,i],[-Math.PI/2,0,0])}
    </group>)}
    {fan([-57,120,-203],[0,0,0])}
    <Panel p={[98,-109,-140]} s={[82,154,176]} c={dark} />
    <Panel p={[98,-109,-232]} s={[83,155,1]} c={dark} />
    <Panel p={[16,105,-232]} s={[41,156,1]} c={trim} />
    <mesh position={[-65,111,-232.51]} rotation-y={Math.PI}>
      <planeGeometry args={[116,120]} /><meshStandardMaterial map={maps[1]} /></mesh>
    {Array.from({length:8},(_,i) => <Panel key={i} p={[evo.gpuX,evo.gpuY+20-i*20,-232]} s={[125,16,1]} c={trim} />)}
  </group>;
}
