import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { getTerrainHeight } from './infiniteTerrain';
import { makeWindCape } from './windCape.js';
import { makeWrapCape } from './wrapCape.js';
import { createShoulderBias, isExternalNpcModel } from './shoulderBias';

const modelDirectory = import.meta.env.BASE_URL + 'models/';

type Outfit = { color: string; trim: string; size: number; hat?: string; prop?: string; model?: string };
type Motion = 'Idle' | 'Walk' | 'Run' | 'Wave';
type Location = { position: readonly [number, number] };

type RigAsset = { scene: T.Group; animations: T.AnimationClip[] };
const rigs = new Map<string, Promise<RigAsset>>();

export function outfitCharacterUrl(outfit: Outfit) {
  return modelDirectory + (outfit.model ?? 'base_character.glb');
}

function bone(root: T.Object3D, ...names: string[]): T.Bone {
  let match: T.Bone | undefined;
  let priority = names.length;
  root.traverse(node => {
    if (!(node instanceof T.Bone)) return;
    const index = names.indexOf(node.name.toLowerCase().replace(/^mixamorig:?/, ''));
    if (index >= 0 && index < priority) {
      match = node;
      priority = index;
    }
  });
  if (!match) throw new Error('Missing humanoid bone ' + names.join('/'));
  return match;
}

// Keep the body skinned. Remove only the triangles weighted to its
// original head so the porcelain visor and hood fully replace the stock face.
function hideBaseHead(scene: T.Group, head: T.Bone) {
  const headBones = new Set<T.Object3D>();
  head.traverse(node => headBones.add(node));
  scene.traverse(node => {
    if (!(node instanceof T.SkinnedMesh)) return;
    const geometry = node.geometry;
    const joints = geometry.getAttribute('skinIndex');
    const weights = geometry.getAttribute('skinWeight');
    const headJoints = node.skeleton.bones.map(joint => headBones.has(joint));
    if (!headJoints.includes(true) || !geometry.index) return;
    const visible = (vertex: number) => {
      let headWeight = 0;
      for (let slot = 0; slot < 4; slot++) {
        if (headJoints[joints.getComponent(vertex, slot)]) headWeight += weights.getComponent(vertex, slot);
      }
      return headWeight <= .5;
    };
    const indices: number[] = [];
    const source = geometry.index.array;
    for (let i = 0; i < source.length; i += 3) {
      if (visible(source[i]) && visible(source[i + 1]) && visible(source[i + 2])) {
        indices.push(source[i], source[i + 1], source[i + 2]);
      }
    }
    geometry.setIndex(indices);
  });
}

function waveClip(scene: T.Group, idle: T.AnimationClip) {
  // Derive a greeting from the breathing pose. The left arm waves while the
  // right arm retains its idle keys and keeps hold of the occupational prop.
  const rig = clone(scene);
  const mixer = new T.AnimationMixer(rig);
  mixer.clipAction(idle).play();
  const upper = bone(rig, 'leftarm', 'upperarm_l');
  const lower = bone(rig, 'leftforearm', 'lowerarm_l');
  const times = Array.from({ length: 49 }, (_, i) => i * idle.duration / 48);
  const upperKeys: number[] = [];
  const lowerKeys: number[] = [];
  const axis = new T.Vector3(0, 1, 0);
  const direction = new T.Vector3();
  const worldRotation = new T.Quaternion();
  const delta = new T.Quaternion();
  function aim(joint: T.Bone, target: T.Vector3, strength: number) {
    joint.parent!.getWorldQuaternion(worldRotation).invert();
    target.normalize().applyQuaternion(worldRotation);
    direction.copy(axis).applyQuaternion(joint.quaternion);
    delta.setFromUnitVectors(direction, target);
    const pose = joint.quaternion.clone().premultiply(delta);
    joint.quaternion.slerp(pose, strength);
    joint.updateWorldMatrix(false, true);
  }
  for (const [index, time] of times.entries()) {
    mixer.setTime(time);
    rig.updateMatrixWorld(true);
    const p = index / 48;
    const strength = T.MathUtils.smoothstep(Math.min(p, 1 - p), 0, .19);
    const sway = Math.sin(p * Math.PI * 10) * .34;
    aim(upper, new T.Vector3(.83, .29, .48), strength);
    aim(lower, new T.Vector3(.13 + sway, .92, .30), strength);
    upperKeys.push(...upper.quaternion.toArray());
    lowerKeys.push(...lower.quaternion.toArray());
  }
  mixer.uncacheRoot(rig);
  const upperTrack = upper.name + '.quaternion', lowerTrack = lower.name + '.quaternion';
  return new T.AnimationClip('Wave', idle.duration, [
    ...idle.tracks.filter(track => track.name !== upperTrack && track.name !== lowerTrack),
    new T.QuaternionKeyframeTrack(upperTrack, times, upperKeys),
    new T.QuaternionKeyframeTrack(lowerTrack, times, lowerKeys)
  ]);
}

