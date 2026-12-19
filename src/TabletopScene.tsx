import { Shell, Disc, Ring, Mark, black, silver, pale, graphite } from './DeviceParts';
import ThunderboltHub from './ThunderboltHub';
import { magpadPreview } from './magpad';
import { devicePositions, tabletop, dialProjection } from './tabletop';
import type { Setup } from './setup';

function Belkin({ white }: { white: boolean }) {
  const { width, height } = tabletop.charger.belkin;
  const finish = white ? pale : '#303136',
    rubber = white ? '#d6d5d3' : black;
  const tilt = -Math.PI / 7;
  const center = height - 29 * Math.cos(tilt) - 4.5 * Math.abs(Math.sin(tilt));
  return (
    <>
      <Disc at={[0, 1, 0]} r={width / 2 - 3} h={2} />
      <Disc at={[0, 6, 0]} r={width / 2} h={9} color={finish} />
      <Ring at={[0, 10, 0]} r={width / 2 - 1} t={1} color={finish} flat />
      <Disc at={[0, 10.6, 13]} r={25} h={0.4} color={rubber} />
      <Ring at={[0, 10.8, 13]} r={25} t={0.6} color={finish} flat />
      <Disc at={[0, 10.65, 49]} r={1.3} h={0.6} color={silver} />
      <Mark at={[0, 11, 14]} w={25} h={5} text="belkin" color={white ? '#939292' : '#737478'} flat />
      <Disc at={[0, (center + 10) / 2, -32]} r={5.4} h={center - 10} color={silver} metal={0.6} />
      <Disc at={[4, center, -32]} r={5.4} h={77} axis="x" color={silver} metal={0.6} />
      {[-34, 42].map((x, i) => (
        <group key={x} position={[x, center, -32]}>
          <Disc at={[0, 0, 6]} r={5.4} h={14} axis="z" color={silver} metal={0.6} />
          <group position-z={13} rotation-x={tilt}>
            <Disc at={[0, 0, 0]} r={i ? 16 : 29} h={9} axis="z" color={silver} metal={0.62} />
            <Disc at={[0, 0, 4]} r={i ? 15 : 28} h={2} axis="z" color={pale} />
            <Disc at={[0, 0, 5]} r={i ? 13 : 26.5} h={0.3} axis="z" color="#f7f7f5" />
          </group>
        </group>
      ))}
      <Disc at={[0, 6, 1 - width / 2]} r={3} h={2} axis="z" color={black} />
    </>
  );
}

// Y1811 open at 60 degrees, with its side watch tray deployed.
export function Cube({ folded = false }: { folded?: boolean }) {
  const { width: w, height: h } = tabletop.charger.anker;
  // The raised charging ring is the highest point when the lid is shut.
  const y = h - 10.7;
  return (
    <>
      <Shell at={[0, 1, 0]} size={[w - 4, 2, w - 4]} />
      <Shell at={[0, (y + 2) / 2, 0]} size={[w, y - 2, w]} r={5.4} color="#48484e" />
      <Shell at={[0, y - 1, 0]} size={[w - 2, 2, w - 2]} r={1} color={graphite} />
      <Disc at={[0, y, -3]} r={21} h={1} color="#29292e" />
      <Ring at={[0, y + 0.6, -3]} r={15} t={0.45} color="#686971" flat />
      <Mark at={[0, 26, w / 2 + 0.01]} w={30} h={6} text="ANKER" color="#999ba2" />
      <Shell at={[0, 12, 0.5 - w / 2]} size={[10, 4, 1]} r={0.5} />
      <group position-x={folded ? -45 : 0}>
        <Shell at={[45, 37, 0]} size={[39, 8, 39]} r={4} color={graphite} />
        <Disc at={[46, 41, 0]} r={14.5} h={2.5} color={pale} />
        <Disc at={[46, 42.3, 0]} r={12} h={0.3} color="#fafafa" />
      </group>
      <Disc at={[0, y, 22]} axis="x" r={4.5} h={46} />
      <group position={[0, y, 22]} rotation-x={folded ? 0 : Math.PI / 3}>
        <Shell at={[0, 4, -22]} size={[w, 9, w]} r={4} color={graphite} />
        <Disc at={[0, 9, -22]} r={27} h={2} color={black} />
        <Ring at={[0, 10, -22]} r={23} t={0.7} color="#818288" flat />
        <Shell at={[0, 10, -2]} size={[2, 0.6, 4]} color="#818288" />
      </group>
    </>
  );
}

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
      {(motu ? [-17] : [-65, -50]).map((x, i) => (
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
  // Focusrite specifies overall depth. MOTU specifies only the enclosure.
  const rearRim = 2.6;
  const d = motu ? depth : depth - dialProjection - rearRim;
  const z = motu ? 0 : (rearRim - dialProjection) / 2;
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

export default function TabletopScene({ setup }: { setup: Setup }) {
  const { hub, charger, audioInterface } = devicePositions(setup);
  return (
    <group scale={0.001} position-y={setup.magpad ? magpadPreview.thickness / 1000 : 0}>
      {hub && setup.hub && (
        <group name="hub" position={[hub[0], 0, hub[1]]} userData={{ dragSection: 'hub' }}>
          <ThunderboltHub model={setup.hub.model} />
        </group>
      )}
      {charger && (
        <group name="charger" position={[charger[0], 0, charger[1]]} userData={{ dragSection: 'charger' }}>
          {setup.charger?.model === 'anker' ? <Cube /> : <Belkin white={setup.finish === 'white'} />}
        </group>
      )}
      {audioInterface && setup.audioInterface && (
        <group
          name="audioInterface"
          position={[audioInterface[0], 0, audioInterface[1]]}
          userData={{ dragSection: 'audioInterface' }}
        >
          <Interface model={setup.audioInterface.model} />
        </group>
      )}
    </group>
  );
}
