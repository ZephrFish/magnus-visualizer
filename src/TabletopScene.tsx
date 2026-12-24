import { Shell, Disc, Ring, Mark, black, silver, pale, graphite } from './DeviceParts';
import DeskLaptopScene from './DeskLaptopScene';
import ThunderboltHub from './ThunderboltHub';
import EvoCase from './EvoCase';
import MidTowerCase from './MidTowerCase';
import { useMemo } from 'react';
import { BoxGeometry, EdgesGeometry } from 'three';
import { devicePositions, tabletop, dialProjection, interfaceUsbX, scarlettRearRim } from './tabletop';
import type { DeskSpace } from './deskSpaces';
import { surfaceHeight } from './surfacePlacement';
import type { Setup } from './setup';

function Jack({ x, y, xlr = false }: { x: number; y: number; xlr?: boolean }) {
  return (
    <group position={[x, y, 0]}>
      <Disc at={[0, 0, 0.5]} axis="z" r={xlr ? 11.4 : 5} h={2} color={xlr ? graphite : silver} />
      <Disc at={[0, 0, 1.6]} axis="z" r={xlr ? 9.4 : 3.18} h={0.5} color="#08080b" />
      {xlr && (
        <>
          <Ring at={[0, 0, 2]} r={3.7} t={0.6} color="#717279" />
          {[0, 1, 2].map((n) => (
            <Disc
              key={n}
              at={[6.4 * Math.cos(n * 2.094 + 0.52), 6.4 * Math.sin(n * 2.094 + 0.52), 2]}
              axis="z"
              r={1.35}
              h={0.5}
              color="#64666d"
            />
          ))}
        </>
      )}
    </group>
  );
}
function Dial({ x, y, r, halo = false }: { x: number; y: number; r: number; halo?: boolean }) {
  const h = r > 11 ? dialProjection - 0.56 : 10;
  return (
    <group position={[x, y, 0]}>
      <Ring at={[0, 0, 0.8]} r={r + 1.2} t={0.95} color={halo ? '#4bbd8f' : '#808188'} />
      <Disc at={[0, 0, h / 2]} axis="z" r={r} h={h} color={graphite} />
      <Disc at={[0, 0, h]} axis="z" r={r - 0.65} h={0.8} color="#222328" />
      <group rotation-z={0.58}>
        <Shell at={[0, r * 0.68, h + 0.46]} size={[1.1, r * 0.53, 0.2]} color={pale} />
      </group>
    </group>
  );
}
function Button({ x, y, text }: { x: number; y: number; text: string }) {
  return (
    <group position={[x, y, 0]}>
      <Shell at={[0, 0, 1]} size={[10.6, 5.8, 2.3]} r={1} color="#41414a" />
      <Mark at={[0, 0, 2.25]} text={text} w={10} h={3.1} />
    </group>
  );
}
// Front and rear offsets scaled from the dimensioned case widths and panel artwork.
// https://cdn-data.motu.com/manuals/usb-c-audio/M_Series_User_Guide.pdf#page=7
// https://fael-downloads-prod.focusrite.com/customer/prod/downloads/scarlett_2i2_4th_gen_user_guide-pdf-en.pdf#page=9
function Meter() {
  return (
    <group position={[17.5, 0, 0.45]}>
      <Shell at={[0, 0, 0]} size={[37, 31, 0.7]} color="#050609" />
      <Mark at={[-9, -13, 0.51]} text="IN" w={12} h={3} />
      <Mark at={[9, -13, 0.51]} text="OUT" w={12} h={3} />
      {[-13, -5, 5, 13].map((x, i) => (
        <group key={x} position-x={x}>
          <Shell at={[0, 2, 0.48]} size={[6.5, 22, 0.2]} color="#293528" />
          <mesh position={[0, -9 + [13, 18, 15, 14][i] / 2, 0.63]}>
            <planeGeometry args={[6.3, [13, 18, 15, 14][i]]} />
            <meshBasicMaterial color="#81e934" toneMapped={false} />
          </mesh>
          <mesh position={[0, -10, 0.65]}>
            <planeGeometry args={[6.3, 1.6]} />
            <meshBasicMaterial color="#21a3db" />
          </mesh>
        </group>
      ))}
    </group>
  );
}
function MotuFront() {
  return (
    <>
      {[-76, -34].map((x, i) => (
        <group key={x}>
          <Jack x={x} y={0} xlr />
          <Dial x={x + 19} y={10} r={5.4} />
          <Mark text={i ? 'IN 2R' : 'IN 1L'} at={[x, 15, 0.6]} w={14} h={3.4} />
          <Mark text="MIC / LINE / GUITAR" at={[x, -15, 0.6]} w={25} h={2.5} />
          <Button x={x + 19} y={-4} text="48V" />
          <Button x={x + 19} y={-13} text="MON" />
          <Shell at={[x + 28, 0, 0.5]} size={[0.3, 34, 0.15]} color={silver} />
        </group>
      ))}
      <Meter />
      <Dial x={55} y={-1} r={13} />
      <Mark at={[55, 16, 0.6]} w={22} h={4} text="MOTU" />
      <Mark at={[55, -17, 0.6]} w={19} h={2.6} text="MONITOR" />
      <Dial x={82} y={10} r={5.5} />
      <Jack x={82} y={-6} />
    </>
  );
}
function ScarlettFront() {
  return (
    <>
      {[-74, -47].map((x, i) => (
        <group key={x}>
          <Jack x={x} y={-8} />
          <Dial x={x} y={10} r={5.9} halo />
          <Mark at={[x - 9, 16, 0.55]} text={String(i + 1)} w={12} h={3.5} />
        </group>
      ))}
      {['Select', '48V', 'Inst', 'Auto', 'Safe', 'Air', 'Direct'].map((label, i) => {
        const x = i === 6 ? 55 : -27 + (i % 3) * 13;
        const y = i >= 3 && i < 6 ? -9 : 7;
        return (
          <group key={label} position={[x, y, 0]}>
            <Disc at={[0, 0, 1]} r={3.2} h={2} axis="z" color={graphite} />
            <Mark at={[0, 6, 0.65]} text={label} w={13} h={2.9} />
          </group>
        );
      })}
      <Dial x={28} y={-1} r={13} halo />
      <Mark at={[28, 16.5, 0.55]} w={22} h={3} text="Output" />
      <Dial x={74} y={10} r={5} />
      <Jack x={74} y={-8} />
      <Mark at={[55, -16.6, 0.55]} text="Scarlett 2i2" w={25} h={3.7} />
    </>
  );
}
function RearPorts({ motu }: { motu: boolean }) {
  return (
    <>
      {interfaceUsbX[motu ? 'm2' : 'scarlett'].map((x, i) => (
        <group key={x} position={[x, -11, 0]}>
          <Shell at={[0, 0, 0.7]} size={[10, 4, 1]} color={silver} />
          <Shell at={[0, 0, 1.3]} size={[8.7, 2.7, 0.6]} />
          <Mark at={[0, 5, 0.6]} text={motu || i ? 'USB' : '5V DC'} w={12} h={3} />
        </group>
      ))}
      {motu ? (
        <>
          <Disc at={[-82, 9, 1]} axis="z" r={8} h={3} color={graphite} />
          <Mark at={[-82, 9, 2.6]} text="I O" w={13} h={4} />
          {[-58, -39].map((x, i) => (
            <group key={x} position={[x, -4, 0]}>
              <Mark at={[0, 12, 0.6]} w={15} h={3} text={i ? 'MIDI OUT' : 'MIDI IN'} />
              <Disc at={[0, 0, 0.7]} r={8} axis="z" h={1.4} color={graphite} />
              {[-2, -1, 0, 1, 2].map((j) => (
                <Disc
                  key={j}
                  at={[5 * Math.sin((j * Math.PI) / 4), -5 * Math.cos((j * Math.PI) / 4), 1.5]}
                  r={0.9}
                  h={0.4}
                  axis="z"
                />
              ))}
            </group>
          ))}
          {[-7, 7].map((y) => (
            <group key={y}>
              <Jack x={57} y={y} />
              <Disc at={[38, y, 1]} axis="z" r={4.5} h={3} color={silver} />
              <Disc at={[38, y, 2.6]} axis="z" r={3.4} h={0.6} color={y < 0 ? '#b52735' : pale} />
              <Disc at={[38, y, 3]} axis="z" r={1.55} h={0.3} />
            </group>
          ))}
          <Mark at={[-17, 11, 0.6]} text="MOTU M2" w={26} h={4} />
        </>
      ) : (
        <>
          {[33, 58].map((x) => (
            <Jack key={x} x={x} y={-1} xlr />
          ))}
          {[-21, -4].map((x) => (
            <Jack key={x} x={x} y={-8} />
          ))}
          <Mark at={[45, 13, 0.6]} text="Inputs" w={24} h={3} />
          <Mark at={[-12, 1, 0.6]} text="Outputs" w={24} h={3} />
          <Shell at={[-65, 2, 0.6]} size={[7, 3, 1]} />
        </>
      )}
    </>
  );
}
function Interface({ model }: { model: keyof typeof tabletop.audioInterface }) {
  const motu = model === 'm2';
  const { width: w, height: h, depth } = tabletop.audioInterface[model];
  // Focusrite specifies overall depth. The M2 dimensions from the retailer are for the enclosure.
  const d = motu ? depth : depth - dialProjection - scarlettRearRim;
  const z = motu ? 0 : (scarlettRearRim - dialProjection) / 2;
  const color = motu ? '#24262b' : '#c32734';
  return (
    <group position={[0, h / 2 + (motu ? 2 : 1), z]}>
      {[-1, 1].flatMap((a) =>
        [-1, 1].map((b) => (
          <Disc key={a + ':' + b} at={[a * (w / 2 - 14), -h / 2 - (motu ? 1 : 0), b * (d / 2 - 13)]} r={6} h={2} />
        )),
      )}
      <Shell at={[0, 0, 0]} size={[w, motu ? h : h - 2, d]} r={4} color={color} metal={0.45} />
      <Mark
        at={[0, h / 2 + (motu ? 0.01 : -0.99), 0]}
        flat
        text={motu ? 'MOTU' : 'Focusrite'}
        color={motu ? '#89898e' : '#f2ced0'}
        w={motu ? 48 : 72}
        h={13}
      />
      <group position-z={d / 2}>
        <Shell at={[0, 0, -0.4]} size={[w - 4, h - 6, 1.5]} r={0.7} color="#101115" />
        {motu ? <MotuFront /> : <ScarlettFront />}
      </group>
      <group rotation-y={Math.PI} position-z={-d / 2}>
        <Shell at={[0, 0, -0.5]} size={[w - 6, h - 8, 1.5]} r={0.7} />
        <RearPorts motu={motu} />
      </group>
    </group>
  );
}

