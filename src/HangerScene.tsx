import { useMemo } from 'react';
import { Shape } from 'three';
import type { DeskId, Finish } from './catalog';
import { mm } from './geometry';
import { hangerPlacement, hangerProfile, hangerSpec, type Hanger } from './hanger';
import type { Point } from './setup';
import HeadsetScene from './HeadsetScene';

const half = hangerSpec.width / 2;

function bracketProfile() {
  const { back, step, tip, mountBottom, saddleTop, saddleBottom, lipTop } = hangerProfile;
  const section = new Shape();
  section.moveTo(-mm(back), 0);
  section.lineTo(-mm(step - 2), 0);
  section.quadraticCurveTo(-mm(step + 3), 0, -mm(step + 3), -mm(4));
  section.lineTo(-mm(step + 3), mm(saddleTop + 4));
  section.quadraticCurveTo(-mm(step + 3), mm(saddleTop), -mm(step + 7), mm(saddleTop));
  section.lineTo(-mm(tip - 12), mm(saddleTop));
  section.quadraticCurveTo(-mm(tip - 5), mm(saddleTop), -mm(tip - 3), mm(lipTop));
  section.quadraticCurveTo(-mm(tip), mm(lipTop + 1), -mm(tip), mm(lipTop - 1));
  section.quadraticCurveTo(-mm(tip), mm(saddleBottom), -mm(tip - 6), mm(saddleBottom));
  section.lineTo(-mm(step + 5), mm(saddleBottom));
  section.quadraticCurveTo(-mm(step - 1), mm(saddleBottom), -mm(step - 2), mm(saddleBottom + 5));
  section.lineTo(-mm(step - 5), mm(mountBottom - 4));
  section.quadraticCurveTo(-mm(step - 6), mm(mountBottom), -mm(step - 11), mm(mountBottom));
  section.lineTo(-mm(back + 2), mm(mountBottom));
  section.quadraticCurveTo(-mm(back), mm(mountBottom), -mm(back), mm(mountBottom + 2));
  section.closePath();
  return section;
}

export default function HangerScene({ deskId, hanger, finish, highlighted }: {
  deskId: DeskId; hanger: Hanger; finish: Finish; highlighted: boolean;
}) {
  const section = useMemo(bracketProfile, []);
  const { anchor, angle } = hangerPlacement(deskId, hanger);
  return <group position={anchor.map(mm) as Point} rotation-y={angle} userData={{ dragSection: 'hanger' }}
    name="magnetic-headphone-hanger">
    <mesh position-x={mm(-half)} rotation-y={Math.PI / 2} castShadow receiveShadow>
      <extrudeGeometry args={[section, { depth: mm(hangerSpec.width), bevelEnabled: false, curveSegments: 8 }]} />
      <meshStandardMaterial color={highlighted ? '#657f77' : '#303436'} metalness={0.38} roughness={0.55} />
    </mesh>
    {[-45, -19].map((z) => <mesh key={z} position={[0, mm(-0.35), mm(z)]}>
      <boxGeometry args={[mm(38), mm(0.7), mm(15)]} />
      <meshStandardMaterial color="#1c2224" roughness={0.84} />
    </mesh>)}
    <mesh position={[0, mm(hangerProfile.saddleTop + hangerProfile.padThickness / 2), mm(30)]} receiveShadow>
      <boxGeometry args={[mm(56), mm(hangerProfile.padThickness), mm(43)]} />
      <meshStandardMaterial color="#202426" roughness={0.95} />
    </mesh>
    {!hanger.headsetHidden && <HeadsetScene finish={hanger.headsetFinish ?? finish} />}
  </group>;
}
