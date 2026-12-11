import { mkdir, rename, writeFile, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { Document, NodeIO } from '@gltf-transform/core';
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const recipes = [
  { id:'blacksmith', job:'光锻工坊铁匠', build:[1.16,1.02,1.12], head:1.04, hat:'goggles', prop:'hammer',
    cloak:0x842e37, lining:0xd45438, cloth:0x522b30, trim:0xf5ac4a, glow:0xff9a42 },
  { id:'mage', job:'星辉秘术屋魔法师', build:[.91,1.12,.95], head:.96, hat:'crescent', prop:'staff',
    cloak:0x383569, lining:0x6764b8, cloth:0x253152, trim:0x9ab9ff, glow:0xad91ff },
  { id:'innkeeper', job:'云栖旅店老板', build:[1.09,.95,1.1], head:1.08, hat:'beanie', prop:'lantern',
    cloak:0xbf601e, lining:0xeeac52, cloth:0x79513a, trim:0xffcf79, glow:0xffbb50 },
  { id:'cartographer', job:'云游制图师先祖', build:[.95,1.04,.97], head:1, hat:'feather', prop:'scroll',
    cloak:0x216d57, lining:0x56b994, cloth:0x2e504d, trim:0xd2edac, glow:0xa7f7d3 }
];

const box = (w,h,d) => new T.BoxGeometry(w,h,d);
const cylinder = (top,bottom,h,sides=8) => new T.CylinderGeometry(top,bottom,h,sides);
const orb = r => new T.IcosahedronGeometry(r,1);
const gem = r => new T.OctahedronGeometry(r);
const ring = (r,t,sides=12,arc=Math.PI*2) => new T.TorusGeometry(r,t,5,sides,arc);
const wave = t => Math.sin(t*2*Math.PI);

function createCharacter(recipe) {
  const doc = new Document();
  const buffer = doc.createBuffer();
  const scene = doc.createScene(recipe.job);
  const bones = new Map();
  const inverseBinds = [];
  const [width,height,depth] = recipe.build;
  const proportions = new T.Vector3(width,height,depth);
  const scale = new T.Matrix4().makeScale(width,height,depth);
  const point = (x,y,z) => new T.Vector3(x,y,z).multiply(proportions);
  const skin = doc.createSkin('Traveler Rig');

  function joint(name, parent, at) {
    const parentBone = bones.get(parent);
    const world = point(...at);
    const local = world.clone().sub(parentBone?.world ?? new T.Vector3());
    const node = doc.createNode(name).setTranslation(local.toArray());
    (parentBone?.node ?? scene).addChild(node);
    bones.set(name,{ node, local, world, index:bones.size });
    skin.addJoint(node);
    inverseBinds.push(...new T.Matrix4().makeTranslation(-world.x,-world.y,-world.z).toArray());
    return node;
  }

  skin.setSkeleton(joint('Hips',null,[0,.54,0]));
  joint('Spine','Hips',[0,.8,0]);
  joint('Head','Spine',[0,1.22,0]);
  for(const [side,sign] of [['L',-1],['R',1]]) {
    joint('UpperArm'+side,'Spine',[sign*.27,1.04,0]);
    joint('Forearm'+side,'UpperArm'+side,[sign*.32,.84,.025]);
    joint('Hand'+side,'Forearm'+side,[sign*.34,.66,.07]);
    joint('Thigh'+side,'Hips',[sign*.11,.52,0]);
    joint('Shin'+side,'Thigh'+side,[sign*.11,.29,0]);
    joint('Foot'+side,'Shin'+side,[sign*.11,.115,0]);
  }
  joint('CapeRoot','Spine',[0,1.09,-.15]);
  joint('CapeMid','CapeRoot',[0,.75,-.25]);
  joint('CapeHem','CapeMid',[0,.45,-.36]);
  joint('Relic','HandL',[-.34,1.17,.28]);

  const accessor = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
  skin.setInverseBindMatrices(accessor('MAT4',new Float32Array(inverseBinds)));

  function material(name,hex,{ light=0, doubleSided=false, metal=0 }={}) {
    const rgb = new T.Color(hex).toArray();
    const mat = doc.createMaterial(name).setBaseColorFactor([...rgb,1]).setRoughnessFactor(.7)
      .setMetallicFactor(metal).setDoubleSided(doubleSided);
    if(light) mat.setEmissiveFactor(rgb.map(component=>component*light));
    return mat;
  }
  const palette = {
    cloth:material('Tunic',recipe.cloth), cloak:material('Cape Outer',recipe.cloak,{doubleSided:true}),
    lining:material('Cape Border',recipe.lining,{doubleSided:true}), trim:material('Trim',recipe.trim,{metal:.22}),
    light:material('Luminous Inlay',recipe.glow,{light:.82}), mask:material('Glazed Porcelain',0xffeddd),
    dark:material('Leather and Mask Openings',0x292132), leather:material('Leather',0x643e37),
    paper:material('Parchment',0xffdd9e), lens:material('Smoked Glass',0x6e4345,{metal:.25})
  };
  const batches = new Map();
  function add(geometry,mat,bind,at=[0,0,0],size=[1,1,1],angles=[0,0,0]) {
    geometry.deleteAttribute('uv');
    if(!geometry.index) geometry.setIndex(Array.from({length:geometry.attributes.position.count},(_,i)=>i));
    const transform = new T.Matrix4().compose(new T.Vector3(...at),
      new T.Quaternion().setFromEuler(new T.Euler(...angles)),new T.Vector3(...size));
    geometry.applyMatrix4(scale.clone().multiply(transform));
    const joints = [], weights = [];
    for(let i=0;i<geometry.attributes.position.count;i++) {
      const influences = typeof bind==='string' ? [[bind,1]] : bind(i);
      joints.push(...influences.map(([name,weight])=>weight>0?bones.get(name).index:0),...Array(4-influences.length).fill(0));
      weights.push(...influences.map(([,weight])=>weight),...Array(4-influences.length).fill(0));
    }
    geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4));
    geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
    if(!batches.has(mat)) batches.set(mat,[]);
    batches.get(mat).push(geometry);
  }

  add(cylinder(.20,.24,.39,10),'cloth','Spine',[0,.88,0],[1,1,.76]);
  add(cylinder(.18,.27,.26,10),'cloth','Hips',[0,.61,0],[1,1,.78]);
  add(cylinder(.193,.218,.075,10),'leather','Hips',[0,.69,0],[1,1,.84]);
  add(box(.104,.08,.036),'trim','Hips',[0,.69,.184]);
  add(cylinder(.26,.30,.085,10),'cloak','Spine',[0,1.065,0],[1,1,.77]);
  add(gem(.077),'trim','Spine',[0,1.016,.223],[1,1.17,.46]);
  add(gem(.04),'light','Spine',[0,1.017,.255],[1,1.2,.53]);

  for(const [side,sign] of [['L',-1],['R',1]]) {
    add(cylinder(.095,.072,.23,7),'cloak','UpperArm'+side,[sign*.295,.947,.015],[1,1,1],[0,0,sign*.24]);
    add(cylinder(.070,.055,.18,7),'cloth','Forearm'+side,[sign*.33,.76,.044],[1,1,1],[-.24,0,sign*.1]);
    add(cylinder(.067,.06,.045),'trim','Forearm'+side,[sign*.338,.695,.06],[1,1,1],[-.24,0,0]);
    add(orb(.069),'dark','Hand'+side,[sign*.34,.652,.073],[.86,1,.86]);
    add(cylinder(.076,.058,.26,7),'cloth','Thigh'+side,[sign*.11,.397,0]);
    add(cylinder(.059,.064,.20,7),'leather','Shin'+side,[sign*.11,.207,0]);
    add(orb(.106),'dark','Foot'+side,[sign*.11,.089,.053],[.71,.84,1.42]);
    add(box(.132,.029,.21),'leather','Foot'+side,[sign*.11,.034,.06]);
  }

  const head = (geometry,mat,x,y,z,size,angles) =>
    add(geometry,mat,'Head',[x*recipe.head,1.22+(y-1.22)*recipe.head,z*recipe.head],
      (size??[1,1,1]).map(v=>v*recipe.head),angles);
  head(orb(.225),'dark',0,1.365,-.006,[1,1.05,.93]);
  head(orb(.197),'mask',0,1.351,.105,[.91,.98,.68]);
  for(const side of [-1,1]) {
    head(orb(.042),'dark',side*.073,1.37,.229,[.84,.48,.26],[0,side*.2,side*.15]);
    head(gem(.017),'light',side*.074,1.371,.240,[.95,.68,.37]);
    head(gem(.038),'light',side*.113,1.316,.209,[.26,1,.27],[0,side*.52,-side*.61]);
  }
  head(gem(.035),'light',0,1.448,.230,[.61,1,.29]);
  head(gem(.019),'trim',0,1.269,.211,[1,.46,.3]);

  switch(recipe.hat) {
    case 'goggles':
      head(cylinder(.152,.218,.094,10),'leather',0,1.53,0,[1,1,.96]);
      for(const side of [-1,1]) {
        head(ring(.059,.014),'trim',side*.072,1.526,.183);
        head(orb(.057),'lens',side*.072,1.526,.178,[.94,1,.38]);
        head(box(.035,.008,.012),'mask',side*.072,1.54,.203,[1,1,1],[0,0,.38]);
      }
      head(box(.045,.022,.025),'trim',0,1.526,.177);
      break;
    case 'crescent':
      head(cylinder(.29,.32,.045,12),'cloak',0,1.53,0,[1,1,.92],[.05,0,-.09]);
      head(cylinder(.062,.18,.23,9),'cloak',.021,1.653,-.018,[1,1,1],[.15,0,-.19]);
      head(new T.ConeGeometry(.066,.19,8),'lining',.075,1.822,-.038,[1,1,1],[.35,0,-.48]);
      head(cylinder(.149,.17,.035,10),'trim',.013,1.598,-.005,[1,1,1],[.13,0,-.17]);
      head(ring(.047,.014,12,Math.PI*1.43),'light',.012,1.677,.141,[1,1,1],[0,0,.76]);
      head(gem(.028),'light',-.15,1.57,.143);
      break;
    case 'beanie':
      head(orb(.205),'lining',0,1.543,-.012,[1.04,.69,1]);
      head(cylinder(.197,.208,.072,14),'cloak',0,1.49,0);
      for(let i=0;i<14;i++) {
        const a=i*2*Math.PI/14;
        head(box(.015,.058,.018),'lining',Math.sin(a)*.202,1.49,Math.cos(a)*.202,[1,1,1],[0,a,0]);
      }
      head(orb(.069),'paper',.01,1.695,-.02);
      break;
    case 'feather':
      head(cylinder(.21,.252,.049,10),'leather',0,1.515,0,[1,1,.91],[0,0,.10]);
      head(cylinder(.138,.19,.122,10),'cloak',0,1.575,0,[1,1,.92],[0,0,.10]);
      head(cylinder(.178,.197,.023,10),'trim',0,1.542,0,[1,1,.92],[0,0,.10]);
      head(gem(.192),'light',.178,1.705,-.028,[.28,1,.20],[.26,0,-.55]);
      head(gem(.113),'lining',.146,1.644,.011,[.25,1,.26],[.25,0,-.56]);
      break;
  }

  switch(recipe.prop) {
    case 'hammer':
      add(cylinder(.036,.039,.45),'leather','HandL',[-.355,.772,.095],[1,1,1],[.58,0,.19]);
      add(box(.27,.139,.14),'dark','HandL',[-.389,.957,.217],[1,1,1],[.2,0,.17]);
      for(const side of [-1,1]) add(box(.042,.154,.152),'trim','HandL',[-.389+side*.123,.957+side*.02,.217]);
      add(gem(.061),'light','HandL',[-.387,.955,.295],[.86,1,.35]);
      break;
    case 'staff':
      add(cylinder(.027,.043,.91),'leather','HandL',[-.375,.722,.149],[1,1,1],[.33,0,.11]);
      add(ring(.093,.014),'trim','HandL',[-.423,1.178,.295]);
      add(gem(.077),'light','Relic',[-.423,1.23,.295],[.8,1.42,.89]);
      add(gem(.024),'trim','Relic',[-.48,1.318,.301]);
      break;
    case 'lantern':
      add(ring(.07,.013,10),'trim','HandL',[-.348,.626,.12],[.77,1,1]);
      add(cylinder(.079,.094,.19,6),'light','HandL',[-.348,.474,.12]);
      add(cylinder(.052,.105,.047,6),'trim','HandL',[-.348,.587,.12]);
      add(cylinder(.101,.09,.039,6),'leather','HandL',[-.348,.365,.12]);
      for(let i=0;i<6;i++) {
        const a=i*Math.PI/3;
        add(box(.015,.205,.015),'trim','HandL',[-.348+.09*Math.sin(a),.479,.12+.09*Math.cos(a)]);
      }
      break;
    case 'scroll':
      add(cylinder(.063,.064,.36,10),'paper','HandL',[-.35,.695,.143],[1,1,1],[.35,0,-.91]);
      add(cylinder(.068,.068,.064,10),'cloak','HandL',[-.35,.695,.143],[1,1,1],[.35,0,-.91]);
      add(gem(.045),'light','HandL',[-.35,.699,.208],[.9,1,.44]);
      break;
  }

  // Shared vertices across the cape use two adjacent spine joints for continuous folds.
  const cape = new T.PlaneGeometry(1,1,10,12);
  const positions = cape.attributes.position;
  const rows = [];
  for(let i=0;i<positions.count;i++) {
    const u=positions.getX(i)*2, v=.5-positions.getY(i);
    const edge=Math.abs(u);
    rows.push(v);
    positions.setXYZ(i,u*(.264+.17*v),1.095-v*(.81-.105*edge),-.116-v*.31-.068*(1-edge*edge)+Math.cos(u*14)*v*.019);
  }
  cape.computeVertexNormals();
  const capeWeights = i => {
    const v=rows[i]*2;
    return v<=1 ? [['CapeRoot',1-v],['CapeMid',v]] : [['CapeMid',2-v],['CapeHem',v-1]];
  };
  const indices = cape.index.array;
  const outer=[], border=[];
  for(let i=0;i<indices.length;i+=6) {
    const row=Math.floor(i/60), col=i/6%10;
    (row===0||row>=11||col===0||col===9 ? border : outer).push(...indices.slice(i,i+6));
  }
  const edge = cape.clone().setIndex(border);
  cape.setIndex(outer);
  add(cape,'cloak',capeWeights);
  add(edge,'lining',capeWeights);

  const mesh = doc.createMesh(recipe.job);
  for(const [key,geometries] of batches) {
    const combined=mergeGeometries(geometries);
    const primitive=doc.createPrimitive().setMaterial(palette[key])
      .setIndices(accessor('SCALAR',combined.index.array))
      .setAttribute('POSITION',accessor('VEC3',combined.attributes.position.array))
      .setAttribute('NORMAL',accessor('VEC3',combined.attributes.normal.array))
      .setAttribute('JOINTS_0',accessor('VEC4',combined.attributes.skinIndex.array))
      .setAttribute('WEIGHTS_0',accessor('VEC4',combined.attributes.skinWeight.array));
    mesh.addPrimitive(primitive);
  }
  for(const [name,mat] of Object.entries(palette))if(!batches.has(name))mat.dispose();
  scene.addChild(doc.createNode('Skinned Outfit').setMesh(mesh).setSkin(skin));
  bakeAnimations(doc,bones,accessor);
  return doc;
}

