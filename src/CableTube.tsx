import { useEffect, useMemo } from 'react';
import { Curve, TubeGeometry, Vector3 } from 'three';
import type { Point } from './setup';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mm } from './geometry';
import { cableRadius, roundedCable } from './monitorCables';

class CableCurve extends Curve<Vector3> {
  constructor(private readonly sample: Vector3[]) { super(); }

  // Keep the bend samples even when a long straight run follows a short turn.
  override getPointAt(t: number, target = new Vector3()) { return this.getPoint(t, target); }
  override getTangentAt(t: number, target = new Vector3()) { return this.getTangent(t, target); }

  override getPoint(t: number, target = new Vector3()) {
    const position = t * (this.sample.length - 1);
    const index = Math.floor(position);
    return target.copy(this.sample[index]).lerp(this.sample[Math.min(index + 1, this.sample.length - 1)], position - index);
  }
}

export function CableTube({ path, color, radius = cableRadius }: {
  path: readonly Vector3[]; color: string; radius?: number;
}) {
  const geometry = useMemo(() => {
    const points = roundedCable(path).map((point) => point.multiplyScalar(mm(1)));
    return new TubeGeometry(new CableCurve(points), points.length - 1, mm(radius), 12, false);
  }, [path, radius]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry} castShadow receiveShadow raycast={() => null}>
    <meshStandardMaterial color={color} roughness={0.56} />
  </mesh>;
}

export function CablePlug({ socket, usb = false }: { socket: Point; usb?: boolean }) {
  const body = useMemo(() => new RoundedBoxGeometry(mm(usb ? 11 : 21), mm(11),
    mm(usb ? 6 : 23), 2, mm(usb ? 1.2 : 3)), [usb]);
  useEffect(() => () => body.dispose(), [body]);
  const radius = usb ? 1.8 : 3.4;
  return <group position={socket.map(mm) as Point}>
    <mesh geometry={body} position-y={mm(5.5)} castShadow receiveShadow raycast={() => null}>
      <meshStandardMaterial color="#292b2c" roughness={0.6} />
    </mesh>
    {[0, 1, 2, 3].map(i => <mesh key={i} position-y={mm(11 + i * 1.55)} raycast={() => null}>
      <cylinderGeometry args={[mm(radius + 0.9 - i * 0.3), mm(radius + 1.2 - i * 0.3), mm(1.2), 16]} />
      <meshStandardMaterial color="#202223" roughness={0.52} />
    </mesh>)}
  </group>;
}
