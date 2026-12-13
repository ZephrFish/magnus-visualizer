import { useEffect, useMemo } from 'react';
import { Curve, TubeGeometry, Vector3 } from 'three';
import { mm } from './geometry';
import { cableRadius, roundedCable } from './monitorCables';

class CableCurve extends Curve<Vector3> {
  constructor(private readonly sample: Vector3[]) { super(); }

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
    return new TubeGeometry(new CableCurve(points), Math.min(220, points.length * 3), mm(radius), 7, false);
  }, [path, radius]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry} receiveShadow raycast={() => null}>
    <meshStandardMaterial color={color} roughness={0.82} />
  </mesh>;
}
