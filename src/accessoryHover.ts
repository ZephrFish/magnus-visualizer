import { Color, Mesh, type Material, type Object3D } from 'three';

const originals = new WeakMap<Material, Material>();
const tint = new Color('#83ad9e');

// Hover is UI state. Keep it out of downloads, even during keyboard-triggered exports.
export function originalMaterial(material: Material) {
  return originals.get(material) ?? material;
}

export function highlightAccessory(part: Object3D) {
  const copies = new Map<Material, Material>();
  const restore: Array<() => void> = [];

  function highlight(source: Material) {
    if (!source.visible || source.opacity === 0 || !('color' in source) || !(source.color instanceof Color)) {
      return source;
    }
    const existing = copies.get(source);
    if (existing) return existing;
    const copy = source.clone();
    if ('color' in copy && copy.color instanceof Color) copy.color.lerp(tint, 0.45);
    copies.set(source, copy);
    originals.set(copy, source);
    return copy;
  }

  part.traverseVisible(node => {
    if (!(node instanceof Mesh) || node.userData.dragHandle) return;
    const source = node.material;
    const tinted = Array.isArray(source) ? source.map(highlight) : highlight(source);
    node.material = tinted;
    restore.push(() => {
      if (node.material === tinted) node.material = source;
    });
  });

  return () => {
    restore.forEach(reset => reset());
    copies.forEach(copy => copy.dispose());
  };
}
