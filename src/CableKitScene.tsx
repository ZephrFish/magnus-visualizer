import { useEffect, useState, useMemo } from 'react';
import { faces, cableThemes, type CableTheme, type CableThemeId } from './cableThemes';
import { PlaneGeometry, SRGBColorSpace, TextureLoader, type Texture, Vector3 } from 'three';
import { cableKitSpec, legSheathGeometry } from './cableKit';
import type { DeskId, Finish } from './catalog';
import { mm } from './geometry';
import { CableTube } from './CableTube';
import type { Point } from './setup';

const metres = (point: Point) => point.map(mm) as Point;
const housing = (finish: Finish) => finish === 'white' ? '#dededa' : '#282a2c';

function Piece({ size, at, color }: { size: Point; at: Point; color: string }) {
  return <mesh position={metres(at)} receiveShadow castShadow raycast={() => null}>
    <boxGeometry args={metres(size)} />
    <meshStandardMaterial color={color} roughness={0.73} />
  </mesh>;
}

export function CableAnchor({ at, finish, rotation = 0, accent }: { at: Point; finish: Finish; accent?: string; rotation?: number }) {
  const { width, height, depth } = cableKitSpec.anchor;
  const color = accent ?? housing(finish);
  return <group position={metres(at)} rotation-x={rotation} name="magnetic-cable-anchor">
    <Piece at={[0, 1.2, 0]} size={[width, 2.4, depth]} color={color} />
    {[-1, 1].map((side) => <Piece key={side} at={[side * 8.1, height / 2, 0]}
      size={[9.5, height - 4, depth]} color={color} />)}
    <Piece at={[0, height - 0.8, 0]} size={[width, 1.6, depth]} color={color} />
  </group>;
}

// Sample the four corners of each printed face directly from its product view.
// Keep the solid shell visible if the remote image is unavailable.
function PrintedFace({ photo, layout, index }: { photo: string; layout: CableTheme['layout']; index: number }) {
  const [map, setMap] = useState<Texture>();
  const {width,height,depth} = cableKitSpec.sheath;
  const plane = useMemo(() => {
    const geometry = new PlaneGeometry(mm(width),mm(height),4,16);
    const [ax,ay,bx,by,cx,cy,dx,dy] = faces[layout][index];
    const uv = geometry.attributes.uv;
    for (let i=0; i<uv.count; i++) {
      const u = uv.getX(i), v = uv.getY(i);
      const sample = (a:number,b:number,c:number,d:number) =>
        ((a*(1-u)+b*u)*v + (d*(1-u)+c*u)*(1-v))/200;
      uv.setXY(i, sample(ax,bx,cx,dx),1-sample(ay,by,cy,dy));
    }
    return geometry;
  }, [width,height,layout,index]);
  useEffect(() => () => plane.dispose(), [plane]);
  useEffect(() => {
    let live = true;
    const texture = new TextureLoader().load(photo, loaded => {
      if (live) {
        loaded.colorSpace = SRGBColorSpace;
        loaded.anisotropy = 4;
        setMap(loaded);
      }
    });
    return () => { live = false; texture.dispose(); };
  }, [photo]);
  return map && <mesh geometry={plane} rotation-y={Math.PI} position-z={mm(-depth/2-0.1)} raycast={() => null}>
    <meshStandardMaterial map={map} roughness={0.74}/>
  </mesh>;
}

export function LegSheath({ deskId, height, side, finish, design, wired = true }: {
  design?: CableThemeId; wired?: boolean;
  deskId: DeskId; height: number; side: 'left' | 'right'; finish: Finish;
}) {
  const { at, cable } = useMemo(() => legSheathGeometry(deskId, height, side), [deskId, height, side]);
  const path = useMemo(() => cable.map((point) => new Vector3(...point)), [cable]);
  const { width, height: length, depth } = cableKitSpec.sheath;
  const theme = design && cableThemes[design];
  const index = side === 'left' ? 0 : 1;
  const color = theme?.shells[index] ?? housing(finish);
  return <group name="magnetic-leg-cable-sheath">
    <group position={metres(at)}>
      {theme && <PrintedFace key={design} photo={theme.photo} layout={theme.layout} index={index} />}
      <Piece at={[0, 0, -depth / 2 + 1.3]} size={[width, length, 2.6]} color={color} />
      {[-1, 1].map((edge) => <Piece key={edge} at={[edge * (width / 2 - 1.3), 0, 1.3]}
        size={[2.6, length, depth - 2.6]} color={color} />)}
    </group>
    {wired && <CableTube path={path} radius={3} color="#424b4b" />}
  </group>;
}
