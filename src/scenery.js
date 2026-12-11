import {morning} from './morningIsland.js';
import {makeAtmosphere} from './atmosphere.js';
import {makeIslandWindGrass} from './components/StylizedWindGrass';
import {makeStylizedTrees} from './components/StylizedTrees';
import {makeCastleGarden} from './castleGarden.js';
import { makeStage } from './chapters.js';
import { masks, makeVault } from './vault.js';
import { proofs, makeMirror } from './mirror.js';
import { forestChoices, makeForest } from './forest.js';
import { choices, makeTwins } from './twins.js';
import * as T from 'three';
import { makeSky } from './sky.js';
import { makeArtSky } from './art/level1Sky.js';
import { LEVEL_ART } from './art/constants.js';
import { loadIslandAssets, loadStele } from './art/level1Assets.js';

export const tickZ = x => -7 - (x + 3) * 4;
export const start = new T.Vector3(0, 0, 7.4);
export function makeRoutes({level, chapter, vault, mirror, forest, twins}) {
  if(level===9)return [];
  const routes = [
    { x: -4.45, z: .3, color: '#ffdb91', name: '跳过 −1 禁区 · 实心落脚石 ] 包含 2', interval: '(−∞, −1) ∪ (−1, 2]', style: 'split' },
    { x: 0, z: -1.4, color: '#a3e5ff', name: '忘记跳过 −1 红石禁区', interval: '(−∞, 2]', style: 'solid' },
    { x: 4.45, z: .3, color: '#b5f8bd', name: '空气墙边界 ) 不包含 2', interval: '(−∞, −1) ∪ (−1, 2)', style: 'split' },
  ];
  if(level===0||level===1||twins){
    routes.push({color:'#dabaff',name:'向右越过光门',interval:'[2, +∞)',style:'short'});
    routes.forEach((route,i)=>{
      route.x=(i-1.5)*3.45;
      route.z=Math.abs(route.x)>4?1.5:0;
      if(twins)[route.x,route.z]=morning.altars[i];
    });
  }
  if(chapter?.options)chapter.options.forEach(([name,interval],i)=>Object.assign(routes[i],{name,interval,style:'proof'}));
  if(vault||mirror||forest||twins)(vault?masks:mirror?proofs:forest?forestChoices:choices).forEach(([name,interval,style],i)=>Object.assign(routes[i],{name,interval,style}));
  return routes;
}
export function makeRandom() {
  let seed = 251;
  return () => {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
export const glow = (color, strength=2) => new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(strength) });
export function mesh(parent, geometry, material, x=0, y=0, z=0, shadow=false) {
  const object = new T.Mesh(geometry, material);
  object.position.set(x,y,z);
  object.castShadow = shadow;
  object.receiveShadow = shadow;
  parent.add(object);
  return object;
}
function marbleTexture(random) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  const data = ctx.createImageData(256,256);
  const waves = Array.from({length:6}, () => [random()*8, random()*8, random()*6.3]);
  for (let y=0; y<256; y++) for(let x=0; x<256; x++) {
    let value = 181 + (random()-.5)*33;
    waves.forEach(([a,b,c], i) => { value += Math.sin(x*a*.02 + y*b*.02 + c)*14/(i+1); });
    const index = (y*256+x)*4;
    data.data.set([value+10,value+5,value,255], index);
  }
  ctx.putImageData(data,0,0);
  const texture = new T.CanvasTexture(c);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}
