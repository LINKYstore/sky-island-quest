import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paintedMaterial, paintedRandom } from './stylizedTextures';

type Point = { x: number; z: number };

function clip(poly: Point[], nx: number, nz: number, offset: number) {
  const out: Point[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const da = a.x * nx + a.z * nz - offset;
    const db = b.x * nx + b.z * nz - offset;
    if (da <= 0) out.push(a);
    if ((da <= 0) !== (db <= 0)) {
      const t = da / (da - db);
      out.push({ x: T.MathUtils.lerp(a.x, b.x, t), z: T.MathUtils.lerp(a.z, b.z, t) });
    }
  }
  return out;
}

function pavingGeometry(poly: Point[], center: Point, y: number) {
  const p: number[] = [center.x, y, center.z], uv: number[] = [.5, .5], index: number[] = [];
  for (const [scale, h] of [[.90, y], [.963, y - .024], [.963, -.055]]) {
    for (const q of poly) {
      const x = (q.x - center.x) * scale, z = (q.z - center.z) * scale;
      p.push(center.x + x, h, center.z + z); uv.push(x * .74 + .5, z * .74 + .5);
    }
  }
  for (let i = 0; i < poly.length; i++) {
    const a = 1 + i, b = 1 + (i + 1) % poly.length;
    index.push(0, b, a);
    for (const layer of [0, 1]) {
      const l = a + layer * poly.length, r = b + layer * poly.length;
      index.push(l, r, r + poly.length, l, r + poly.length, l + poly.length);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

export function makeAltarPlaza(avoid: (x: number, z: number, margin: number) => boolean) {
  const plaza = new T.Group();
  plaza.name = '云石星纹广场';
  const rand = paintedRandom(20458), radius = 6.65;
  const grout = paintedMaterial('moss', { color: '#7b805e', bumpScale: .031 });
  const slab = paintedMaterial('stone', { color: '#ddd4b3' });
  const gold = paintedMaterial('brass', { color: '#e3bb6c', emissive: '#bd8a3e', emissiveIntensity: .16, metalness: .24 });
  function part(geometry: T.BufferGeometry, material: T.Material, y: number) {
    const mesh = new T.Mesh(geometry, material);
    mesh.position.y = y;
    mesh.receiveShadow = true;
    plaza.add(mesh);
    return mesh;
  }
  part(new T.CylinderGeometry(radius - .02, radius - .05, .105, 80), grout, -.05);
  part(new T.CylinderGeometry(radius + .09, radius + .12, .11, 80), slab, -.137);
  const border = Array.from({ length: 72 }, (_, i) => {
    const a = i * Math.PI * 2 / 72;
    return { x: Math.cos(a) * radius, z: Math.sin(a) * radius };
  });
  const seeds: Point[] = [];
  for (let row = -8; row <= 8; row++) for (let col = -8; col <= 8; col++) {
    const x = 1.03 * (col + (row % 2) * .49) + (rand() - .5) * .44;
    const z = row * .83 + (rand() - .5) * .38;
    if (Math.hypot(x, z) < radius + .69) seeds.push({ x, z });
  }
  const groups = ['#e0d5ba', '#eae0c9', '#d7d5bd', '#d6c4ac', '#eee5d2', '#c6cbb2'].map(color => ({
    material: paintedMaterial('marble', { color }), geometries: [] as T.BufferGeometry[]
  }));
  for (const a of seeds) {
    let cell = border;
    for (const b of seeds) {
      const dx = b.x - a.x, dz = b.z - a.z;
      if (a === b || dx * dx + dz * dz > 9) continue;
      cell = clip(cell, dx, dz, (b.x ** 2 + b.z ** 2 - a.x ** 2 - a.z ** 2) / 2);
      if (!cell.length) break;
    }
    if (cell.length < 3) continue;
    const center = cell.reduce((sum, p) => ({ x: sum.x + p.x / cell.length, z: sum.z + p.z / cell.length }), { x: 0, z: 0 });
    if (avoid(center.x, center.z, .24)) continue;
    groups[Math.floor(rand() * groups.length)].geometries.push(pavingGeometry(cell, center, .034 + rand() * .022));
  }
  groups.forEach(({ material, geometries }) => {
    if (!geometries.length) return;
    part(mergeGeometries(geometries)!, material, 0);
    geometries.forEach(g => g.dispose());
  });

  const inlay: T.BufferGeometry[] = [];
  const baseY = .062;
  function strip(inner: number, outer: number, start: number, width: number, segments: number) {
    const ring = new T.RingGeometry(inner, outer, segments, 1, start, width);
    ring.rotateX(-Math.PI / 2); ring.translate(0, baseY, 0);
    inlay.push(ring);
  }
  strip(2.31, 2.36, 0, Math.PI * 2, 96);
  strip(2.46, 2.485, 0, Math.PI * 2, 96);
  strip(5.72, 5.753, 0, Math.PI * 2, 120);
  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4;
    strip(5.87, 5.924, angle + .069, Math.PI / 4 - .138, 14);
    const star = new T.Shape();
    const big = i % 2 === 0;
    star.moveTo(0, 2.52); star.lineTo(big ? .247 : .175, 3.27); star.lineTo(0, big ? 4.95 : 4.12);
    star.lineTo(big ? -.247 : -.175, 3.27); star.closePath();
    const needle = new T.ShapeGeometry(star);
    needle.rotateX(-Math.PI / 2); needle.rotateY(angle);
    needle.translate(0, baseY + .003, 0);
    inlay.push(needle);
    for (const distance of [5.18, 6.16]) {
      const star = new T.CircleGeometry(distance > 6 ? .142 : .097, 4);
      star.rotateZ(Math.PI / 4); star.rotateX(-Math.PI / 2); star.rotateY(angle);
      star.translate(Math.sin(angle) * distance, baseY + .003, Math.cos(angle) * distance);
      inlay.push(star);
    }
  }
  const shapes = inlay.map(g => g.index ? g.toNonIndexed() : g.clone());
  part(mergeGeometries(shapes)!, gold, 0);
  [...inlay, ...shapes].forEach(g => g.dispose());
  return { root: plaza, inSeam(x: number, z: number) {
    let nearest: Point | undefined, second: Point | undefined;
    let firstDistance = Infinity, secondDistance = Infinity;
    for (const p of seeds) {
      if (Math.abs(p.x - x) > 1.8 || Math.abs(p.z - z) > 1.8) continue;
      const d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d < firstDistance) {
        second = nearest; secondDistance = firstDistance;
        nearest = p; firstDistance = d;
      } else if (d < secondDistance) {
        second = p; secondDistance = d;
      }
    }
    return !!nearest && !!second && (secondDistance - firstDistance) <
      .076 * Math.hypot(nearest.x - second.x, nearest.z - second.z);
  } };

}
