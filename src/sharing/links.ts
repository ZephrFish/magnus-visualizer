import { deflateSync, inflateSync, strFromU8, strToU8 } from 'fflate';
import { parseSetup, type Setup } from '../setup';

// Frozen compression dictionary for #s1 links. Change the prefix if this changes.
const dictionary = strToU8(
  [
    '{"version":20,"catalogVersion":"m0-2026-12-02","geometryVersion":"m1.0","deskId":"magnus-pro","finish":"black","height":740,"cover":0,"view":"perspective","monitors":{"preset":"empty","singleMount":"single","clampShift":0,"screens":[]},"powerStrip":true,"cableKit":"auto"}',
    '"camera":{"position":[0,0,0],"target":[0,0,0]},"monitors":{"preset":"dual","singleMount":"single","clampShift":0,"screens":[',
    '{"diagonal":27,"ratio":"16:9","width":null,"height":null,"depth":42,"bezel":8,"radius":0,"mass":null,"vesa":null,"offsetX":0,"offsetY":0,"recess":0,"pose":{"baseYaw":0,"elbowYaw":0,"lift":0,"yaw":0,"tilt":0,"roll":0}}',
    '"magnus-pro-xl","magnus-pro-compact","magnus-pro-xxl","finish":"white","powerStrip":true,"cableKit":"auto","magrgb":"purple","speakerStands":true,"boomArm":"left","ergoArch":true',
  ].join(' '),
);

export function shareHash(setup: Setup) {
  const compressed = deflateSync(strToU8(JSON.stringify(setup)), { dictionary, level: 9 });
  let binary = '';
  for (const byte of compressed) binary += String.fromCharCode(byte);
  return '#s1.' + btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

export function sharedSetup(hash: string): Setup | undefined {
  if (hash.length > 128000) return;
  try {
    if (hash.startsWith('#setup=')) return parseSetup(JSON.parse(decodeURIComponent(hash.slice(7))));
    if (!/^#s1\.[A-Za-z0-9_-]+$/.test(hash)) return;
    const bytes = atob(hash.slice(4).replaceAll('-', '+').replaceAll('_', '/'));
    const data = inflateSync(
      Uint8Array.from(bytes, (c) => c.charCodeAt(0)),
      {
        dictionary,
        out: new Uint8Array(128001),
      },
    );
    if (data.length > 128000) return;
    return parseSetup(JSON.parse(strFromU8(data)));
  } catch {
    return;
  }
}
