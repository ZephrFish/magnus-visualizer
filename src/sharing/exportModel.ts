import { originalMaterial } from '../accessoryHover';
import { wallpaperName } from '../monitorWallpaper';
import {
  AdditiveBlending,
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  ShaderMaterial,
  type Material,
  type Object3D,
} from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { OBJExporter } from 'three/addons/exporters/OBJExporter.js';
import { STLExporter } from 'three/addons/exporters/STLExporter.js';
import { strToU8, zipSync } from 'fflate';

export type ModelFormat = 'glb' | 'obj' | 'stl';

// Export a snapshot without reparenting the live scene or serializing UI helpers.
export function modelSnapshot(root: Object3D) {
  const group = new Group();
  group.name = 'MAGNUS';
  const materials = new Map<Material, Material>();
  function surface(source: Material) {
    const cached = materials.get(source);
    if (cached) return cached;
    // Approximate custom glass shaders with a portable material.
    const mat =
      source instanceof ShaderMaterial
        ? source.transparent
          ? new MeshStandardMaterial({
              color: 0x7092af,
              transparent: true,
              opacity: source.uniforms.smoke?.value ?? 0.22,
              roughness: 0.1,
            })
          : new MeshBasicMaterial({ color: 0x194675 })
        : source.clone();
    mat.name = 'material_' + materials.size;
    materials.set(source, mat);
    return mat;
  }
  root.updateWorldMatrix(true, true);
  root.traverseVisible((node) => {
    if (!(node instanceof Mesh) || node.userData.dragHandle) return;
    const source = originalMaterial(node.material);
    if (!source.visible || source.opacity === 0 || source.blending === AdditiveBlending) return;
    let owner: Object3D = node;
    while (!owner.name && owner.parent && owner !== root) owner = owner.parent;
    const count = node instanceof InstancedMesh ? node.count : 1;
    for (let i = 0; i < count; i++) {
      const mesh = new Mesh(node.geometry, surface(source));
      mesh.name = (owner.name || 'part') + '_' + group.children.length;
      mesh.matrixAutoUpdate = false;
      mesh.matrix.copy(node.matrixWorld);
      if (node instanceof InstancedMesh) {
        const matrix = new Matrix4();
        node.getMatrixAt(i, matrix);
        mesh.matrix.multiply(matrix);
        if (node.instanceColor) {
          const color = new Color();
          node.getColorAt(i, color);
          const tinted = mesh.material.clone() as MeshStandardMaterial;
          tinted.color.multiply(color);
          tinted.name += '_' + i;
          mesh.material = tinted;
        }
      }
      group.add(mesh);
    }
  });
  group.updateMatrixWorld(true);
  return group;
}

export async function downloadModel(root: Group, format: ModelFormat, filename: string) {
  const model = modelSnapshot(root);
  let blob: Blob;
  if (format === 'glb') {
    const data = await new GLTFExporter().parseAsync(model, { binary: true, maxTextureSize: 2048 });
    if (!(data instanceof ArrayBuffer)) throw new Error('Missing binary model');
    blob = new Blob([data], { type: 'model/gltf-binary' });
  } else if (format === 'stl') {
    model.scale.setScalar(1000);
    model.rotation.x = Math.PI / 2;
    model.updateMatrixWorld(true);
    const data = new STLExporter().parse(model, { binary: true });
    blob = new Blob([data.buffer as ArrayBuffer], { type: 'model/stl' });
  } else {
    const mtl = new Map<string, string>();
    for (const part of model.children) {
      const mat = (part as Mesh).material as MeshStandardMaterial;
      // OBJ only carries solid colors, so keep the blue screen fallback.
      const color = mat instanceof MeshBasicMaterial && mat.map?.name === wallpaperName
        ? new Color(0x194675).convertLinearToSRGB()
        : mat.color?.clone().convertLinearToSRGB() ?? new Color(0xffffff);
      mtl.set(
        mat.name,
        ['newmtl ' + mat.name, 'Kd ' + color.toArray().join(' '), 'd ' + mat.opacity, ''].join('\n'),
      );
    }
    const obj = 'mtllib ' + filename + '.mtl\n' + new OBJExporter().parse(model);
    const zip = zipSync(
      {
        [filename + '.obj']: strToU8(obj),
        [filename + '.mtl']: strToU8([...mtl.values()].join('\n')),
      },
      { level: 1 },
    );
    blob = new Blob([zip as Uint8Array<ArrayBuffer>], { type: 'application/zip' });
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename + (format === 'obj' ? '-obj.zip' : '.' + format);
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 60000);
}
