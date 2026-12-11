import * as T from 'three';
import { MeshBVH } from 'three-mesh-bvh';

export function isExternalNpcModel(url: string) {
  return /(?:^|\/)npc_[^/?#]+\.glb(?:[?#]|$)/i.test(url);
}

const upperArmNames = [
  /^(?:left(?:upper)?arm|(?:upper)?arml(?:eft)?)$/,
  /^(?:right(?:upper)?arm|(?:upper)?armr(?:ight)?)$/
];
const cleanName = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '').replace(/^mixamorig\d*/, '');

type Sample = { skin: T.SkinnedMesh; vertices: number[]; offset: number };

function collisionRegion(skins: T.SkinnedMesh[], includes: (joint: T.Bone) => boolean) {
  const samples: Sample[] = [];
  const triangles: number[] = [];
  let count = 0;
  for (const skin of skins) {
    const source = skin.geometry;
    const skinIndex = source.getAttribute('skinIndex');
    const weights = source.getAttribute('skinWeight');
    const eligible = skin.skeleton.bones.map(includes);
    if (!eligible.includes(true)) continue;
    const vertexCount = source.attributes.position.count;
    const region = new Uint8Array(vertexCount);
    for (let i = 0; i < vertexCount; i++) {
      let weight = 0;
      for (let slot = 0; slot < 4; slot++) {
        if (eligible[skinIndex.getComponent(i, slot)]) weight += weights.getComponent(i, slot);
      }
      region[i] = Number(weight > .55);
    }
    const index = source.index;
    const map = new Map<number, number>();
    const vertices: number[] = [];
    const register = (vertex: number) => {
      let id = map.get(vertex);
      if (id === undefined) {
        id = count + vertices.length;
        vertices.push(vertex);
        map.set(vertex, id);
      }
      triangles.push(id);
    };
    for (let i = 0; i < (index?.count ?? vertexCount); i += 3) {
      const a = index?.getX(i) ?? i, b = index?.getX(i + 1) ?? i + 1, c = index?.getX(i + 2) ?? i + 2;
      if (region[a] && region[b] && region[c]) {
        register(a);
        register(b);
        register(c);
      }
    }
    if (vertices.length) {
      samples.push({skin, vertices, offset: count});
      count += vertices.length;
    }
  }
  if (!count) return undefined;
  const geometry = new T.BufferGeometry();
  const positions = new T.Float32BufferAttribute(count * 3, 3);
  geometry.setAttribute('position', positions);
  geometry.setIndex(triangles);
  const point = new T.Vector3(), transform = new T.Matrix4();
  for (const {skin, vertices, offset} of samples) {
    vertices.forEach((vertex, i) => {
      skin.getVertexPosition(vertex, point).applyMatrix4(skin.matrixWorld);
      positions.setXYZ(offset + i, point.x, point.y, point.z);
    });
  }
  const tree = new MeshBVH(geometry, { indirect: true });
  geometry.boundsTree = tree;
  return {
    geometry, tree,
    update(inverse: T.Matrix4) {
      for (const {skin, vertices, offset} of samples) {
        transform.multiplyMatrices(inverse, skin.matrixWorld);
        vertices.forEach((vertex, i) => {
          skin.getVertexPosition(vertex, point).applyMatrix4(transform);
          positions.setXYZ(offset + i, point.x, point.y, point.z);
        });
      }
      geometry.computeBoundingBox();
      tree.refit();
    }
  };
}

