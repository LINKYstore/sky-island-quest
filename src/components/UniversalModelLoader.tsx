import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { getTerrainHeight } from '../utils/infiniteTerrain';
import { createShoulderBias, isExternalNpcModel } from '../utils/shoulderBias';

type Placement = {
  position: readonly [number, number];
  scale?: number;
  autoGround?: boolean;
};
type ModelProps = Placement & {
  url: string;
  defaultAnim?: string;
  animation?: string;
  dracoPath?: string;
};

const warned = new Set<string>();

function sculpture() {
  const group = new T.Group();
  const stone = new T.MeshStandardMaterial({ color: 0x77678f, flatShading: true, roughness: .8 });
  const gold = new T.MeshStandardMaterial({ color: 0xffd5a0, emissive: 0x783813, emissiveIntensity: .35, roughness: .7 });
  const add = (geometry: T.BufferGeometry, material: T.Material, y: number) => {
    const piece = new T.Mesh(geometry, material);
    piece.position.y = y;
    group.add(piece);
    return piece;
  };
  add(new T.CylinderGeometry(.44, .53, .18, 8), stone, .09);
  add(new T.CylinderGeometry(.26, .39, .09, 8), gold, .22);
  const mantle = add(new T.ConeGeometry(.39, .92, 6), stone, .69);
  mantle.rotation.y = Math.PI / 6;
  const halo = add(new T.TorusGeometry(.28, .025, 5, 12), gold, 1.36);
  halo.position.z = -.12;
  add(new T.IcosahedronGeometry(.2, 0), gold, 1.34);
  const gem = add(new T.OctahedronGeometry(.09), gold, .88);
  gem.position.z = .155;
  return group;
}

function disposeModel(root: T.Object3D) {
  const resources = new Set<T.BufferGeometry | T.Material | T.Texture | T.Skeleton>();
  root.traverse(object => {
    if (!(object instanceof T.Mesh)) return;
    resources.add(object.geometry);
    if (object instanceof T.SkinnedMesh) resources.add(object.skeleton);
    for (const material of [object.material].flat()) {
      resources.add(material);
      for (const value of Object.values(material)) {
        if (value instanceof T.Texture) resources.add(value);
      }
    }
  });
  resources.forEach(resource => resource.dispose());
}

export function createUniversalModel({ url, defaultAnim, animation, dracoPath, ...placement }: ModelProps) {
  const root = new T.Group();
  let model: T.Object3D = sculpture();
  let mixer: T.AnimationMixer | undefined;
  let shoulderBias: ReturnType<typeof createShoulderBias> | undefined;
  let active: T.AnimationAction | undefined;
  let clips: T.AnimationClip[] = [];
  let requested = animation ?? defaultAnim;
  let disposed = false;
  let contactOffset = 0;
  const draco = dracoPath ? new DRACOLoader().setDecoderPath(dracoPath) : undefined;
  const loader = new GLTFLoader();
  if (draco) loader.setDRACOLoader(draco);

  function prepare(asset: T.Object3D, ground: boolean) {
    asset.traverse(object => {
      if (!(object instanceof T.Mesh)) return;
      object.castShadow = object.receiveShadow = true;
      for (const material of [object.material].flat()) {
        if (material instanceof T.MeshStandardMaterial) {
          material.roughness = Math.max(.5, material.roughness);
          material.envMapIntensity = Math.min(.85, material.envMapIntensity);
        }
      }
    });
    asset.updateMatrixWorld(true);
    const minY = new T.Box3().setFromObject(asset, true).min.y;
    const pivot = new T.Group();
    contactOffset = Number.isFinite(minY) ? -minY : 0;
    pivot.position.y = ground ? contactOffset : 0;
    pivot.add(asset);
    return pivot;
  }

  function place({ position: [x, z], scale = 1, autoGround = true }: Placement) {
    root.children[0].position.y = autoGround ? contactOffset : 0;
    root.position.set(x, autoGround ? getTerrainHeight(x, z) : 0, z);
    root.scale.setScalar(scale);
  }

  function play(name?: string, fade = .25) {
    requested = name;
    const normalized = name?.toLowerCase();
    const clip = clips.find(clip => clip.name.toLowerCase() === normalized)
      ?? clips.find(clip => normalized && clip.name.toLowerCase().split(/[|:/]/).pop() === normalized)
      ?? active?.getClip() ?? clips[0];
    if (!mixer || !clip || active?.getClip() === clip) return;
    const next = mixer.clipAction(clip).reset().setEffectiveWeight(1).setEffectiveTimeScale(1).play();
    if (active) next.crossFadeFrom(active, fade, false);
    active = next;
  }

  let ground = placement.autoGround ?? true;
  root.add(prepare(model, ground));
  place(placement);
  const ready = loader.loadAsync(url).then(gltf => {
    if (disposed) {
      disposeModel(gltf.scene);
      return false;
    }
    const pivot = prepare(gltf.scene, ground);
    disposeModel(model);
    root.clear();
    model = gltf.scene;
    root.add(pivot);
    clips = gltf.animations;
    if (clips.length) {
      mixer = new T.AnimationMixer(model);
      if (isExternalNpcModel(url)) shoulderBias = createShoulderBias(model);
      play(requested);
    }
    return true;
  }).catch(() => {
    if (!disposed && !warned.has(url)) {
      warned.add(url);
      console.info(`[模型加载] 暂时无法载入 ${url}，已显示低多边形占位。请检查文件路径及 GLB 导出设置。`);
    }
    return false;
  }).finally(() => draco?.dispose());

  return {
    root, ready, play,
    place(next: Placement) {
      ground = next.autoGround ?? true;
      place(next);
    },
    update(dt: number) {
      shoulderBias?.restore();
      mixer?.update(dt);
      shoulderBias?.apply(dt, active?.getClip().name ?? '');
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      shoulderBias?.dispose();
      mixer?.stopAllAction();
      mixer?.uncacheRoot(model);
      disposeModel(model);
      root.removeFromParent();
      root.clear();
    }
  };
}

export function UniversalModelLoader({ url, position: [x, z], scale = 1, autoGround = true,
  defaultAnim, animation, dracoPath }: ModelProps) {
  const host = useMemo(() => new T.Group(), []);
  const model = useRef<ReturnType<typeof createUniversalModel> | null>(null);
  useEffect(() => {
    const instance = createUniversalModel({ url, dracoPath, position: [0, 0] });
    model.current = instance;
    host.add(instance.root);
    return () => { instance.dispose(); model.current = null; };
  }, [host, model, url, dracoPath]);
  useEffect(() => model.current?.place({ position: [x, z], scale, autoGround }),
    [model, url, dracoPath, x, z, scale, autoGround]);
  useEffect(() => model.current?.play(animation ?? defaultAnim), [model, url, dracoPath, animation, defaultAnim]);
  useFrame((_, dt) => model.current?.update(dt));
  return <primitive object={host} />;
}

export default UniversalModelLoader;