// Anker 737 MagGo 3-in-1 Station. Only its overall size is published; the stand, pads and the phone and watch on it are estimated.
function Charger() {
  const { width: w, depth: d } = tabletop.charger.anker737;
  const back = -d / 2 + 16;
  // Every part rests on the one below it: base 0–18 mm, column 18–97 mm, watch arm and puck on the column top.
  return (
    <group>
      <Shell at={[0, 9, 0]} size={[w, 18, d]} r={8} color="#2b2d31" />
      <Disc at={[w / 2 - 30, 18.6, d / 2 - 30]} r={22} h={1.2} color="#3a3c41" />
      <Shell at={[-12, 57.5, back]} size={[34, 79, 24]} r={9} color="#2b2d31" />
      <Shell at={[14, 92, back]} size={[30, 10, 20]} r={4} color="#2b2d31" />
      <Disc at={[30, 101, back]} r={15} h={8} color="#3a3c41" />
      <Shell at={[30, 110.5, back]} size={[40, 11, 34]} r={5} color="#1a1b1e" />
      <group position={[-12, 90, back + 12]} rotation-x={-0.1}>
        <Disc at={[0, 0, 4]} r={28} h={8} axis="z" color="#2b2d31" />
        <Shell at={[0, 5, 12.2]} size={[71.5, 147, 8.3]} r={9} color="#4a4d55" metal={0.4} />
        <Shell at={[0, 5, 16.5]} size={[66, 141, 0.4]} r={0.2} color="#0b0c0f" />
      </group>
    </group>
  );
}

