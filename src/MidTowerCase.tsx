import { useEffect, useMemo } from 'react';
import { CanvasTexture, SRGBColorSpace } from 'three';
import { Panel, SideGlass, useCaseMaps } from './CaseParts';
import { finishes, type Finish } from './catalog';
import { mm } from './geometry';
import { pcCases, type CaseModel } from './pcMount';
import type { Point } from './setup';

type Tower = Exclude<CaseModel, 'o11d-evo'>;
const dark = '#151719';

// One mipmapped surface keeps the perforations legible at desk scale.
function frontSurface(model: Tower, white: boolean) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 1024;
  const g = canvas.getContext('2d')!;
  const north = model === 'north';
  const corsair = model === '4000d-airflow';
  g.fillStyle = north ? '#1b1c1d' : white ? '#e7e8e6' : '#44484a';
  g.fillRect(0, 0, 512, 1024);
  g.fillStyle = white && !north ? '#595b5d' : '#111315';
  const pitch = corsair ? 25 : 7;
  g.beginPath();
  for (let y = 0; y <= 1024; y += pitch) {
    for (let x = 0; x <= 512; x += pitch) {
      if (corsair) {
        const flip = (x + y) % 50 === 0;
        for (const sign of [1, -1]) {
          const a = x + (sign > 0 ? 2 : 23);
          const b = y + ((sign > 0) !== flip ? 2 : 23);
          g.moveTo(a, b);
          g.lineTo(a + sign * 18, b);
          g.lineTo(a, b + (flip ? -sign : sign) * 18);
          g.closePath();
        }
      } else {
        g.moveTo(x + 2.5, y);
        g.arc(x, y, 2.5, 0, Math.PI * 2);
      }
    }
  }
  g.fill();
  if (model === 'h5-flow') {
    g.fillStyle = white ? '#55585b' : '#b2b6b7';
    g.font = 'bold 30px sans-serif';
    g.textAlign = 'center';
    g.fillText('NZXT', 256, 972);
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

export default function MidTowerCase({ model, at, finish }: { model: Tower; at: Point; finish: Finish }) {
  const spec = pcCases[model];
  const { width, height, depth } = spec.dimensions;
  const white = finish === 'white';
  const north = model === 'north';
  const h5 = model === 'h5-flow';
  const { top, frame } = finishes[finish];
  const accent = north ? (white ? '#b2b5b4' : '#b99053') : white ? '#999ea0' : '#56595c';
  const [fan, mesh] = useCaseMaps(white);
  const fascia = useMemo(() => frontSurface(model, white), [model, white]);
  useEffect(() => () => fascia.dispose(), [fascia]);
  const x = width / 2, y = height / 2, z = depth / 2;
  const floor = -y + spec.feet;
  const mid = spec.feet / 2;
  const body = height - spec.feet;
  const rim = north ? 7 : h5 ? 3 : 18;
  const lip = north ? 12 : h5 ? 2 : 10;
  // Photo estimates in mm. The North has a solid front band, the H5 an exposed vented base.
  const sideTrim = north ? 106 : h5 ? 4 : 24;
  const trim: [number, number] = north ? [12, 18] : h5 ? [7, 9] : [19, 21];
  const wood = white ? ['#d4b384', '#e0c398', '#cda874'] : ['#795138', '#8d6142', '#734a32'];
  const shroud = 98;
  const exposedBase = h5 ? 74 : 0;
  const glassHeight = body - exposedBase;
  return <group name={spec.name} position={at.map(mm) as Point} scale={mm(1)}>
    {/* Sheet metal, recessed top vent, feet and controls. */}
    <Panel p={[0,y-4.5,0]} s={[width-8,7,depth]} c={top} />
    <Panel p={[0,floor+3,0]} s={[width-8,6,depth]} c={frame} />
    <Panel p={[x-2,mid,0]} s={[4,body-14,depth]} c={top} />
    <Panel p={[0,mid,-z+3]} s={[width-8,body-14,4]} c={frame} />
    <mesh position={[0,y,-23]} rotation-x={-Math.PI/2}>
      <planeGeometry args={[width-36,depth-85]} /><meshStandardMaterial map={mesh} />
    </mesh>
    {[-1,1].flatMap(a => [-1,1].map(b => <group key={a+':'+b} position={[a*(x-28),floor-spec.feet/2,b*(z-36)]}>
      {north ? <mesh><cylinderGeometry args={[17,16,spec.feet,24]} /><meshStandardMaterial color={accent} metalness={0.5} /></mesh>
        : <Panel p={[0,0,0]} s={[40,spec.feet,54]} c={frame} />}
    </group>))}
    <mesh position={[x-30,y-1,z-32]}><cylinderGeometry args={[9,9,2,24]} /><meshStandardMaterial color={accent} /></mesh>
    {[-28,-5,18].map((dx,i) => <Panel key={dx} p={[dx,y-1,z-32]} s={[i===2?9:14,2,6]} c={dark} />)}
    {/* Glass side, frame, lower power supply shroud. */}
    <SideGlass at={[-x,floor+exposedBase+glassHeight/2,-sideTrim/2]} depth={depth-sideTrim}
      height={glassHeight} white={white} trim={trim} paint={top} />
    {sideTrim > 16 && <Panel p={[-x+2,mid,z-(sideTrim+16)/2]} s={[4,body,sideTrim-16]} c={top} />}
    <Panel p={[0,floor+shroud/2,-27]} s={[width-9,shroud,depth-66]} c={top} />
    {h5 && <group position={[-x,floor+exposedBase/2,-sideTrim/2]}>
      <Panel p={[2.4,0,0]} s={[4,exposedBase,depth-sideTrim]} c={top} />
      <mesh rotation-y={-Math.PI/2}>
        <planeGeometry args={[depth-sideTrim-6,exposedBase-6]} /><meshStandardMaterial map={mesh} />
      </mesh>
    </group>}
    {/* Distinct front frames, slats and airflow grilles. */}
    <Panel p={[0,mid,z-lip-4]} s={[width-8,body-14,6]} c={dark} />
    <mesh position={[0,mid,z-lip]}>
      <planeGeometry args={[width-rim*2,body-2*rim]} /><meshStandardMaterial map={fascia} />
    </mesh>
    {[-1,1].map(side => <group key={side}>
      <Panel p={[side*(x-rim/2),mid,z-(h5?2:8)]} s={[rim,body,h5?4:16]} c={top} />
      <Panel p={[0,mid+side*(body-rim)/2,z-8]} s={[width-2*rim,rim,16]} c={top} />
    </group>)}
    {north && Array.from({length:11},(_,i) => <group key={i} position={[(i-5)*18.7,mid,z-6]}>
      <Panel p={[0,0,0]} s={[9,body-14,12]} c={wood[i%3]} />
      <Panel p={[4.5,0,0]} s={[0.6,body-14,12]} c={wood[(i+1)%3]} />
    </group>)}
    {!h5 && !north && <Panel p={[0,floor+10,z-1]} s={[27,5,2]} c={accent} />}
    {/* Example ATX build with the GPU lined up with the display connectors. */}
    <Panel p={[x-26,64,-z+132]} s={[10,294,245]} c={dark} />
    <Panel p={[x-56,117,-z+119]} s={[52,88,88]} c={accent} />
    {[0,1,2,3].map(i => <Panel key={i} p={[x-49,115,-z+179+i*10]} s={[40,125,5]} c={i%2 ? accent : frame} />)}
    <Panel p={[spec.gpuX,spec.gpuY-13,-z+157]} s={[134,50,304]} c={dark} />
    <Panel p={[spec.gpuX-68,spec.gpuY-11,-z+157]} s={[3,22,294]} c={accent} />
    <Panel p={[x-26,47,z-105]} s={[24,body-125,30]} c={top} />
    {(north ? [88,-52] : [130,10,-110]).map(h => <group key={h} position={[0,h,z-38]}>
      <Panel p={[0,0,0]} s={[north?140:120,north?140:120,24]} c={frame} />
      <mesh position-z={-12.2} rotation-y={Math.PI}><planeGeometry args={north?[138,138]:[118,118]} /><meshStandardMaterial map={fan} /></mesh>
    </group>)}
    <mesh position={[-34,127,-z+6]}><planeGeometry args={[118,118]} /><meshStandardMaterial map={fan} /></mesh>
    <mesh position={[-34,127,-z]} rotation-y={Math.PI}><planeGeometry args={[120,120]} /><meshStandardMaterial map={mesh} /></mesh>
    <Panel p={[57,123,-z+1]} s={[45,156,1]} c={accent} />
    {[0,1,2,3,4].map(i => <Panel key={i} p={[57,69+i*26,-z+0.25]} s={[28,12,0.5]} c={dark} />)}
    {Array.from({length:7},(_,i) => <Panel key={i} p={[spec.gpuX,spec.gpuY+20-i*20,-z+0.5]} s={[124,16,1]} c={accent} />)}
    <Panel p={[0,spec.psuY,-z+0.5]} s={[150,84,1]} c={dark} />
    <mesh position={[-24,spec.psuY,-z]} rotation-y={Math.PI}><planeGeometry args={[91,73]} /><meshStandardMaterial map={mesh} /></mesh>
  </group>;
}
