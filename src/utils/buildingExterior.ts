import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { townWind } from './townWind';
import { paintedRandom, type PaintedSurface } from './stylizedTextures';

type Kit = {
  mesh: (parent: T.Group, geo: T.BufferGeometry, color: string, x: number, y: number, z: number,
    palette?: T.Group, glow?: number, layer?: 0 | 1 | 2, surface?: PaintedSurface) => T.Mesh;
};

export function archHeight(x: number, radius: number, apex: number) {
  const curve = Math.sqrt(Math.max(0, 1 - (x / radius) ** 2));
  return apex - radius * .64 * (1 - curve);
}

export function archInfill(radius: number, apex: number, top: number, depth: number) {
  const profile = new T.Shape();
  profile.moveTo(-radius, top);
  profile.lineTo(radius, top);
  for (let i = 20; i >= 0; i--) {
    const x = (i / 10 - 1) * radius;
    profile.lineTo(x, archHeight(x, radius, apex));
  }
  profile.closePath();
  return new T.ExtrudeGeometry(profile, { depth, bevelEnabled: false });
}

export function decorateFacade(face: T.Group, width: number, height: number, opening: number, apex: number,
    timber: string, stone: string, banner: string, worldX: number, worldZ: number, facing: number, kit: Kit) {
  const exterior = new T.Group();
  face.add(exterior);
  const { mesh } = kit;
  const place = (geometry: T.BufferGeometry, color: string, x: number, y: number, z: number,
    surface?: PaintedSurface, glow = 0) => mesh(exterior, geometry, color, x, y, z, face, glow, 0, surface);
  const span = opening / 2;
  const spring = apex - span * .64;
  const carvedStone = '#' + new T.Color(stone).lerp(new T.Color('#efd0a5'), .56).getHexString();
  for (let i = 0; i < 13; i++) {
    const mid = (i + .5) * Math.PI / 13;
    const a = mid - .109, b = mid + .109, extra = i === 6 ? .32 : .25;
    const shape = new T.Shape();
    shape.moveTo(Math.cos(a) * span, Math.sin(a) * span * .64);
    shape.lineTo(Math.cos(b) * span, Math.sin(b) * span * .64);
    shape.lineTo(Math.cos(b) * (span + extra), Math.sin(b) * (span * .64 + extra));
    shape.lineTo(Math.cos(a) * (span + extra), Math.sin(a) * (span * .64 + extra));
    shape.closePath();
    place(new T.ExtrudeGeometry(shape, { depth: .13, bevelEnabled: true, bevelSize: .012, bevelThickness: .016, bevelSegments: 1 }),
      i % 3 === 1 ? '#f3d6a4' : carvedStone, 0, spring, .122, 'marble');
  }

  function beam(x1: number, y1: number, x2: number, y2: number, z: number, size = .12) {
    const distance = Math.hypot(x2 - x1, y2 - y1);
    const g = new T.BoxGeometry(distance, size, size);
    place(g, timber, (x1 + x2) / 2, (y1 + y2) / 2, z, 'timber').rotation.z = Math.atan2(y2 - y1, x2 - x1);
  }

  const animations: ((time: number) => void)[] = [];
  for (const side of [-1, 1]) {
    for (let row = 0; row < 5; row++) {
      const blockHeight = (spring - .07) / 5;
      place(new T.BoxGeometry(.24 + (row === 0 ? .09 : 0), blockHeight - .026, .21),
        row % 2 ? carvedStone : '#efd3ae', side * (span + .13), .04 + (row + .5) * blockHeight, .136, 'marble');
    }
    const corner = width / 2;
    beam(side * (corner - .22), height - .16, side * (span + .51), height - .65, .155, .15);
    beam(side * (corner - .23), .43, side * (span + .48), .71, .155);
    beam(side * (corner - .22), height - .51, side * (corner - .97), height - 1.10, .175, .11);

    const bannerX = side * (corner - .58), bannerY = height - .53;
    place(new T.CylinderGeometry(.045, .045, .94, 8), '#d6a85f', bannerX, bannerY, .32, 'brass').rotation.z = Math.PI / 2;
    for (const edge of [-1, 1]) place(new T.OctahedronGeometry(.079), '#ffdd90', bannerX + edge * .49, bannerY, .32, 'brass');
    const cloth = new T.PlaneGeometry(.72, 1.68, 8, 17);
    const chart = cloth.getAttribute('uv'), vertices = cloth.getAttribute('position');
    const clothMesh = place(cloth, banner, bannerX, bannerY - .87, .326, 'cloth');
    const clothMaterial = clothMesh.material as T.MeshStandardMaterial;
    clothMaterial.side = T.DoubleSide;
    const bannerWorldX = worldX + bannerX * Math.cos(facing);
    const bannerWorldZ = worldZ - bannerX * Math.sin(facing);
    const phase = (bannerWorldX * townWind.x + bannerWorldZ * townWind.z) * townWind.waveNumber;
    const sway = (time: number) => {
      const windPhase = phase - time * townWind.speed;
      for (let i = 0; i < vertices.count; i++) {
        const u = chart.getX(i) - .5, v = 1 - chart.getY(i);
        const flutter = Math.sin(windPhase - v * 4.7 + u * 3.4) * .14 + Math.sin(time * 4.2 + u * 8) * .029;
        vertices.setXYZ(i, u * .72 + v * v * (.09 + .12 * Math.sin(windPhase)),
          .84 - 1.68 * v + Math.abs(u) * .23 * v ** 14, flutter * v ** 1.55);
      }
      vertices.needsUpdate = true;
      cloth.computeVertexNormals();
    };
    sway(0);
    cloth.computeBoundingSphere();
    clothMesh.frustumCulled = false;
    animations.push(sway);

    const lanternX = side * (span + .55), lanternY = Math.min(2.65, height - .61);
    const hook = new T.CatmullRomCurve3([
      new T.Vector3(lanternX, lanternY + .32, .10), new T.Vector3(lanternX, lanternY + .48, .32),
      new T.Vector3(lanternX, lanternY + .36, .52), new T.Vector3(lanternX, lanternY + .17, .53)
    ]);
    place(new T.TubeGeometry(hook, 10, .032, 5), timber, 0, 0, 0, 'timber');
    place(new T.CylinderGeometry(.14, .18, .31, 6), '#ffcc86', lanternX, lanternY, .53, 'glaze', .72);
    place(new T.CylinderGeometry(.055, .206, .12, 6), '#ad7043', lanternX, lanternY + .208, .53, 'brass');
    place(new T.CylinderGeometry(.183, .092, .067, 6), '#ad7043', lanternX, lanternY - .174, .53, 'brass');
    place(new T.OctahedronGeometry(.068), '#ffce73', lanternX, lanternY - .266, .53, 'brass', .15);
  }

  const random = paintedRandom(Math.round(worldX * 53 + worldZ * 207 + 34551));
  const leafParts = [[], [], []] as T.BufferGeometry[][];
  const flowers: T.BufferGeometry[] = [];
  for (const side of [-1, 1]) for (let vine = 0; vine < 3; vine++) {
    const start = side * (width / 2 - .2 - vine * .25);
    const path = new T.CatmullRomCurve3(Array.from({ length: 7 }, (_, i) => new T.Vector3(
      start + Math.sin(i * 1.3 + vine) * (.08 + i * .026), height - .14 - i * (.20 + vine * .052),
      .24 + .085 * Math.cos(i * .7 + vine)
    )));
    place(new T.TubeGeometry(path, 15, .023, 5), '#526347', 0, 0, 0, 'timber');
    for (let i = 0; i < 15; i++) {
      const p = path.getPoint(i / 15);
      const scale = .74 + random() * .48;
      const leaf = new T.SphereGeometry(.13, 6, 4);
      leaf.scale(scale * .67, scale * 1.17, .23);
      leaf.rotateZ((i % 2 ? 1 : -1) * (.58 + random() * .72));
      leaf.translate(p.x + (i % 2 ? .09 : -.09), p.y, p.z + .035);
      leafParts[i % 3].push(leaf);
      if (i % 4 === 0) {
        const blossom = new T.IcosahedronGeometry(.069, 0);
        blossom.scale(1.23, 1, .48); blossom.translate(p.x, p.y - .04, p.z + .084);
        flowers.push(blossom);
      }
    }
  }
  leafParts.forEach((parts, i) => {
    place(mergeGeometries(parts)!, ['#809650', '#4a754e', '#99ab64'][i], 0, 0, 0);
    parts.forEach(part => part.dispose());
  });
  place(mergeGeometries(flowers)!, '#eabd9a', 0, 0, 0);
  flowers.forEach(part => part.dispose());
  return { animate: (time: number) => animations.forEach(update => update(time)) };
}