function bakeAnimations(doc,bones,accessor) {
  const euler = new T.Euler(), quaternion = new T.Quaternion();
  for(const [name,duration,samples] of [['Idle',3.2,48],['Wave',2,40],['Walk',1.08,32]]) {
    const clip=doc.createAnimation(name);
    const time=accessor('SCALAR',Float32Array.from({length:samples+1},(_,i)=>duration*i/samples));
    function track(bone,path,evaluate) {
      const {node,local}=bones.get(bone);
      const values=[];
      for(let i=0;i<=samples;i++) {
        const value=evaluate(i===samples?0:i/samples);
        const frame=path==='rotation'
          ? quaternion.setFromEuler(euler.set(...value)).toArray()
          : value.map((offset,axis)=>local.getComponent(axis)+offset);
        values.push(...frame);
      }
      const output=accessor(path==='rotation'?'VEC4':'VEC3',new Float32Array(values));
      const sampler=doc.createAnimationSampler().setInput(time).setOutput(output).setInterpolation('LINEAR');
      clip.addSampler(sampler).addChannel(doc.createAnimationChannel()
        .setSampler(sampler).setTargetNode(node).setTargetPath(path));
    }
    const walking=name==='Walk', waving=name==='Wave';
    track('Hips','translation',p=>[walking?.025*wave(p):0,walking?.052*wave(p)**2:.016*wave(p),0]);
    track('Spine','rotation',p=>[walking?.10:.026*wave(p),.055*wave(p),walking?.07*wave(p):0]);
    track('Head','rotation',p=>[.032*wave(p+.1),.064*wave(p+.17),waving?-.085*wave(p):.022*wave(p)]);
    for(const [side,sign] of [['L',-1],['R',1]]) {
      const stride=p=>sign*wave(p);
      const greeting=p=>waving&&sign===1 ? Math.sin(Math.PI*p)**.6 : 0;
      track('UpperArm'+side,'rotation',p=>[sign<0?-.22:(walking?-.49*stride(p):-.04),0,sign*.126+1.58*greeting(p)]);
      track('Forearm'+side,'rotation',p=>[sign<0?-.27:(walking?-.18:-.10),0,.59*greeting(p)]);
      track('Hand'+side,'rotation',p=>[0,.36*greeting(p)*wave(p*3),.29*greeting(p)*wave(p*3)]);
      track('Thigh'+side,'rotation',p=>[walking?.54*stride(p):0,0,0]);
      track('Shin'+side,'rotation',p=>[walking?.59*Math.max(0,-stride(p+.1)):0,0,0]);
      track('Foot'+side,'rotation',p=>[walking?-.28*Math.max(0,-stride(p)):0,0,0]);
    }
    for(const [i,bone] of ['CapeRoot','CapeMid','CapeHem'].entries()) {
      track(bone,'rotation',p=>[(walking?.12:0)+(.035+i*.024)*wave(p-i*.12),0,(.026+i*.019)*wave(p-i*.09)]);
    }
    track('Relic','translation',p=>[0,.047*wave(p),0]);
    track('Relic','rotation',p=>[0,.38*wave(p),.14*wave(p+.1)]);
  }
}

const output = fileURLToPath(new URL('../public/models/',import.meta.url));
await mkdir(output,{recursive:true});
const io = new NodeIO();
for(const recipe of recipes) {
  const doc=createCharacter(recipe);
  const data=await io.writeBinary(doc);
  const file=`npc_${recipe.id}.glb`;
  const target=output+file, temporary=target+`.${process.pid}.tmp`;
  try {
    await writeFile(temporary,data);
    await rename(temporary,target);
  } finally {
    await rm(temporary,{force:true});
  }
  const names=doc.getRoot().listAnimations().map(clip=>clip.getName());
  console.log(`${file}  ${(data.byteLength/1024).toFixed(1)} KiB  [${names.join(', ')}]`);
}


