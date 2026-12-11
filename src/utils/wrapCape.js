import * as T from 'three';

const segments = 40, rows = 23, sectors = 64;
const turn = 2 * Math.PI;
const collar = .064, length = .49;
const sectorAngle = turn / sectors;

export function makeWrapCape(mount, rig, {color, hem, trim}) {
  const geometry = new T.PlaneGeometry(1, 1, segments, rows);
  const points = geometry.attributes.position;
  points.setUsage(T.DynamicDrawUsage);
  const shades = [new T.Color(color), new T.Color(hem), new T.Color(trim)];
  const colors = [];
  for (let row = 0; row <= rows; row++) for (let col = 0; col <= segments; col++) {
    const shade = shades[row === 0 || row === rows || col === 0 || col === segments ? 2 : row > rows * .76 ? 1 : 0];
    colors.push(shade.r, shade.g, shade.b);
  }
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  const material = new T.MeshStandardMaterial({side:T.DoubleSide, vertexColors:true, roughness:.9});
  const cape = new T.Mesh(geometry, material);
  cape.name = 'WrapCape';
  cape.castShadow = cape.receiveShadow = true;
  cape.frustumCulled = false;
  mount.add(cape);
  const emblem = new T.Mesh(new T.OctahedronGeometry(.049), new T.MeshStandardMaterial({
    color:'#fff1cf', emissive:trim, emissiveIntensity:1.25, roughness:.37
  }));
  emblem.name = 'CapeStar';
  emblem.scale.set(.72, 1.31, .21);
  mount.add(emblem);

  const skins = [];
  rig.traverse(node => {
    if (node instanceof T.SkinnedMesh) skins.push(node);
  });
  const bins = new Float32Array((rows + 1) * sectors);
  const inverse = new T.Matrix4(), toMount = new T.Matrix4(), point = new T.Vector3();
  function measureEnvelope() {
    rig.updateWorldMatrix(true, false);
    rig.updateMatrixWorld(true);
    inverse.copy(mount.matrixWorld).invert();
    bins.fill(0);
    for (const skin of skins) {
      toMount.multiplyMatrices(inverse, skin.matrixWorld);
      const count = skin.geometry.attributes.position.count;
      for (let index = 0; index < count; index++) {
        skin.getVertexPosition(index, point).applyMatrix4(toMount);
        const row = (collar - point.y) * rows / length;
        if (row < -2 || row > rows + 2) continue;
        const sector = Math.floor(T.MathUtils.euclideanModulo(Math.atan2(point.x, point.z), turn) / sectorAngle);
        const radius = Math.hypot(point.x, point.z);
        const from = Math.max(0, Math.floor(row - 1.6));
        const to = Math.min(rows, Math.ceil(row + 1.6));
        for (let y = from; y <= to; y++) {
          const slot = y * sectors + sector;
          bins[slot] = Math.max(bins[slot], radius);
        }
      }
    }
  }

  function update(time, stride = 0) {
    measureEnvelope();
    for (let row = 0; row <= rows; row++) {
      const v = row / rows;
      // Rounded shoulders widen into a bell hem, while the front panels part
      // below the narrow opening at the neckline.
      const split = Math.PI / 6 + .83 * T.MathUtils.smoothstep(v, .20, .72);
      const round = Math.sin(Math.min(v * 2, 1) * Math.PI / 2);
      for (let col = 0; col <= segments; col++) {
        const theta = split + (turn - 2 * split) * col / segments;
        const x = Math.sin(theta), z = Math.cos(theta);
        const sector = Math.floor(theta / sectorAngle);
        let clearance = 0;
        for (let offset = -2; offset <= 2; offset++) {
          clearance = Math.max(clearance, bins[row * sectors + (sector + offset + sectors) % sectors]);
        }
        const bell = .079 + .088 * round + .067 * v;
        const wind = Math.sin(theta * 4 - time * 5 + v * 4) * v * v;
        const radius = Math.max(bell, clearance + .024) + (.009 + stride * .022) * v * (1 + wind);
        const y = collar - v * length + .009 * wind;
        points.setXYZ(row * (segments + 1) + col, radius * x, y, radius * z);
      }
    }
    points.needsUpdate = true;
    geometry.computeVertexNormals();
    const star = 7 * (segments + 1) + segments / 2;
    emblem.position.set(0, points.getY(star), points.getZ(star) - .013);
    emblem.rotation.y = Math.PI;
  }

  return {update, cape, emblem};
}