function stoneShape(random, width, depth, height, bevel) {
  const shape = new T.Shape();
  const corners = Array.from({length: 10}, (_, i) => {
    const a = i * Math.PI / 5;
    const r = .91 + random()*.12;
    return [Math.cos(a)*width*.5*r, Math.sin(a)*depth*.5*r];
  });
  corners.forEach(([x,y], i) => i ? shape.lineTo(x,y) : shape.moveTo(x,y));
  shape.closePath();
  const geo = new T.ExtrudeGeometry(shape,{ depth:height, bevelEnabled:true, bevelSegments:1, steps:1, bevelSize:bevel, bevelThickness:bevel, curveSegments:1 });
  geo.rotateX(-Math.PI/2);
  const uv = geo.attributes.uv;
  for(let i=0;i<uv.count;i++) uv.setXY(i, uv.getX(i)*.34, uv.getY(i)*.34);
  return geo;
}
function tube(parent, vectors, radius, material, segments=36) {
  const curve = new T.CatmullRomCurve3(vectors);
  return mesh(parent,new T.TubeGeometry(curve,segments,radius,6,false),material);
}
function circle(parent, radius, material, x,y,z) {
  const ring = mesh(parent,new T.TorusGeometry(radius,.026,6,72),material,x,y,z);
  ring.rotation.x = -Math.PI/2;
  return ring;
}
export function makeScenery(scene, addMarker, config, routes, random, buildBridge, scope) {
  const {level, chapter, vault, mirror, forest, twins} = config;
  const shape = (...args) => stoneShape(random, ...args);
  const sky = LEVEL_ART[level]?makeArtSky(scene,LEVEL_ART[level]):makeSky(scene,config);
  const texture = marbleTexture(random);
  scope.own(texture);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.anisotropy = 4;
  const stone = new T.MeshStandardMaterial({ color:0xccb99e,map:texture,bumpMap:texture,bumpScale:.14,roughness:.91 });
  const moss = stone.clone();
  moss.color.set(chapter?chapter.ground:vault?0x57538f:mirror?0xb4d8fa:0xabc49a);
  if(mirror)moss.roughness=.18;
  const side = stone.clone();
  side.color.set(0x8e9690);
  const gold = glow('#ffcc77',2.2);
  const brightGold = glow('#ffe4a2',4);
  const dark = new T.MeshStandardMaterial({color:0x555d58,roughness:.85, map:texture});
  const ground=mesh(scene,shape(17,20,.9,.35),moss,0,-1.25,4,true);
  ground.name="IslandGround";
  let islandAssets;
  if(LEVEL_ART[level]){
    // 保留原地台的几何体供草地采样。晨岛在新主岛就绪前保留旧地台。
    if(level===1)ground.visible=false;
    islandAssets=loadIslandAssets(scene,scope,level,ground);
  }else{
    mesh(scene,shape(15,17,3,.35),side,0,-4.15,4,true);
    for(let i=0;i<17;i++) {
      const a=random()*Math.PI*2;
      const rock=mesh(scene,new T.DodecahedronGeometry(1.3+random()*1.45,0),side,Math.cos(a)*6,-3.9-random()*2,4+Math.sin(a)*7,true);
      rock.scale.y=1.5;
      rock.rotation.set(random(),random(),random());
    }
  }
  const daisZ=twins?8.15:6.55;
  mesh(scene,shape(5.2,4,.13,.12),stone,0,-.24,daisZ-.25,true);
  circle(scene,1.26,gold,0,.025,daisZ);
  circle(scene,1.47,gold,0,.025,daisZ);
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8;
    const rune=mesh(scene,new T.BoxGeometry(.027,.015,i%4===0?.26:.12),gold,Math.sin(a)*1.62,.025,daisZ+Math.cos(a)*1.62);
    rune.rotation.y=a;
  }
  const atmosphere=makeAtmosphere(scene,level,scope);
  const startingMeadow=[];
  const islandGrass=makeIslandWindGrass(scene,ground,level,(x,z)=>{
    if(Math.abs(x)<1.3 || (Math.abs(x)<2.85&&Math.abs(z-(daisZ-.25))<2.28))return 0;
    if(routes.some(route=>Math.abs(x-route.x)<1.53&&Math.abs(z-route.z)<1.18))return 0;
    const edge=Math.hypot(x/8.1,(z-4)/9.5);
    if(twins&&edge>=1)return 0;
    const pathEdge=Math.min(Math.abs(x)-1.3,Math.hypot((z-(daisZ-.25))/.81,x)-2.85);
    return Math.min(1,.42+Math.max(0,pathEdge)*1.1,1.8-edge);
  },level===9?(i,x,y,z,h)=>{if(i%8===0)startingMeadow.push([x,y,z,h]);}:undefined);
  let updateTrees;
  if(twins){
    const trees=makeStylizedTrees(scene,()=>ground.position.y+ground.geometry.boundingBox.max.y,true);
    trees.add(scene,morning.trees);
    updateTrees=trees.update;
  }
  const stage=chapter?makeStage(scene,addMarker,{mesh,glow,tube,random,scope},config):vault?makeVault(scene,addMarker,{mesh,glow,stoneShape:shape,stone,random}):mirror?makeMirror(scene,{mesh,glow,tube,stone}):forest?makeForest(scene,addMarker,{mesh,glow,stoneShape:shape,stone,random,scope}):twins?makeTwins(scene,addMarker,{mesh,glow,tube,stoneShape:shape,stone}):buildBridge(scene,addMarker,{routes,circle,glow,mesh,stoneShape:shape,stone,dark,gold,brightGold,random,tube});
  const castleGarden=stage.castleIsland?makeCastleGarden(scene,stage.castleIsland,startingMeadow,scope):null;
  if(castleGarden)islandAssets.ready.then(()=>{if(scope.active)castleGarden.plantDistant(islandAssets.group);});
  const updateGrass=castleGarden?(...args)=>{islandGrass(...args);castleGarden.update(...args);}:islandGrass;
  const altars=level===9?[]:routes.map((r,i)=>{
    const group=new T.Group();
    group.position.set(r.x,0,r.z);
    scene.add(group);
    const light=glow(r.color,2);
    mesh(group,shape(2.55,1.86,.13,.13),stone,0,-.13,0,true);
    const ring=circle(group,.93,light,0,.065,0);
    const plinth=mesh(group,shape(1.02,.56,1.06,.12),side,0,.02,0,true);
    plinth.rotation.z=(i-1)*-.095;
    if(LEVEL_ART[level]){
      // 第一关：用 Blender 石碑替换方块碑身，保留 plinth 作为不可见的点击/碰撞体
      const hidden=new T.MeshBasicMaterial({visible:false});
      scope.own(hidden);
      if(!LEVEL_ART[level].landmark)plinth.material=hidden;
      loadStele(i).then(s=>{
        if(!s||!scope.active)return;
        plinth.material=hidden;s.rotation.z=(i-1)*-.05;group.add(s);
        if(group.userData.sealMaterial)s.traverse(o=>{if(o.isMesh)o.material=group.userData.sealMaterial;});
      });
    }
    mesh(group,new T.BoxGeometry(.043,.67,.035),light,0,.58,.34);
    const core=mesh(group,new T.OctahedronGeometry(.22),light,0,1.44,0);
    core.scale.y=1.5;
    for(const side of [-1,1]) mesh(group,new T.OctahedronGeometry(.07),light,side*.39,1.34,0);
    const rail=r.style==='split'?[[-.57,-.12],[.12,.57]]:r.style==='middle'?[[-.33,.33]]:r.style==='solid'?[[-.57,.57]]:[[.1,.57]];
    for(const [a,b] of rail)tube(group,[new T.Vector3(a,1.19,.38),new T.Vector3((a+b)/2,1.26,.42),new T.Vector3(b,1.19,.38)],.021,light,14);
    addMarker(r.interval,new T.Vector3(r.x,2.27,r.z),'altar',r.color,r);
    return {group,core,ring,light};
  });
  for(let i=0;i<(chapter||vault||mirror||forest||LEVEL_ART[level]?0:13);i++){
    const x=(i%2?-1:1)*(14+random()*100);
    const z=-22-random()*147;
    const y=-15+random()*13;
    const scale=2+random()*7;
    mesh(scene,shape(scale*2.5,scale*2,scale*.5,.3),side,x,y,z);
    for(let j=0;j<3;j++) {
      const h=scale*(.65+random()*.73);
      const t=mesh(scene,new T.CylinderGeometry(scale*.13,scale*.22,h,6),side,x+(j-1)*scale*.52,y+scale*.5+h*.5,z);
      t.rotation.z=(random()-.5)*.09;
      mesh(scene,new T.ConeGeometry(scale*.28,scale*.76,6),moss,t.position.x,t.position.y+h*.5,z);
    }
  }
  return {axis:stage.axis,forestPortal:stage.portal,castleGarden,castleIsland:stage.castleIsland,artReady:islandAssets?.ready,get morningRuins(){return islandAssets?.group.getObjectByName('MorningRuins');},updateGrass,updateTrees, piers:stage.piers,bridge:stage.bridge,altarGroups:altars.map(a=>a.group),endSlabs:stage.endSlabs,rock:stage.rock, fly:stage.fly, update(time,camera,near,selected){
    atmosphere(time);
    sky.update(time,camera);
    stage.update(time,selected);
    altars.forEach(({core,ring,light},i)=>{
      core.position.y=1.46+Math.sin(time*2+i)*.12;
      core.rotation.y=time*1.45+i;
      ring.scale.setScalar(near===i?1.06+.04*Math.sin(time*8):1);
      if(forest&&altars[i].group.userData.sealMaterial){
        core.visible=false;
        light.color.set('#667487').multiplyScalar(.38+(altars[i].group.userData.sealPulse||0)*.84);
      }else{
        light.color.set(routes[i].color).multiplyScalar(forest&&stage.axis.restored?3.8:selected===i?5:near===i?3.4:1.7);
      }
    });
  }};
}