// Aluminium enclosure with a dark foot. Ports and vents are estimated from Apple's product images.
function Mac({ model }: { model: keyof typeof tabletop.mac }) {
  const { width: w, depth: d, height: h } = tabletop.mac[model];
  const studio = model === 'studio';
  return (
    <group>
      <Shell at={[0, 2, 0]} size={[w - 16, 4, d - 16]} r={1.5} color="#1d1e21" />
      <Shell at={[0, 4 + (h - 4) / 2, 0]} size={[w, h - 4, d]} r={studio ? 14 : 18} color="#d4d6d9" metal={0.75} />
      {studio && [-1, 1].map((side) => <Shell key={side} at={[side * 62, 20, d / 2]} size={[8, 3, 1]} r={1} color="#2a2b2e" />)}
      {studio && <Shell at={[60, 20, d / 2]} size={[24, 2, 1]} r={0.8} color="#2a2b2e" />}
      {!studio && [-1, 1].map((side) => <Shell key={side} at={[side * 12 - 30, 22, d / 2]} size={[9, 3.4, 1]} r={1.2} color="#2a2b2e" />)}
      <Disc at={[w / 2 - (studio ? 18 : 14), studio ? 20 : 22, d / 2 + 0.3]} r={1.1} h={0.6} axis="z" color="#f4f4f4" />
    </group>
  );
}

