import * as T from 'three';
import { createUniversalModel } from '../components/UniversalModelLoader';
import { getTerrainHeight } from './infiniteTerrain';
import { archHeight, archInfill, decorateFacade, makeCurvedRoof } from './buildingExterior';
import { paintedMaterial, type PaintedSurface } from './stylizedTextures';
import { furnish, footprints, type FurnitureBlueprint } from './buildingFurniture';

export type BuildingBlueprint = {
  name: string;
  center: [number, number];
  size: [width: number, depth: number, height: number];
  facing?: number;
  elevation?: number;
  doorWidth?: number;
  walls: { color: string; timber: string; base: string };
  roof: { color: string; tile: string; rise?: number; tip?: number };
  banner?: string;
  // Local origin at footprint center, ground at Y=0, doorway centered on +Z.
  customExteriorGlbUrl?: string;
  furniture: FurnitureBlueprint[];
};

const wallDepth = .22;
const doorHeight = 2.35;
const unitBox = new T.BoxGeometry(1, 1, 1);

type SurfaceLayer = 0 | 1 | 2;
const surfaceClearance = .015;

function surfaceOffset(layer: SurfaceLayer): T.MaterialParameters {
  return { polygonOffset: layer > 0, polygonOffsetFactor: -layer, polygonOffsetUnits: -layer };
}