export function createShoulderBias(rig: T.Object3D) {
  rig.updateWorldMatrix(true, false);
  rig.updateMatrixWorld(true);
  const joints = new Set<T.Bone>(), skins: T.SkinnedMesh[] = [];
  rig.traverse(node => {
    if (!(node instanceof T.SkinnedMesh)) return;
    skins.push(node);
    node.skeleton.bones.forEach(joint => joints.add(joint));
  });
  const names = [...joints].map(joint => ({joint, name: cleanName(joint.name)}));
  const arms = upperArmNames.flatMap((pattern, index) => {
    const joint = names.find(entry => pattern.test(entry.name))?.joint;
    if (!joint?.parent) return [];
    const elbow = joint.children.find(child => child instanceof T.Bone && /forearm|lowerarm|elbow/i.test(child.name))
      ?? joint.children.find(child => child instanceof T.Bone);
    const along = elbow?.position.clone().normalize() ?? new T.Vector3(0, 1, 0);
    const handBones = new Set<T.Object3D>();
    joint.traverse(child => {
      if (child instanceof T.Bone && /^(?:(?:left|right)(?:hand|wrist)|(?:hand|wrist)[lr])$/.test(cleanName(child.name))) {
        child.traverse(descendant => handBones.add(descendant));
      }
    });
    return [{
      joint, along, side: index === 0 ? 1 : -1, original: joint.quaternion.clone(),
      axis: new T.Vector3(), limit: 0,
      hand: collisionRegion(skins, bone => handBones.has(bone))
    }];
  });
  const torso = arms.some(arm => arm.hand)
    ? collisionRegion(skins, bone => /spine|chest|hips|pelvis/.test(cleanName(bone.name)))
    : undefined;

  const rigRotation = new T.Quaternion(), parentRotation = new T.Quaternion(), offset = new T.Quaternion();
  const outward = new T.Vector3(), direction = new T.Vector3();
  const inverse = new T.Matrix4(), identity = new T.Matrix4();
  const spread = T.MathUtils.degToRad(12);
  const extraStep = T.MathUtils.degToRad(4);
  const maxSpread = T.MathUtils.degToRad(40);
  let weight = 1;
  return {
    restore() {
      // Restore the sampled pose before the mixer evaluates again, including
      // joints with no rotation track in the incoming clip.
      for (const arm of arms) arm.joint.quaternion.copy(arm.original);
    },
    apply(dt: number, clipName: string) {
      const target = /clap|hug|鼓掌|拥抱/i.test(clipName) ? 0 : 1;
      weight = T.MathUtils.damp(weight, target, 18, dt);
      if (Math.abs(weight - target) < .002) weight = target;
      if (!arms.length) return;
      rig.getWorldQuaternion(rigRotation);
      for (const arm of arms) {
        const {joint, along, side, original, axis} = arm;
        original.copy(joint.quaternion);
        arm.limit = 0;
        if (!weight) continue;
        joint.parent!.getWorldQuaternion(parentRotation).invert();
        outward.set(side, 0, 0).applyQuaternion(rigRotation).applyQuaternion(parentRotation);
        direction.copy(along).applyQuaternion(original);
        axis.crossVectors(direction, outward);
        if (axis.lengthSq() < 1e-8) continue;
        axis.normalize();
        arm.limit = Math.min(maxSpread * weight, direction.angleTo(outward));
        joint.quaternion.premultiply(offset.setFromAxisAngle(axis, Math.min(spread * weight, arm.limit)));
      }
      if (!torso || !target || weight < .9) return;
      rig.updateMatrixWorld(true);
      inverse.copy(rig.matrixWorld).invert();
      torso.update(inverse);
      for (const {joint, original, axis, limit, hand} of arms) {
        if (!hand || limit <= spread * weight) continue;
        hand.update(inverse);
        // The nominal 12° stays in place whenever the skinned areas clear.
        // Check only hand/torso triangles so an intentional clap can opt out.
        let angle = spread * weight;
        while (torso.tree.intersectsGeometry(hand.geometry, identity) && angle < limit) {
          angle = Math.min(angle + extraStep, limit);
          joint.quaternion.copy(original).premultiply(offset.setFromAxisAngle(axis, angle));
          rig.updateMatrixWorld(true);
          hand.update(inverse);
        }
      }
    },
    dispose() {
      torso?.geometry.dispose();
      for (const arm of arms) arm.hand?.geometry.dispose();
    }
  };
}