function loadRig(outfit: Outfit) {
  const url = outfitCharacterUrl(outfit);
  const cached = rigs.get(url);
  if (cached) return cached;

  const loading = new GLTFLoader().loadAsync(url).then(({ scene, animations }) => {
    if (isExternalNpcModel(url)) return { scene, animations };
    const idle = animations.find(clip => clip.name === 'Idle');
    if (!idle) throw new Error('Missing Idle clip in ' + url);
    hideBaseHead(scene, bone(scene, 'head'));
    return { scene, animations: [...animations, waveClip(scene, idle)] };
  }).catch(error => {
    rigs.delete(url);
    throw error;
  });
  rigs.set(url, loading);
  return loading;
}

// Orient accessories in the model's upright, +Z-forward rest frame, then
// parent that frame to the joint so it follows the authored animation.
function restMount(joint: T.Bone, x: number, y: number, z: number, scale: number) {
  const mount = new T.Group();
  mount.name = joint.name + '_outfit';
  joint.getWorldQuaternion(mount.quaternion).invert();
  mount.position.set(x, y, z).applyQuaternion(mount.quaternion);
  mount.scale.setScalar(scale);
  joint.add(mount);
  return mount;
}

const motionNames: Record<Motion, RegExp> = {
  Idle: /idle|待机/i,
  Walk: /walk|行走|走路/i,
  Run: /run|sprint|跑步|奔跑/i,
  Wave: /wave|greet|问候|挥手/i
};

