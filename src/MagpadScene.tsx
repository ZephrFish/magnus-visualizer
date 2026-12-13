import { Suspense, useEffect, useMemo } from 'react';
import { useLoader } from '@react-three/fiber';
import { SRGBColorSpace, TextureLoader, type Texture } from 'three';
import type { DeskId } from './catalog';
import { mm } from './geometry';
import { magpadArtwork, magpadDesigns, magpadGeometry, magpadMarks, magpadPreview, type MagpadDesign } from './magpad';
import { magpadMarkTexture, magpadStitchTexture, magpadSurfaceTextures } from './magpadTextures';

interface SurfaceProps {
  width: number;
  depth: number;
  color: string;
  material: typeof magpadDesigns[MagpadDesign]['material'];
  map?: Texture;
  bump?: Texture;
}

function MatSurface({ width, depth, color, material, map, bump }: SurfaceProps) {
  const suede = material === 'microsuede';
  const bumpScale = material === 'nanogen' ? 0.00029 : suede ? 0.00023 : 0.00078;
  return <mesh position-y={mm(magpadPreview.thickness)} rotation-x={-Math.PI / 2} receiveShadow>
    <planeGeometry args={[mm(width), mm(depth)]} />
    <meshPhysicalMaterial color={color} roughness={suede ? 0.93 : 0.69} map={map}
      bumpMap={bump} bumpScale={bumpScale}
      sheen={suede ? 0.5 : 0} sheenRoughness={0.85} sheenColor="#bfc0c5" />
  </mesh>;
}

function PrintedSurface({ source, ...props }: SurfaceProps & { source: string }) {
  const map = useLoader(TextureLoader, source);
  if (map.colorSpace !== SRGBColorSpace) {
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 8;
    map.needsUpdate = true;
  }
  return <MatSurface {...props} map={map} color="#ffffff" />;
}

export default function MagpadScene({ deskId, design }: { deskId: DeskId; design: MagpadDesign }) {
  const { width, depth, centerZ, textileWidth } = magpadGeometry(deskId);
  const { thickness, sleeveWidth, sleeveCap } = magpadPreview;
  const spec = magpadDesigns[design];
  const { surface, sleeve, material } = spec;
  const stitch = 'stitch' in spec ? spec.stitch : undefined;
  const mark = 'mark' in spec ? spec.mark : undefined;
  const source = magpadArtwork(deskId, design);
  const marks = magpadMarks(deskId);
  const grain = useMemo(() => magpadSurfaceTextures(material, textileWidth, depth), [material, textileWidth, depth]);
  const thread = useMemo(() => stitch && magpadStitchTexture(stitch, textileWidth), [stitch, textileWidth]);
  const logos = useMemo(() => mark ? {
    secretlab: magpadMarkTexture('secretlab', mark),
    magnus: magpadMarkTexture('magnus', mark),
  } : undefined, [mark]);
  useEffect(() => () => { grain?.color.dispose(); grain?.height.dispose(); }, [grain]);
  useEffect(() => () => thread?.dispose(), [thread]);
  useEffect(() => () => { logos?.secretlab?.dispose(); logos?.magnus?.dispose(); }, [logos]);

  return <group name="magpad-desk-mat" position-z={mm(centerZ)} userData={{ dragSection: 'height' }}>
    <mesh position-y={mm((thickness - 0.1) / 2)} receiveShadow>
      <boxGeometry args={[mm(textileWidth), mm(thickness - 0.1), mm(depth)]} />
      <meshStandardMaterial color={surface} roughness={0.9} />
    </mesh>
    {source ? <Suspense fallback={<MatSurface width={textileWidth} depth={depth} color={surface} material={material} />}>
      <PrintedSurface source={source} width={textileWidth} depth={depth} color={surface} material={material} bump={grain?.height} />
    </Suspense> : <MatSurface width={textileWidth} depth={depth} color={surface} material={material}
      map={grain?.color} bump={grain?.height} />}
    {[-1, 1].map((end) => <group key={end}>
      <mesh position={[mm(end * (width - sleeveWidth) / 2), mm((thickness + sleeveCap) / 2), 0]} receiveShadow>
        <boxGeometry args={[mm(sleeveWidth), mm(thickness + sleeveCap), mm(depth)]} />
        <meshStandardMaterial color={sleeve} roughness={0.58} metalness={0.42} />
      </mesh>
      {thread && [3.2, 6].map((inset) => <mesh key={inset}
        position={[0, mm(thickness + 0.075), mm(end * (depth / 2 - inset))]}
        rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[mm(textileWidth), mm(1.25)]} />
        <meshStandardMaterial map={thread} alphaTest={0.25} roughness={0.89} />
      </mesh>)}
    </group>)}
    {(['secretlab', 'magnus'] as const).map((name) => {
      const { x, z, width, depth, rotation } = marks[name];
      const map = logos?.[name];
      if (!map) return null;
      return <group key={name} name={'magpad-' + name + '-mark'} position={[mm(x), mm(thickness + 0.09), mm(z)]}
        rotation-y={rotation}>
        <mesh rotation-x={-Math.PI / 2} receiveShadow>
          <planeGeometry args={[mm(width), mm(depth)]} />
          <meshStandardMaterial map={map} alphaTest={0.30} roughness={0.86} metalness={design === 'stealth' ? 0.14 : 0} />
        </mesh>
      </group>;
    })}
  </group>;
}
