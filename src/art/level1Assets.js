// 第一关美术资产：加载 Blender 生成的浮岛、远景岛和装饰（public/models/level1）。
// 原有的八边形地台、十二面体碎石和圆锥树远景岛在第一关不再创建（见 scenery.js）。
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {chapterProfiles} from './chapterProfiles.js';

const BASE = `${import.meta.env.BASE_URL}models/`;

const loader = new GLTFLoader();

function prepMesh(root, { cast = true, receive = true } = {}) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = cast;
    o.receiveShadow = receive;
    const m = o.material;
    m.vertexColors = true;
    m.roughness = 0.95;
    m.metalness = 0;
  });
  return root;
}

// 石碑：返回 Promise<Object3D|null>，失败时返回 null（保留原方块碑身逻辑不受影响）
export function loadStele(i) {
  return loader.loadAsync(`${BASE}level1/stele_${i % 4}.glb`)
    .then((g) => prepMesh(g.scene))
    .catch((err) => { console.warn('[level1 art] 石碑加载失败', err); return null; });
}

// 远景岛布局：[变体, x, y, z, 缩放, 旋转]
const FAR = [
  [0, -26, -6, -30, 1.1, 0.4], [3, 30, -4, -42, 1.35, 2.1], [1, -46, -9, -66, 1.7, 1.2],
  [4, 54, -11, -78, 1.9, 4.0], [2, -18, -14, -104, 2.3, 5.1], [0, 22, -16, -128, 2.6, 3.3],
  [3, -70, -18, -132, 2.9, 0.9], [1, 80, -20, -150, 3.2, 2.7], [2, -34, 3, 30, 1.0, 1.9],
  [4, 40, -2, 22, 1.2, 5.6],
];

export function loadIslandAssets(scene, scope, level, ground) {
  const group = new T.Group();
  const profile=chapterProfiles[level];
  group.name = profile?'ChapterIslandArt':level===1?'Level1Art':'MorningIslandArt';
  scene.add(group);
  scope.add(() => group.removeFromParent());

  const prep = prepMesh;
  const load = (name,folder=profile?1:level) => loader.loadAsync(`${BASE}level${folder}/${name}`).then(g=>g.scene);
  function paintTerrain(root){
    if(!profile)return root;
    const low=new T.Color(profile.grass[0]),high=new T.Color(profile.grass[2]),rock=new T.Color(profile.stone);
    const c=new T.Color(),shade=new T.Color();
    root.traverse(o=>{
      const colors=o.geometry?.attributes.color;
      if(!colors)return;
      for(let i=0;i<colors.count;i++){
        c.fromBufferAttribute(colors,i);
        if(c.g>c.r*.90 && c.g>c.b*1.24){
          shade.copy(low).lerp(high,T.MathUtils.clamp(c.g,0,1));c.lerp(shade,.86);
        }else c.multiply(rock).multiplyScalar(1.27);
        colors.setXYZ(i,c.r,c.g,c.b);
      }
    });
    return root;
  }
  function add(asset){
    asset.traverse(o=>{
      if(!o.isMesh)return;
      for(const resource of [o.geometry,...[o.material].flat()]){
        if(scope.active)scope.own(resource);
        else resource.dispose();
      }
    });
    if(scope.active)group.add(asset);
  }

  const ready = Promise.all([
    load('main_island.glb',1).then((s) => {
      add(prep(paintTerrain(s)));
      if(scope.active)ground.visible=false;
    }),
    level===9?null:(profile?loader.loadAsync(`${BASE}chapters/landmark_${level}.glb`).then(g=>g.scene):load('island_deco.glb')).then(s=>{
      if(level===2){s.name='MorningRuins';s.rotation.y=.17;s.scale.set(.97,.78,.97);s.position.z=.55;}
      add(prep(s));
    }),
    Promise.all([0, 1, 2, 3, 4].map((k) => load(`far_island_${k}.glb`))).then((variants) => {
      variants.forEach(paintTerrain);
      for (const [k, x, y, z, s, r] of FAR) {
        const inst = prep(variants[k].clone(true), { cast: false, receive: false });
        inst.name='DistantIsland';
        inst.position.set(x, y, z);
        inst.scale.setScalar(s);
        inst.rotation.y = r;
        add(inst);
      }
    }),
  ]).catch((err) => console.warn('[level1 art] 资产加载失败，保留程序化场景', err));

  return { group, ready };
}