function piece(parent: T.Object3D, geometry: T.BufferGeometry, material: T.Material,
  x = 0, y = 0, z = 0) {
  const mesh = new T.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function crescent(radius: number) {
  const shape = new T.Shape();
  shape.absarc(0, 0, radius, 0, Math.PI, true);
  shape.quadraticCurveTo(0, -radius * .20, radius, 0);
  return new T.ShapeGeometry(shape, 16);
}

function dressHead(parent: T.Object3D, outfit: Outfit, cloth: T.Material, gold: T.Material, light: T.Material) {
  const porcelain = new T.MeshStandardMaterial({ color: '#fff3dd', roughness: .28 });
  const hood = piece(parent, new T.SphereGeometry(.145, 20, 14), cloth, 0, .094, -.025);
  hood.scale.set(1, 1.13, .91);
  const mask = piece(parent, new T.SphereGeometry(.145, 14, 10), porcelain, 0, .095, .07);
  mask.scale.set(.92, 1.08, .59);
  for (const sign of [-1, 1]) {
    const eye = piece(parent, crescent(.032), light, sign * .053, .105, .161);
    eye.rotation.z = sign * .12;
    eye.rotation.y = sign * .18;
  }
  const star = piece(parent, new T.OctahedronGeometry(.026), light, 0, .181, .147);
  star.scale.set(.68, 1.48, .27);
  if (outfit.hat === 'goggles') {
    const strap = piece(parent, new T.TorusGeometry(.13, .012, 8, 32), gold, 0, .212, -.019);
    strap.rotation.x = Math.PI / 2;
    for (const x of [-.067, .067]) {
      piece(parent, new T.TorusGeometry(.045, .009, 8, 18), gold, x, .225, .094);
      const lens = piece(parent, new T.SphereGeometry(.039, 14, 8), cloth, x, .225, .094);
      lens.scale.z = .35;
    }
  } else if (outfit.hat === 'moon') {
    piece(parent, new T.CylinderGeometry(.202, .225, .023, 36), cloth, 0, .226, -.018);
    const rings = [
      [.146, .238, 0], [.134, .31, .006], [.087, .41, .026],
      [.047, .49, .072], [.018, .52, .131], [.001, .50, .174]
    ];
    const hat = new T.LatheGeometry(rings.map(([r, y]) => new T.Vector2(r, y)), 24);
    const vertices = hat.attributes.position;
    for (let i = 0; i < vertices.count; i++) {
      const bend = rings[i % rings.length][2];
      vertices.setX(i, vertices.getX(i) + bend);
    }
    hat.computeVertexNormals();
    piece(parent, hat, cloth, 0, 0, -.018);
    piece(parent, crescent(.057), light, .032, .33, .116).rotation.z = -1;
  } else if (outfit.hat === 'straw' || outfit.hat === 'feather') {
    const straw = outfit.hat === 'straw';
    const woven = new T.MeshStandardMaterial({ color: '#cba570', roughness: 1 });
    const material = straw ? woven : cloth;
    const brim = piece(parent, new T.CylinderGeometry(straw ? .23 : .197, .224, .022, 32), material, 0, .222, -.018);
    brim.rotation.z = straw ? -.07 : .12;
    piece(parent, new T.CylinderGeometry(.104, .131, .097, 28), material, 0, .272, -.018);
    piece(parent, new T.CylinderGeometry(.126, .131, .021, 28), gold, 0, .245, -.018);
    if (straw) {
      for (const r of [.156, .178, .20, .218]) {
        piece(brim, new T.TorusGeometry(r, .0027, 5, 36), gold, 0, .013).rotation.x = Math.PI / 2;
      }
    } else {
      const plume = piece(parent, new T.SphereGeometry(.06, 12, 8), light, .159, .33, -.026);
      plume.scale.set(.40, 1.86, .23);
      plume.rotation.z = -.49;
    }
  }
}

function dressHand(hand: T.Object3D, prop: Outfit['prop'], gold: T.Material, light: T.Material, dark: T.Material) {
  const grip = new T.Group();
  // This rig's +Y follows the fingers. Its +Z crosses the closed palm.
  grip.position.set(-.029, .111, 0);
  grip.rotation.x = Math.PI / 2;
  hand.add(grip);
  let crystal: T.Mesh | undefined;
  if (prop === 'hammer') {
    piece(grip, new T.CylinderGeometry(.025, .032, .36, 12), dark, 0, .049);
    const head = piece(grip, new T.CapsuleGeometry(.067, .135, 5, 10), gold, 0, .24);
    head.rotation.z = Math.PI / 2;
    for (const x of [-.101, .101]) piece(grip, new T.OctahedronGeometry(.074), light, x, .24);
  } else if (prop === 'staff') {
    piece(grip, new T.CylinderGeometry(.022, .031, .63, 12), dark, 0, .072);
    piece(grip, new T.TorusGeometry(.090, .012, 8, 28), gold, 0, .393);
    crystal = piece(grip, new T.OctahedronGeometry(.068), light, 0, .51);
  } else if (prop === 'lantern') {
    piece(grip, new T.TorusGeometry(.064, .009, 7, 24), gold, 0, -.056);
    const globe = piece(grip, new T.IcosahedronGeometry(.089, 1), light, 0, -.175);
    globe.scale.y = 1.13;
    for (const y of [-.264, -.107]) piece(grip, new T.CylinderGeometry(.053, .068, .021, 10), gold, 0, y);
    for (const x of [-.068, .068]) piece(grip, new T.CylinderGeometry(.006, .006, .15, 6), gold, x, -.182);
  } else if (prop === 'scroll') {
    const paper = new T.MeshStandardMaterial({ color: '#e9d4a3', roughness: .86 });
    piece(grip, new T.CylinderGeometry(.052, .052, .31, 16), paper);
    piece(grip, new T.CylinderGeometry(.055, .055, .033, 16), dark);
    for (const y of [-.154, .154]) piece(grip, new T.TorusGeometry(.044, .009, 7, 20), gold, 0, y).rotation.x = Math.PI / 2;
    piece(grip, new T.OctahedronGeometry(.024), light, 0, 0, .056);
  }
  return crystal;
}

export function createOutfitCharacter(outfit: Outfit, location: Location) {
  const root = new T.Group();
  const external = isExternalNpcModel(outfitCharacterUrl(outfit));
  root.scale.setScalar(outfit.size);
  const owned = new Set<{ dispose(): void }>();
  let mixer: T.AnimationMixer | undefined;
  let rig: T.Group | undefined;
  let actions: T.AnimationAction[] = [];
  let defaultClip = 0;
  const behaviorClips = new Map<Motion, number>();
  let active: T.AnimationAction | undefined;
  let requested: Motion = 'Idle';
  let activeClip = -1;
  let stride = 0;
  let disposed = false;
  let wind: ReturnType<typeof makeWindCape> | ReturnType<typeof makeWrapCape> | undefined;
  let shoulderBias: ReturnType<typeof createShoulderBias> | undefined;
  let crystal: T.Mesh | undefined;
  let time = 0, movement = 0;
  function place({ position: [x, z] }: Location) {
    root.position.set(x, getTerrainHeight(x, z), z);
  }
  function playClip(id: number) {
    const next = actions[id];
    if (!next || next === active) return;
    next.reset().setEffectiveWeight(1).play();
    if (active) {
      active.fadeOut(.23);
      next.fadeIn(.23);
    }
    active = next;
    activeClip = id;
    const clipName = next.getClip().name;
    stride = motionNames.Run.test(clipName) ? 1 : motionNames.Walk.test(clipName) ? .55
      : motionNames.Wave.test(clipName) ? .26 : 0;
  }
  function play(name: Motion) {
    requested = name;
    playClip(behaviorClips.get(name) ?? defaultClip);
  }
  place(location);

  const ready = loadRig(outfit).then(asset => {
    if (disposed) return false;
    rig = clone(asset.scene);
    rig.updateMatrixWorld(true);
    const outfitColor = new T.Color(outfit.color);
    const capeColors = {
      color: outfit.color, hem: outfitColor.clone().multiplyScalar(.72).getStyle(), trim: outfit.trim
    };
    rig.traverse(node => {
      if (node instanceof T.SkinnedMesh) owned.add(node.skeleton);
      if (node instanceof T.Mesh) node.castShadow = node.receiveShadow = true;
    });
    if (external) {
      const height = new T.Box3().setFromObject(rig, true).getSize(new T.Vector3()).y || .98;
      const units = height / .98;
      const chest = bone(rig, 'chest', 'upperchest', 'spine2', 'spine_03', 'spine1', 'spine');
      const collar = restMount(chest, 0, .015 * units, 0, units);
      shoulderBias = createShoulderBias(rig);
      wind = makeWrapCape(collar, rig, capeColors);
      for (const mesh of [wind.cape, wind.emblem]) {
        owned.add(mesh.geometry);
        owned.add(mesh.material);
      }
      rig.scale.multiplyScalar(1.91 / height);
    } else {
      const cloth = new T.MeshStandardMaterial({ color: outfitColor });
      const dark = new T.MeshStandardMaterial({ color: outfitColor.clone().lerp(new T.Color('#282638'), .74), roughness: .8 });
      const gold = new T.MeshStandardMaterial({ color: outfit.trim, metalness: .32, roughness: .38 });
      const light = new T.MeshStandardMaterial({ color: '#fff5d8', emissive: outfit.trim, emissiveIntensity: 1.65 });
      for (const material of [cloth, dark, gold, light]) owned.add(material);
      rig.traverse(node => {
        if (node instanceof T.SkinnedMesh) node.material = node.material.name === 'M_Joints' ? dark : cloth;
      });
      const head = bone(rig, 'head');
      const chest = bone(rig, 'chest', 'spine_03', 'spine', 'spine_01');
      dressHead(head, outfit, cloth, gold, light);
      if (outfit.prop) crystal = dressHand(bone(rig, 'righthand', 'hand_r'), outfit.prop, gold, light, dark);
      wind = makeWindCape(chest, { ...capeColors, back: -1, origin: .123, scale: 1.08 });
      const clasp = piece(chest, new T.OctahedronGeometry(.044), light, 0, .03, .159);
      clasp.scale.y = 1.28;
      rig.traverse(node => {
        if (!(node instanceof T.Mesh) || node instanceof T.SkinnedMesh) return;
        owned.add(node.geometry);
        for (const material of [node.material].flat()) owned.add(material);
      });
    }
    root.add(rig);
    mixer = new T.AnimationMixer(rig);
    actions = asset.animations.map(clip => mixer!.clipAction(clip));
    for (const [motion, pattern] of Object.entries(motionNames)) {
      const index = asset.animations.findIndex(clip => pattern.test(clip.name));
      if (index >= 0) behaviorClips.set(motion as Motion, index);
    }
    defaultClip = behaviorClips.get('Idle') ?? 0;
    play(requested);
    mixer.update(0);
    shoulderBias?.apply(0, active?.getClip().name ?? '');
    wind?.update(0);
    return true;
  }).catch(error => {
    console.error('Town character assembly failed', error);
    return false;
  });
  return { root, ready, place, play, playClip,
    get clips() { return actions.map(action => action.getClip().name); },
    get activeClip() { return activeClip; },
    update(dt: number) {
      shoulderBias?.restore();
      mixer?.update(dt);
      shoulderBias?.apply(dt, active?.getClip().name ?? '');
      time += dt;
      movement = T.MathUtils.damp(movement, stride, 5, dt);
      wind?.update(time, movement);
      if (crystal) {
        crystal.position.y = .51 + Math.sin(time * 3) * .023;
        crystal.rotation.y = time * 1.6;
      }
    },
    dispose() {
      disposed = true;
      root.removeFromParent();
      shoulderBias?.dispose();
      mixer?.stopAllAction();
      if (rig) mixer?.uncacheRoot(rig);
      for (const resource of owned) resource.dispose();
      owned.clear();
    }
  };
}