export function createBuilding(blueprint: BuildingBlueprint, onDoor?: () => void) {
  const { name, center: [x, z], size: [width, depth, height], facing = 0, walls, roof } = blueprint;
  const opening = blueprint.doorWidth ?? 1.9;
  if (width <= opening + .6 || depth <= 2 || height <= doorHeight || opening < 1.2) {
    throw new RangeError('Building dimensions must leave room for its doorway and walls.');
  }
  const root = new T.Group();
  root.name = name;
  root.position.set(x, blueprint.elevation ?? getTerrainHeight(x, z), z);
  root.rotation.y = facing;
  root.updateMatrixWorld(true);
  const front = depth / 2;
  const half = width / 2;
  const local = new T.Vector3();
  const dress = new Map<T.Group, Map<string, T.MeshStandardMaterial>>();
  const animated: ((time: number, dt: number, active: number) => void)[] = [];
  const external: ReturnType<typeof createUniversalModel>[] = [];
  let disposed = false;
  const lights: [T.PointLight, number][] = [];
  const colliders: { x: number; z: number; w: number; d: number; c: number; s: number }[] = [];

  function group(parent: T.Group, x = 0, y = 0, z = 0) {
    const g = new T.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  }
  function material(palette: T.Group, color: string, glow = 0, layer: SurfaceLayer = 0, surface?: PaintedSurface) {
    if (!dress.has(palette)) dress.set(palette, new Map());
    const materials = dress.get(palette)!;
    const key = color + '/' + glow + '/' + layer + '/' + (surface ?? '');
    if (!materials.has(key)) {
      const options = { color, roughness: .86, flatShading: !surface, emissive: color,
        emissiveIntensity: glow, ...surfaceOffset(layer) };
      materials.set(key, surface ? paintedMaterial(surface, {
        ...options, roughness: surface === 'glaze' ? .62 : .87
      }) : new T.MeshStandardMaterial(options));
    }
    return materials.get(key)!;
  }
  function mesh(p: T.Group, geo: T.BufferGeometry, color: string, x: number, y: number, z: number, palette = root, glow = 0, layer: SurfaceLayer = 0, surface?: PaintedSurface) {
    const m = new T.Mesh(geo, material(palette, color, glow, layer, surface));
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    p.add(m);
    return m;
  }
  function box(p: T.Group, color: string, x: number, y: number, z: number, w: number, h: number, d: number, palette = root, glow = 0, layer: SurfaceLayer = 0, surface?: PaintedSurface) {
    const m = mesh(p, unitBox, color, x, y, z, palette, glow, layer, surface);
    m.scale.set(w, h, d);
    return m;
  }
  function collider(x: number, z: number, w: number, d: number, yaw = 0) {
    const bounds = { x, z, w: w / 2, d: d / 2, c: Math.cos(yaw), s: Math.sin(yaw) };
    colliders.push(bounds);
    return bounds;
  }
  function light(p: T.Group, color: string, power: number, x: number, y: number, z: number) {
    const l = new T.PointLight(color, 0, 6);
    l.position.set(x, y, z);
    p.add(l);
    lights.push([l, power]);
    return l;
  }

  // All geometry, fixtures, footprints and the door use the same local grid (+Z faces the street).
  const floor = group(root);
  const floorInset = .02;
  const floorWidth = width - wallDepth - 2 * floorInset;
  const floorDepth = depth - wallDepth - 2 * floorInset;
  box(floor, '#624432', 0, -.062, 0, floorWidth, .14, floorDepth, root, 0, 0, 'timber');
  const planks = Math.ceil(floorWidth / .36);
  for (let i = 0; i < planks; i++) {
    const span = floorWidth / planks;
    box(floor, ['#986746', '#a67650', '#ac7a58', '#906042'][i % 4], -floorWidth / 2 + (i + .5) * span, -.045, 0, span - .009, .13, floorDepth, root, 0, 0, 'timber');
  }

  const facade = group(root, 0, 0, front), back = group(root, 0, 0, -front);
  const left = group(root, -half), right = group(root, half);
  const crown = group(root);
  const wallGroups = [facade, back, left, right];
  const postWidth = .38;
  const postEdge = postWidth / 2;
  const beamDepth = .34;
  // One post owns each corner. Panel ends extend slightly into its solid center.
  function panel(p: T.Group, from: number, to: number, bottom = 0) {
    const length = to - from, middle = (from + to) / 2, h = height - bottom - .03;
    box(p, walls.color, middle, bottom + h / 2, 0, length, h, wallDepth, p, 0, 0, 'plaster');
    if (bottom === 0) box(p, walls.base, middle, .19, 0, length, .38, .30, p, 0, 0, 'stone');
  }
  function topBeam(p: T.Group, length: number) {
    box(p, walls.timber, 0, height - .087, 0, length - postWidth + .018, .18, beamDepth, p, 0, 0, 'timber');
  }
  for (const face of [facade, back]) {
    for (const side of [-1, 1]) {
      collider(side * half, face.position.z, postWidth, postWidth);
      box(face, walls.timber, side * half, height / 2, 0, postWidth, height + .025, postWidth, face, 0, 0, 'timber');
    }
    topBeam(face, width);
  }
  left.rotation.y = right.rotation.y = Math.PI / 2;
  const wallInset = postEdge - .012;
  panel(back, -half + wallInset, half - wallInset);
  for (const sideWall of [left, right]) {
    panel(sideWall, -front + wallInset, front - wallInset);
    topBeam(sideWall, depth);
  }
  collider(0, -front, width + wallDepth, wallDepth);
  for (const side of [-1, 1]) {
    const x = side * Math.min(half - .61, width * .28);
    box(back, walls.timber, x, height * .55, -.145, 1.02, 1.15, .14, back, 0, 1, 'timber');
    box(back, '#ffd599', x, height * .55, -.223, .79, .88, .036, back, .36, 2, 'glaze');
    box(back, walls.timber, x, height * .55, -.252, .07, .91, .07, back, 0, 2, 'timber');
    box(back, walls.timber, x, height * .55, -.247, .84, .065, .067, back, 0, 2, 'timber');
    box(back, walls.timber, x, height * .55 - .59, -.26, 1.14, .13, .32, back, 0, 1, 'timber');
  }
  const jamb = opening / 2;
  const wing = half - jamb;
  for (const side of [-1, 1]) {
    const middle = side * (jamb + wing / 2);
    collider(side * half, 0, wallDepth, depth + wallDepth);
    collider(middle, front, wing, wallDepth);
    panel(facade, side < 0 ? -half + wallInset : jamb, side < 0 ? -jamb : half - wallInset);
    if (wing > .85) {
      const win = Math.min(1.16, wing - .34);
      for (const face of [-1, 1]) {
        const frameDepth = .105;
        const frameZ = wallDepth / 2 - .012 + frameDepth / 2 + surfaceClearance;
        const frameFace = frameZ + frameDepth / 2;
        const glassFace = frameFace + .015;
        box(facade, walls.timber, middle, 1.4, frameZ * face, win, 1.03, frameDepth, facade, 0, 1, 'timber');
        box(facade, '#ffc981', middle, 1.4, (glassFace - .012) * face, win - .16, .84, .024, facade, .6, 2);
        box(facade, walls.timber, middle, 1.4, (glassFace + .016) * face, .064, .85, .040, facade, 0, 2);
        box(facade, walls.timber, middle, 1.4, (glassFace + .012) * face, win - .1, .055, .037, facade, 0, 2);
        box(facade, walls.timber, middle, .825, (frameZ + .04) * face, win + .12, .09, .26, facade, 0, 1);
      }
    }
  }
  mesh(facade, archInfill(jamb - .002, doorHeight, height - .03, wallDepth), walls.color,
    0, 0, -wallDepth / 2, facade, 0, 0, 'plaster');
  const facadeArt = decorateFacade(facade, width, height, opening, doorHeight,
    walls.timber, walls.base, blueprint.banner ?? '#af6351', x, z, facing, { mesh });
  for (const [side, section] of [[-1, left], [1, right]] as const) {
    const z = side * .17;
    for (const end of [-1, 1]) {
      const x = end * (front - .94);
      box(section, walls.timber, x, height * .51, z, .16, height - .51, .14, section, 0, 0, 'timber');
      box(section, walls.timber, x - end * .52, height - .56, z, 1.39, .115, .14,
        section, 0, 0, 'timber').rotation.z = end * .59;
    }
    box(section, walls.timber, 0, height - .61, z, depth - .43, .135, .14, section, 0, 0, 'timber');
  }
  const thresholdEnd = front + .61;
  const thresholdStart = floorDepth / 2 - .015;
  box(root, walls.base, 0, -.043, (thresholdStart + thresholdEnd) / 2,
    opening + .24, .11, thresholdEnd - thresholdStart, root, 0, 0, 'marble');

  const hingeInset = .085;
  const leafWidth = jamb - hingeInset - .022;
  const doors = [-1, 1].map(side => {
    const hinge = group(facade, side * (jamb - hingeInset), 0, -.02);
    hinge.name = side < 0 ? 'Left door' : 'Right door';
    const hingeX = side * (jamb - hingeInset);
    for (let i = 0; i < 6; i++) {
      const step = leafWidth / 6;
      const x1 = -side * (i * step + .005);
      const x2 = -side * ((i + 1) * step - .005);
      const plank = new T.Shape();
      plank.moveTo(x1, .026); plank.lineTo(x2, .026);
      for (let j = 5; j >= 0; j--) {
        const x = T.MathUtils.lerp(x1, x2, j / 5);
        plank.lineTo(x, archHeight(hingeX + x, jamb, doorHeight) - .042);
      }
      plank.closePath();
      mesh(hinge, new T.ExtrudeGeometry(plank, { depth: .083, bevelEnabled: false }),
        i % 2 ? '#995b40' : '#b07851', 0, 0, -.0415, facade, 0, 0, 'timber');
    }
    for (const y of [.43, 1.78]) {
      box(hinge, '#644330', -side * leafWidth / 2, y, 0, leafWidth, .12, .146, facade, 0, 0, 'timber');
      box(hinge, '#494551', -.09 * side, y, .086, .23, .085, .034, facade);
    }
    for (const face of [-1, 1]) {
      mesh(hinge, new T.TorusGeometry(.073, .018, 5, 12), '#e8b76c', -side * (leafWidth - .16), 1.12, face * .09, facade);
    }
    return { hinge, side };
  });

  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 108;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#4b332a'; ctx.fillRect(0, 0, 512, 108);
  ctx.strokeStyle = '#e2b878'; ctx.lineWidth = 5; ctx.strokeRect(7, 7, 498, 94);
  ctx.fillStyle = '#fff0cd'; ctx.font = '600 65px "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(name, 256, 56, 460);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const signMaterial = new T.MeshBasicMaterial({ map, ...surfaceOffset(2) });
  const sign = new T.Mesh(new T.PlaneGeometry(opening + .35, .47), signMaterial);
  const signY = doorHeight + Math.min(.59, (height - doorHeight) * .67);
  const signFace = wallDepth / 2 + .065;
  box(facade, walls.timber, 0, signY, signFace - .035, opening + .39, .49, .07, facade, 0, 1, 'timber');
  sign.position.set(0, signY, signFace + surfaceClearance);
  facade.add(sign);
  const roofArt = makeCurvedRoof(crown, half, front, height, roof, { mesh });

  const exteriorModel = blueprint.customExteriorGlbUrl && createUniversalModel({
    url: blueprint.customExteriorGlbUrl, position: [0, 0], autoGround: false
  });
  const exteriorMaterials = new Map<T.Material, {
    opacity: number; transparent: boolean; depthWrite: boolean;
  }>();
  const externalDoors = group(root, 0, 0, front);
  if (exteriorModel) {
    const shell = exteriorModel.root;
    shell.name = 'External shell';
    shell.visible = false;
    root.add(shell);
    void exteriorModel.ready.then(loaded => {
      if (disposed || !loaded) return;
      const pieces: { mesh: T.Mesh; cutaway: boolean }[] = [];
      shell.traverse(object => {
        if (!(object instanceof T.Mesh)) return;
        let part: T.Object3D | null = object;
        let cutaway = false;
        while (part && part !== shell) {
          cutaway ||= /roof|gable|facade|front|awning|屋顶|正面/i.test(part.name);
          part = part.parent;
        }
        pieces.push({ mesh: object, cutaway });
      });
      if (!pieces.length) return;
      const namedSections = pieces.some(piece => piece.cutaway);
      const cutMaterials = new Map<T.Material, T.Material>();
      for (const { mesh, cutaway } of pieces) {
        if (namedSections && !cutaway) continue;
        function cutMaterial(source: T.Material) {
          let material = cutMaterials.get(source);
          if (!material) {
            material = source.clone();
            cutMaterials.set(source, material);
            exteriorMaterials.set(material, {
              opacity: source.opacity, transparent: source.transparent, depthWrite: source.depthWrite
            });
          }
          return material;
        }
        mesh.material = Array.isArray(mesh.material) ? mesh.material.map(cutMaterial) : cutMaterial(mesh.material);
      }
      // Materials replaced on every mesh no longer belong to the model loader's tree.
      const retained = new Set<T.Material>();
      for (const { mesh } of pieces) for (const m of [mesh.material].flat()) retained.add(m);
      cutMaterials.forEach((_clone, source) => { if (!retained.has(source)) source.dispose(); });
      for (const { hinge } of doors) externalDoors.add(hinge);
      wallGroups.forEach(wall => { wall.visible = false; });
      crown.visible = false;
      shell.visible = true;
    });
  }

  const fixtures = new Map<string, ReturnType<typeof furnish>>();
  const interior = group(root);
  interior.visible = false;
  interior.add(floor);
  for (const item of blueprint.furniture) {
    const fixture = group(interior, item.at[0], .021 + (item.kind === 'rug' ? surfaceClearance : 0), item.at[1]);
    const yaw = item.yaw ?? 0;
    const scale = item.scale ?? 1;
    fixture.rotation.y = yaw;
    fixture.scale.setScalar(scale);
    const decor = item.model ? group(fixture) : fixture;
    const handle = furnish(item, decor, { box, mesh, group, light, animated });
    if (item.id) fixtures.set(item.id, handle);
    const footprint = item.footprint ?? (item.kind ? footprints[item.kind] : undefined);
    const placeholder = footprint && collider(item.at[0], item.at[1], footprint[0] * scale, footprint[1] * scale, yaw);
    if (item.model) {
      // The loader owns GLB normalization, animation and its failure fallback.
      const model = createUniversalModel({ url: item.model, position: item.at });
      model.root.position.set(0, 0, 0);
      model.root.visible = !item.kind;
      fixture.add(model.root);
      void model.ready.then(loaded => {
        if (disposed || !loaded) return;
        model.root.visible = true;
        decor.visible = false;
        if (item.footprint) return;
        const bounds = new T.Box3();
        // Measure in the fixture's grid so world yaw doesn't inflate the footprint.
        model.root.updateWorldMatrix(true, true);
        const inverse = fixture.matrixWorld.clone().invert();
        const point = new T.Vector3();
        model.root.traverse(object => {
          if (!(object instanceof T.Mesh)) return;
          const vertices = object.geometry.getAttribute('position');
          const matrix = new T.Matrix4().multiplyMatrices(inverse, object.matrixWorld);
          for (let i = 0; i < vertices.count; i++) bounds.expandByPoint(point.fromBufferAttribute(vertices, i).applyMatrix4(matrix));
        });
        if (bounds.isEmpty()) return;
        const c = bounds.getCenter(point).multiplyScalar(scale).applyAxisAngle(T.Object3D.DEFAULT_UP, yaw);
        const size = bounds.getSize(new T.Vector3()).multiplyScalar(scale);
        if (placeholder) colliders.splice(colliders.indexOf(placeholder), 1);
        collider(item.at[0] + c.x, item.at[1] + c.z, size.x, size.z, yaw);
      });
      external.push(model);
    }
  }

  const chandelier = group(interior, 0, height - .57, .3);
  mesh(chandelier, new T.TorusGeometry(.41, .041, 6, 18), '#70503a', 0, 0, 0).rotation.x = Math.PI / 2;
  box(chandelier, '#735441', 0, .28, 0, .035, .66, .035);
  for (let i = 0; i < 5; i++) {
    const a = i * Math.PI * .4;
    box(chandelier, '#fff0bc', .4 * Math.sin(a), .082, .4 * Math.cos(a), .07, .17, .07, root, .85);
  }
  light(chandelier, '#ffd397', 24, 0, -.3, 0);

  // Keep sections independent for wall fade and door animation. Instance colors
  // let ordinary wood, stone and trim share one draw per depth layer.
  for (const section of [crown, ...wallGroups, ...doors.map(door => door.hinge),
    ...interior.children.filter(section => section instanceof T.Group)]) {
    const batches = new Map<T.Material | number, T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>[]>();
    for (const piece of section.children) {
      if (!(piece instanceof T.Mesh) || piece.geometry !== unitBox) continue;
      const material = piece.material as T.MeshStandardMaterial;
      const key = !material.map && material.emissiveIntensity === 0 ? material.polygonOffsetFactor : material;
      const meshes = batches.get(key) ?? [];
      meshes.push(piece);
      batches.set(key, meshes);
    }
    for (const [key, meshes] of batches) {
      if (meshes.length < 2) continue;
      const source = meshes[0].material;
      const palette = wallGroups.find(wall => wall === section || wall === section.parent)
        ?? (section === crown ? crown : root);
      const material = typeof key === 'number' ? materialForInstances(palette, source) : source;
      const batch = new T.InstancedMesh(unitBox, material, meshes.length);
      batch.castShadow = batch.receiveShadow = true;
      meshes.forEach((piece, i) => {
        piece.updateMatrix();
        batch.setMatrixAt(i, piece.matrix);
        if (typeof key === 'number') batch.setColorAt(i, piece.material.color);
        piece.removeFromParent();
      });
      section.add(batch);
    }
  }

  function materialForInstances(palette: T.Group, source: T.MeshStandardMaterial) {
    const layer = -source.polygonOffsetFactor as SurfaceLayer;
    return material(palette, '#ffffff', 0, layer);
  }

  let opened = false, swing = 0, ambient = 0;
  const c = Math.cos(facing), s = Math.sin(facing);
  function toLocal(p: T.Vector3) {
    const dx = p.x - x, dz = p.z - z;
    return local.set(dx * c - dz * s, p.y - root.position.y, dx * s + dz * c);
  }
  function world(lx: number, lz: number, y = 0) {
    return new T.Vector3(x + c * lx + s * lz, root.position.y + y, z - s * lx + c * lz);
  }
  function contains(p: T.Vector3) {
    const point = toLocal(p);
    return Math.abs(point.x) < half && Math.abs(point.z) < front;
  }
  function blocked(wx: number, wz: number, radius: number) {
    const dx = wx - x, dz = wz - z;
    const lx = dx * c - dz * s, lz = dx * s + dz * c;
    for (const b of colliders) {
      const ox = lx - b.x, oz = lz - b.z;
      const px = Math.max(0, Math.abs(ox * b.c - oz * b.s) - b.w);
      const pz = Math.max(0, Math.abs(ox * b.s + oz * b.c) - b.d);
      if (px * px + pz * pz < radius * radius) return true;
    }
    return false;
  }
  function fade(material: T.Material, goal: number, dt: number) {
    const opacity = T.MathUtils.damp(material.opacity, goal, 10, dt);
    material.opacity = opacity > .997 ? 1 : opacity;
    const transparent = material.opacity < 1;
    if (material.transparent !== transparent) {
      material.transparent = transparent;
      material.depthWrite = !transparent;
      material.needsUpdate = true;
    }
  }
  return {
    root, width, depth, front, height, fixtures, world, contains, blocked, toLocal,
    get interiorVisible() { return interior.visible; },
    cameraBounds: new T.Box3(new T.Vector3(-half - roofArt.overhang, 0, -front - roofArt.overhang),
      new T.Vector3(half + roofArt.overhang, roofArt.top, front + roofArt.overhang)),
    door: world(0, front),
    arrival: world(0, front + .76),
    catWaypoint(cat: T.Vector3, hero: T.Vector3) {
      const a = contains(cat), b = contains(hero);
      if (a === b) return;
      const p = toLocal(cat);
      return Math.abs(p.x) > .45 || (!a && p.z < front)
        ? world(0, front + (a ? -.65 : 1.03))
        : world(0, front + (a ? .67 : -.67));
    },
    update(time: number, dt: number, hero: T.Vector3, camera: T.Vector3, cat?: T.Vector3) {
      const nearDoor = (p: T.Vector3) => {
        const point = toLocal(p);
        return Math.abs(point.x) < opening / 2 + .62 && Math.abs(point.z - front) < (opened ? 2.48 : 2.12);
      };
      const request = nearDoor(hero);
      const next = request || (opened && !!cat && nearDoor(cat) && Math.abs(toLocal(cat).z - front) < .9);
      if (next !== opened) { opened = next; onDoor?.(); }
      swing = T.MathUtils.damp(swing, opened ? 1.71 : 0, 11, dt);
      doors.forEach(({ hinge, side }) => { hinge.rotation.y = -side * swing; });
      const inside = contains(hero);
      const point = toLocal(hero);
      interior.visible = inside || opened || (Math.abs(point.x) < half + 1.2 &&
        point.z >= front && point.z < front + 2.8);
      const eye = toLocal(camera);
      const cut = [true, eye.z < -front, eye.x < -half, eye.x > half];
      wallGroups.forEach((wall, i) => {
        const materials = dress.get(wall)!;
        materials.forEach(m => fade(m, inside && cut[i] ? .08 : 1, dt));
        wall.traverse(object => {
          if (object instanceof T.Mesh && object !== sign) object.castShadow = !(inside && cut[i]);
        });
      });
      fade(signMaterial, inside ? .08 : 1, dt);
      dress.get(crown)!.forEach(m => fade(m, inside ? .08 : 1, dt));
      crown.traverse(object => { if (object instanceof T.Mesh) object.castShadow = !inside; });
      if (exteriorModel && exteriorModel.root.visible) {
        for (const [m, original] of exteriorMaterials) {
          const target = original.opacity * (inside ? .08 : 1);
          const opacity = T.MathUtils.damp(m.opacity, target, 10, dt);
          m.opacity = Math.abs(opacity - target) < .002 ? target : opacity;
          const fading = m.opacity < original.opacity;
          const transparent = original.transparent || fading;
          if (m.transparent !== transparent) {
            m.transparent = transparent;
            m.needsUpdate = true;
          }
          m.depthWrite = original.depthWrite && !fading;
        }
        exteriorModel.root.traverse(object => {
          if (object instanceof T.Mesh) object.castShadow = ![object.material].flat().some(m =>
            inside && exteriorMaterials.has(m));
        });
        exteriorModel.update(dt);
      } else if (Math.hypot(hero.x - x, hero.z - z) < 43) {
        facadeArt.animate(time);
        roofArt.animate(time);
      }
      ambient = T.MathUtils.damp(ambient, inside ? 1 : 0, 6, dt);
      lights.forEach(([source, power]) => { source.intensity = power * ambient; });
      if (interior.visible) {
        animated.forEach(update => update(time, dt, ambient));
        external.forEach(model => model.update(dt));
      }
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      external.forEach(model => model.dispose());
      if (exteriorModel) exteriorModel.dispose();
      const geometries = new Set<T.BufferGeometry>();
      root.traverse(object => {
        if (object instanceof T.InstancedMesh) object.dispose();
        if (object instanceof T.Mesh && object.geometry !== unitBox) geometries.add(object.geometry);
      });
      geometries.forEach(geometry => geometry.dispose());
      dress.forEach(palette => palette.forEach(m => m.dispose()));
      signMaterial.dispose();
      map.dispose();
      root.removeFromParent();
    }
  };
}

export type Building = ReturnType<typeof createBuilding>;

// Resolve short X/Z steps independently so actors slide along walls and cannot tunnel.
export function constrainBuildings(buildings: readonly Building[], position: T.Vector3, previous: T.Vector3, radius: number) {
  const dx = position.x - previous.x, dz = position.z - previous.z;
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .09));
  let { x, z } = previous;
  for (let i = 0; i < steps; i++) {
    const nx = x + dx / steps, nz = z + dz / steps;
    if (!buildings.some(building => building.blocked(nx, z, radius))) x = nx;
    if (!buildings.some(building => building.blocked(x, nz, radius))) z = nz;
  }
  position.x = x;
  position.z = z;
}
