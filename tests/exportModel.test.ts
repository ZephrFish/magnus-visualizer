import { highlightAccessory } from '../src/accessoryHover';
import { expect, test } from 'vitest';
import { BoxGeometry, Color, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Vector3 } from 'three';
import { monitorWallpaper } from '../src/monitorWallpaper';
import { modelSnapshot } from '../src/sharing/exportModel';

test('downloads retain world transforms and instanced keys while omitting hidden helpers', () => {
  const desk = new Group();
  desk.position.y = 0.74;
  const keys = new InstancedMesh(new BoxGeometry(), new MeshStandardMaterial(), 2);
  keys.setMatrixAt(0, new Matrix4().makeTranslation(-0.01, 0, 0));
  keys.setMatrixAt(1, new Matrix4().makeTranslation(0.01, 0, 0));
  keys.setColorAt(0, new Color('red'));
  keys.setColorAt(1, new Color('blue'));
  const handle = new Mesh();
  handle.userData.dragHandle = true;
  const hidden = new Mesh();
  hidden.visible = false;
  desk.add(keys, handle, hidden);
  const model = modelSnapshot(desk);
  expect(model.children).toHaveLength(2);
  expect(model.children[1].getWorldPosition(new Vector3()).toArray()).toEqual([expect.closeTo(0.01), 0.74, 0]);
  expect((model.children[0] as Mesh).material).toMatchObject({ color: new Color('red') });
  expect(keys.parent).toBe(desk);
  expect(keys.material.color.getHex()).toBe(0xffffff);
});

test('monitor snapshots share an unlit sRGB texture with the bright crest above the left quarter', () => {
  const group = new Group();
  const map = monitorWallpaper();
  group.add(new Mesh(new BoxGeometry(), new MeshBasicMaterial({ map, toneMapped: false })));
  const display = modelSnapshot(group).children[0] as Mesh<BoxGeometry, MeshBasicMaterial>;
  expect(display.material.isMeshBasicMaterial).toBe(true);
  expect(display.material.map).toBe(monitorWallpaper());
  expect(map.colorSpace).toBe('srgb');
  const { width, height, data } = map.image;
  if (!data) throw new Error('Expected monitor wallpaper pixel data');
  const pixels = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  const red = (v: number) => pixels[4 * (Math.floor(v * height) * width + width / 4)];
  expect(red(0.68)).toBeGreaterThan(150);
  expect(red(0.32)).toBeLessThan(80);
});

test('hover tints only the accessory and leaves exports and shared materials unchanged', () => {
  const root = new Group();
  const material = new MeshStandardMaterial({ color: '#282828' });
  const part = new Mesh(new BoxGeometry(), material);
  const other = new Mesh(part.geometry, material);
  root.add(part, other);
  const clear = highlightAccessory(part);
  expect(part.material.color.equals(material.color)).toBe(false);
  expect(other.material).toBe(material);
  expect((modelSnapshot(root).children[0] as Mesh<BoxGeometry, MeshStandardMaterial>).material.color).toEqual(material.color);
  clear();
  expect(part.material).toBe(material);
});
