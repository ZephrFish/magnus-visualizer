import { useEffect, useMemo } from 'react';
import { CanvasTexture, SRGBColorSpace } from 'three';
import type { Point } from './setup';

// Chassis-local millimetres. Standard layout, glass on the left. The internal
// build illustrates the clearance volume, not included hardware.
export function Panel({ p, s, c, glass = false }: { p: Point; s: Point; c: string; glass?: boolean }) {
  return <mesh position={p} castShadow={!glass} receiveShadow={!glass}>
    <boxGeometry args={s} />
    <meshStandardMaterial color={c} roughness={glass ? 0.12 : 0.54} metalness={glass ? 0.06 : 0.32}
      transparent={glass} opacity={glass ? 0.22 : 1} depthWrite={!glass} />
  </mesh>;
}

// Bake repeated grille perforations and fan blades once per finish.
function detailMap(white: boolean, fan: boolean) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const g = canvas.getContext('2d')!;
  g.fillStyle = white ? '#d5d7d6' : '#34383a';
  g.fillRect(0, 0, 512, 512);
  function disc(x: number, y: number, r: number, color: string) {
    g.fillStyle = color;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  if (fan) {
    g.translate(256, 256);
    disc(0, 0, 239, '#14181b');
    for (let i = 0; i < 9; i++) {
      g.rotate(2 * Math.PI / 9);
      g.fillStyle = white ? '#d7dadb' : '#555b60';
      g.beginPath(); g.moveTo(0, 54); g.quadraticCurveTo(-105, 122, -23, 216);
      g.quadraticCurveTo(33, 224, 93, 196); g.quadraticCurveTo(10, 170, 26, 52); g.fill();
    }
    disc(0, 0, 76, '#26292c'); disc(0, 0, 65, white ? '#ececec' : '#45494c');
    for (const x of [-230,230]) for (const y of [-230,230]) disc(x,y,10,'#181a1c');
  } else {
    for (let y = 4; y < 512; y += 8) for (let x = 4; x < 512; x += 16) {
      disc(x, y, 3.4, '#161819');
    }
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

export function useCaseMaps(white: boolean) {
  const maps = useMemo(() => [detailMap(white, true), detailMap(white, false)], [white]);
  useEffect(() => () => maps.forEach(map => map.dispose()), [maps]);
  return maps;
}

// A smoked pane with a printed perimeter. Reflect a pair of soft studio
// lights locally so the desk and other painted surfaces keep their lighting.
const glassVertex = `
  varying vec3 worldPoint;
  varying vec2 panelUV;
  void main() {
    panelUV = uv;
    vec4 point = modelMatrix * vec4(position, 1.0);
    worldPoint = point.xyz;
    gl_Position = projectionMatrix * viewMatrix * point;
  }
`;
const glassFragment = `
  varying vec3 worldPoint;
  varying vec2 panelUV;
  uniform vec2 paneSize;
  uniform float smoke;
  void main() {
    vec3 eye = normalize(cameraPosition - worldPoint);
    vec3 normal = vec3(-1., 0., 0.);
    vec3 ray = reflect(-eye, normal);
    float grazing = pow(1. - clamp(dot(eye, normal), 0., 1.), 4.);
    // The reflected light shifts across the pane as the camera orbits.
    float u = panelUV.x - 0.46 * panelUV.y + 0.65 * (ray.z + 0.74) + 0.25 * (ray.y + 0.35);
    float softbox = smoothstep(0.04, 0.07, u) * (1. - smoothstep(0.07, 0.40, u));
    float strip = 1. - smoothstep(0.006, 0.027, abs(u - 0.005));
    float light = 0.045 + softbox * 0.31 + strip * 0.12 + 0.10 * panelUV.y;
    vec3 tint = mix(vec3(0.024, 0.033, 0.04), vec3(0.71, 0.79, 0.86), light + grazing * 0.56);
    float alpha = min(0.9, smoke + light * 0.5 + grazing * 0.45);
    vec2 dist = min(panelUV, 1. - panelUV) * paneSize;
    float edge = min(dist.x, dist.y);
    float aa = max(0.35, fwidth(edge) * 0.5);
    float bevel = 1. - smoothstep(1.2 - aa, 1.2 + aa, edge);
    tint = mix(tint, vec3(0.34, 0.39, 0.42), bevel);
    gl_FragColor = vec4(tint, max(alpha, bevel * 0.65));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function SideGlass({ at, depth, height, white, trim, paint }: {
  at: Point; depth: number; height: number; white: boolean; trim: [number, number]; paint: string;
}) {
  const uniforms = useMemo(() => ({
    paneSize: { value: [depth, height] },
    smoke: { value: white ? 0.10 : 0.32 },
  }), [depth, height, white]);
  const [vertical, horizontal] = trim;
  return <group position={at}>
    <mesh rotation-y={-Math.PI / 2}>
      <planeGeometry args={[depth, height]} />
      <shaderMaterial uniforms={uniforms} vertexShader={glassVertex} fragmentShader={glassFragment}
        transparent depthWrite={false} />
    </mesh>
    {[-1, 1].map(side => <group key={side}>
      <Panel p={[2.1, side * (height - horizontal) / 2, 0]} s={[3.8, horizontal, depth]} c={paint} />
      <Panel p={[2.1, 0, side * (depth - vertical) / 2]} s={[3.8, height - 2 * horizontal, vertical]} c={paint} />
    </group>)}
  </group>;
}