function Space({ space, index, y }: { space: DeskSpace; index: number; y: number }) {
  const zone = space.kind === 'zone';
  const h = zone ? 1 : space.height;
  const box = useMemo(() => new BoxGeometry(space.width, h, space.depth), [space.width, h, space.depth]);
  const edges = useMemo(() => new EdgesGeometry(box), [box]);
  return (
    <group name={'desk-space-' + index} position={[space.position[0], y + h / 2, space.position[1]]}
      userData={{ dragSection: 'space', dragIndex: index }}>
      <mesh geometry={box}>
        <meshStandardMaterial color={zone ? '#3fa66b' : '#8c95a6'} transparent opacity={0.5} depthWrite={false} />
      </mesh>
      <lineSegments geometry={edges} raycast={() => null}>
        <lineBasicMaterial color={zone ? '#2f8a56' : '#4c5568'} />
      </lineSegments>
    </group>
  );
}

function Spaces({ setup }: { setup: Setup }) {
  const y = surfaceHeight(setup, 'desk');
  return <>{setup.spaces?.map((space, index) => <Space key={index} space={space} index={index} y={y} />)}</>;
}

export default function TabletopScene({ setup }: { setup: Setup }) {
  const { hub, audioInterface, laptop, charger, pc, mac } = devicePositions(setup);
  return (
    <group scale={0.001}>
      {laptop && setup.laptop && (
        <group name="desk-laptop" position={[laptop.position[0], laptop.y, laptop.position[1]]} userData={{ dragSection: 'laptop' }}>
          <DeskLaptopScene model={setup.laptop.model} />
        </group>
      )}
      {hub && setup.hub && (
        <group name="hub" position={[hub.position[0], hub.y, hub.position[1]]} userData={{ dragSection: 'hub' }}>
          <ThunderboltHub model={setup.hub.model} />
        </group>
      )}
      {audioInterface && setup.audioInterface && (
        <group
          name="audioInterface"
          position={[audioInterface.position[0], audioInterface.y, audioInterface.position[1]]}
          userData={{ dragSection: 'audioInterface' }}
        >
          <Interface model={setup.audioInterface.model} />
        </group>
      )}
      {charger && setup.charger && (
        <group name="charger" position={[charger.position[0], charger.y, charger.position[1]]} userData={{ dragSection: 'charger' }}>
          <Charger />
        </group>
      )}
      {pc && setup.pc && (
        <group name="desk-pc" position={[pc.position[0], pc.y, pc.position[1]]} userData={{ dragSection: 'pc' }}>
          {/* The case models convert millimetres to metres themselves, so undo this group's millimetre scale. */}
          <group scale={1000}>
            {setup.pc.model === 'o11d-evo'
              ? <EvoCase at={[0, tabletop.pc[setup.pc.model].height / 2, 0]} finish={setup.finish} />
              : <MidTowerCase model={setup.pc.model} at={[0, tabletop.pc[setup.pc.model].height / 2, 0]} finish={setup.finish} />}
          </group>
        </group>
      )}
      {mac && setup.mac && (
        <group name="desk-mac" position={[mac.position[0], mac.y, mac.position[1]]} userData={{ dragSection: 'mac' }}>
          <Mac model={setup.mac.model} />
        </group>
      )}
      <Spaces setup={setup} />
    </group>
  );
}