type RoofStyle = { color: string; tile: string; rise?: number; tip?: number };

export function makeCurvedRoof(crown: T.Group, half: number, front: number, height: number, style: RoofStyle, kit: Kit) {
  const { mesh } = kit;
  const overhang = .68;
  const w = half + overhang, d = front + overhang;
  const rise = style.rise ?? 1.65, tip = style.tip ?? .36;
  const y = (u: number, v: number) => height + rise * Math.max(0, 1 - u) ** 1.43 + .06 +
    tip * u ** 5 + (.16 + .22 * u) * Math.abs(v) ** 6;
  function point(u: number, v: number, side: number, lift = 0) {
    return new T.Vector3(side * w * u, y(u, v) + lift, d * v);
  }
  function patch(side: number, u0: number, u1: number, v0: number, v1: number, lift: number, roll = 0, divisions = 4) {
    const p: number[] = [], uv: number[] = [], indices: number[] = [];
    for (let j = 0; j <= divisions; j++) for (let i = 0; i <= divisions; i++) {
      const u = i / divisions, v = j / divisions;
      const q = point(T.MathUtils.lerp(u0, u1, u), T.MathUtils.lerp(v0, v1, v), side,
        lift + roll * Math.sin(Math.PI * v) * (.66 + .34 * u));
      p.push(q.x, q.y, q.z); uv.push(u, v);
      if (i === divisions || j === divisions) continue;
      const a = j * (divisions + 1) + i, b = a + 1, c = a + divisions + 1, e = c + 1;
      if (side > 0) indices.push(a,c,b,b,c,e);
      else indices.push(a,b,c,b,e,c);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  }
  function trim(points: T.Vector3[], radius: number, color: string, surface: PaintedSurface) {
    mesh(crown, new T.TubeGeometry(new T.CatmullRomCurve3(points), points.length * 3, radius, 7),
      color, 0, 0, 0, crown, 0, 0, surface);
  }
  for (const end of [-1, 1]) {
    const profile = new T.Shape();
    const inset = .03;
    const z = end * (front - inset);
    profile.moveTo(-half - .18, height - .045);
    profile.lineTo(half + .18, height - .045);
    for (let i = 28; i >= 0; i--) {
      const x = (i / 14 - 1) * (half + .18);
      profile.lineTo(x, y(Math.abs(x) / w, z / d) - .043);
    }
    profile.closePath();
    mesh(crown, new T.ExtrudeGeometry(profile, { depth: .09, bevelEnabled: false }), style.color,
      0, 0, z - (end > 0 ? .09 : 0), crown, 0, 0, 'timber');

    // A lowered fascia follows the raised rake and covers the shell joint from the street.
    const fascia = new T.Shape();
    fascia.moveTo(-w, y(1, end) + .03);
    for (let i = 1; i <= 36; i++) {
      const x = (i / 18 - 1) * w;
      fascia.lineTo(x, y(Math.abs(x) / w, end) + .03);
    }
    for (let i = 36; i >= 0; i--) {
      const u = i / 18 - 1;
      fascia.lineTo(u * w, y(Math.abs(u), z / d) - .15 + .10 * Math.abs(u) ** 6);
    }
    fascia.closePath();
    mesh(crown, new T.ExtrudeGeometry(fascia, { depth: Math.abs(end * d - z) - .012, bevelEnabled: false }),
      style.color, 0, 0, end > 0 ? z + .008 : -d + .004, crown, 0, 0, 'timber');

    const inlayY = height + rise * .39;
    const inlayZ = z + end * .019;
    const emblem = mesh(crown, new T.OctahedronGeometry(.205), '#e3bb7b',
      0, inlayY, inlayZ, crown, .07, 0, 'brass');
    emblem.scale.set(.71, 1.45, .23);
    for (const side of [-1, 1]) {
      const track = [new T.Vector3(side * .22, inlayY - .08, inlayZ),
        new T.Vector3(side * .63, inlayY - .15, inlayZ),
        new T.Vector3(side * 1.13, inlayY - .12, inlayZ),
        new T.Vector3(side * 1.37, inlayY - .02, inlayZ)];
      trim(track, .022, '#b88a57', 'brass');
    }

  }

  const rows = Math.ceil(w / .42), columns = Math.ceil(d * 2 / .49);
  const tint = new T.Color(style.tile);
  const tileGroups = Array.from({ length: 5 }, () => [] as T.BufferGeometry[]);
  for (const side of [-1, 1]) {
    mesh(crown, patch(side, 0, 1, -1, 1, .02, 0, 22), style.color, 0, 0, 0, crown, 0, 0, 'glaze');
    for (let row = 0; row < rows; row++) for (let col = 0; col < columns; col++) {
      tileGroups[(row * 17 + col * 11 + (row * col) % 7) % 5].push(
        patch(side, (row + .026) / rows, (row + .967) / rows,
          -1 + (col + .026) * 2 / columns, -1 + (col + .974) * 2 / columns, .032, .079)
      );
    }
    trim(Array.from({ length: 15 }, (_, i) => point(1.002, i / 7 - 1, side, .055)),
      .073, style.color, 'timber');
    for (const end of [-1, 1]) {
      const points = Array.from({ length: 15 }, (_, i) => point(i / 14, end, side, .067));
      trim(points, .067, '#be894e', 'brass');
      trim(points.map(p => p.clone().add(new T.Vector3(0, -.105, end * -.028))), .061, style.color, 'timber');
    }
  }
  tileGroups.forEach((parts, i) => {
    const color = tint.clone().offsetHSL((i - 2) * .007, .025, (i - 2) * .033);
    mesh(crown, mergeGeometries(parts)!, '#' + color.getHexString(), 0, 0, 0, crown, 0, 0, 'glaze');
    parts.forEach(part => part.dispose());
  });
  trim(Array.from({ length: 19 }, (_, i) => point(0, i / 9 - 1, 1, .11)), .108, '#bb8852', 'brass');

  const windChimes: T.Group[] = [];
  for (const side of [-1, 1]) {
    const pos = point(0, side, 1, .16);
    mesh(crown, new T.CylinderGeometry(.064, .104, .36, 8), '#c59a59', pos.x, pos.y + .135, pos.z,
      crown, 0, 0, 'brass');
    const star = mesh(crown, new T.OctahedronGeometry(.21), '#ffe1a1', pos.x, pos.y + .48, pos.z,
      crown, .18, 0, 'brass');
    star.scale.set(.79, 1.59, .57);
    const chime = new T.Group(); chime.position.copy(pos); chime.position.y -= .04;
    crown.add(chime);
    mesh(chime, new T.CylinderGeometry(.015, .015, .24, 6), '#c39c63', 0, -.11, 0, crown, 0, 0, 'brass');
    mesh(chime, new T.CylinderGeometry(.054, .143, .22, 8, 1, true), '#e7b76d', 0, -.31, 0, crown, .09, 0, 'brass');
    mesh(chime, new T.OctahedronGeometry(.053), '#ffe4a8', 0, -.48, 0, crown, .19, 0, 'brass');
    windChimes.push(chime);
  }
  return { overhang, top: height + rise + .95, animate(time: number) {
    windChimes.forEach((chime, i) => {
      chime.rotation.x = .105 * Math.sin(time * 2.27 + i * 1.7);
      chime.rotation.z = .19 * Math.sin(time * 2.52 + i * .92);
    });
  } };
}

