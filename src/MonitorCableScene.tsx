import { ergoArchScreenIndex } from './ergoArch';
import { Vector3 } from 'three';
import { screenRig } from './monitors';
import { useMemo } from 'react';
import { CableTube } from './CableTube';
import { CableAnchor } from './CableKitScene';
import { mm } from './geometry';
import { monitorCableRoute } from './monitorCables';
import { powerStripGeometry } from './powerStrip';
import type { Finish } from './catalog';
import type { Setup } from './setup';

function Cable({ route, trayOnly, kitFinish }: {
  route: NonNullable<ReturnType<typeof monitorCableRoute>>; trayOnly: boolean; kitFinish?: Finish;
}) {
  const plug = route.plug.clone().lerp(route.socket, 0.5).multiplyScalar(mm(1)).toArray();
  const { x, y, z, order } = route.rotation;
  const socket = route.stripSocket;
  return <group>
    {!trayOnly && route.anchor && kitFinish && <CableAnchor at={route.anchor} finish={kitFinish} />}
    <CableTube path={trayOnly ? route.trayPoints : route.points} color="#47665f" />
    {socket && <mesh position={[mm(socket[0]), mm(socket[1] + 5.5), mm(socket[2])]} raycast={() => null}>
      <boxGeometry args={[mm(20), mm(11), mm(23)]} />
      <meshStandardMaterial color="#293433" roughness={0.76} />
    </mesh>}
    {!trayOnly && <mesh position={plug} rotation={[x, y, z, order]} raycast={() => null}>
      <boxGeometry args={[mm(16), mm(8), mm(11)]} />
      <meshStandardMaterial color="#293433" roughness={0.76} metalness={0.18} />
    </mesh>}
  </group>;
}

export default function MonitorCableScene({ setup, trayOnly, hideDisplays }: {
  setup: Setup; trayOnly: boolean; hideDisplays: boolean;
}) {
  const { deskId, monitors, riser, powerStrip, cableKit, finish } = setup;
  const kitFinish = cableKit === 'auto' ? finish : cableKit;
  const routes = useMemo(() => {
    const strip = powerStrip ? powerStripGeometry(deskId) : undefined;
    return monitors.screens.map((_, index) => monitorCableRoute(monitors, index, deskId, riser, strip, !!cableKit));
  }, [deskId, monitors, riser, powerStrip, cableKit]);
  const lightIndex = setup.ergoArch
    ? ergoArchScreenIndex(monitors.screens, monitors.screens.map((_, index) => screenRig(monitors, index, deskId, riser)))
    : -1;
  const lightRoute = lightIndex >= 0 ? monitorCableRoute(monitors, lightIndex, deskId, riser) : undefined;
  const lightRig = lightRoute ? screenRig(monitors, lightIndex, deskId, riser) : undefined;
  const lightPath = lightRoute && lightRig && [
    ...(!trayOnly && !hideDisplays ? [
      new Vector3(12, -15, -19).applyEuler(lightRoute.rotation).add(new Vector3(...lightRig.vesa)),
      ...lightRoute.points.slice(3, -lightRoute.trayPoints.length),
    ] : []),
    ...lightRoute.trayPoints,
  ].map((point) => point.clone().add(new Vector3(4, 0, 0)));
  if (lightPath && !trayOnly && !hideDisplays) lightPath[0].x -= 4;
  return <group name="monitor-cable-routing">
    {lightPath && <CableTube path={lightPath} radius={1.45} color="#252729" />}
    {routes.map((route, index) => route && <Cable key={index} route={route} kitFinish={kitFinish} trayOnly={trayOnly || hideDisplays} />)}
  </group>;
}
