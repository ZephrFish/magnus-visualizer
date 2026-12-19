import { useMemo } from 'react';
import { CableTube } from './CableTube';
import { mm } from './geometry';
import type { Setup } from './setup';
import { tabletopCableRoutes } from './tabletopCableRoutes';

export default function TabletopCables({ setup, trayOnly }: { setup: Setup; trayOnly: boolean }) {
  const routes = useMemo(() => tabletopCableRoutes(setup), [setup]);
  return <group name="tabletop-cable-routing">
    {routes.map(({ kind, radius, port, path, inside }) => {
      const end = inside[inside.length - 1];
      const isPower = kind === 'hub';
      return <group key={kind} name={isPower ? 'dock-dc-lead' : 'audio-interface-usb-lead'}>
        <CableTube path={trayOnly ? inside : path} radius={radius} color={isPower ? '#35373b' : '#44474e'} />
        {!trayOnly && <mesh position={[mm(port.x), mm(port.y), mm(port.z - 5)]} castShadow raycast={() => null}>
          <boxGeometry args={[mm(isPower ? 7 : 10), mm(6), mm(10)]} />
          <meshStandardMaterial color="#282a2f" />
        </mesh>}
        <mesh position={[mm(end.x), mm(end.y), mm(end.z)]} castShadow raycast={() => null}>
          <boxGeometry args={[mm(isPower ? 23 : 13), mm(isPower ? 12 : 6), mm(isPower ? 15 : 9)]} />
          <meshStandardMaterial color="#282a2f" />
        </mesh>
      </group>;
    })}
  </group>;
}
