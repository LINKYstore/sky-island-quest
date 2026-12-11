import * as T from 'three';
import {makeTraveler} from './traveler.js';
import {CHUNK_SIZE, TERRAIN_STEP, chunkRandom, getTerrainHeight, streamChunks, terrainVertexHeight} from './utils/infiniteTerrain';

const roadZ=(x,row)=>row*CHUNK_SIZE+10+4*Math.sin(x/23+row*.83);
export function wildernessRoadDistance(x,z){
  return Math.hypot(x,z)>27?Math.abs(z-roadZ(x,Math.floor(z/CHUNK_SIZE))):Infinity;
}

const warm=new T.Color(0xa5b8a1), cool=new T.Color(0x658e51), paving=new T.Color(0xb6b1a2);
const color=new T.Color();

function groundGeometry(cx,cz,vertex,occupied){
  const n=CHUNK_SIZE/TERRAIN_STEP, positions=[], colors=[], normals=[], indices=[];
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
    const x=cx*CHUNK_SIZE+i*TERRAIN_STEP,z=cz*CHUNK_SIZE+j*TERRAIN_STEP;
    const y=vertex(x,z);
    positions.push(i*TERRAIN_STEP,y,j*TERRAIN_STEP);
    const dx=vertex(x+1,z)-vertex(x-1,z);
    const dz=vertex(x,z+1)-vertex(x,z-1);
    const length=Math.hypot(dx,2,dz);
    normals.push(-dx/length,2/length,-dz/length);
    const blend=.46+.19*Math.sin(x*.19+z*.13)+.14*Math.cos(z*.38-x*.23);
    color.copy(cool).lerp(warm,blend);
    if(length>2.35)color.lerp(paving,Math.min(.82,(length-2.35)*.35));
    const path=occupied(x,z)?Infinity:wildernessRoadDistance(x,z);
    if(path<1.6){
      const mortar=(Math.floor(z)%3===0 || Math.floor(x+(Math.floor(z)%2))%4===0);
      color.lerp(paving,(mortar?.52:.93)*Math.min(1,1.6-path+.35));
    }
    colors.push(color.r,color.g,color.b);
    if(i<n&&j<n){
      const a=j*(n+1)+i,b=a+1,c=a+n+1,d=c+1;
      indices.push(a,c,b,b,c,d);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  return geometry;
}

const signs=['往东三里，浮空鲸鱼观测台。听见鲸歌时，请记得抬头。','前方云风较急，请系好斗篷。飞走的帽子将在明早随风送回。','给路过的旅人：若迷了路，就沿着地上的星光慢慢走。'];
const tales=['我的斗篷原本只有一种颜色，每走过一座岛，风就替我添上一种。','山坡上的蘑菇会把白天攒下的光借给晚归的旅人。走过时轻一点，它们也要睡觉。','云鲸从不看路标。它们认得每座岛落在云上的影子。'];

export function makeWilderness(scene,trees,{vertex=terrainVertexHeight,occupied=()=>false}={}){
  const sampleGround=(x,z)=>getTerrainHeight(x,z,vertex);
  const surface=new T.MeshStandardMaterial({vertexColors:true,roughness:1});
  const box=new T.BoxGeometry(), cone=new T.ConeGeometry(1,1,7);
  const trunk=new T.CylinderGeometry(.65,1,1,6), isletTop=new T.IcosahedronGeometry(1);
  const dome=new T.SphereGeometry(1,8,5,0,Math.PI*2,0,Math.PI/2);
  const crystal=new T.OctahedronGeometry(1);
  const wood=new T.MeshStandardMaterial({color:0x78523a});
  const copper=new T.MeshStandardMaterial({color:0xb97650});
  const light=new T.MeshStandardMaterial({color:0xffdf9c,emissive:0xff904d,emissiveIntensity:2});
  const mushroom=new T.MeshStandardMaterial({color:0xc8baff,emissive:0x9b72eb,emissiveIntensity:1.65,flatShading:true});
  const rock=new T.MeshStandardMaterial({color:0x8495ac,flatShading:true});
  const islandGrass=new T.MeshStandardMaterial({color:0x9faeba,flatShading:true});
  const dummy=new T.Object3D();

  function part(parent,geometry,material,x,y,z,sx,sy,sz){
    const mesh=new T.Mesh(geometry,material);
    mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);
    parent.add(mesh);
    return mesh;
  }

  function load(cx,cz){
    const root=new T.Group();
    const x0=cx*CHUNK_SIZE,z0=cz*CHUNK_SIZE;
    root.position.set(x0,0,z0);scene.add(root);
    const geometry=groundGeometry(cx,cz,vertex,occupied);
    const ground=new T.Mesh(geometry,surface);ground.receiveShadow=true;root.add(ground);
    const random=chunkRandom(cx,cz);
    const [signRoll,chestRoll,travelerRoll]=[random(),random(),random()];
    const points=[], actors=[], instances=new Set();
    const plantings=[],stems=[],caps=[];
    function tree(x,z,h){
      const variety=chunkRandom(Math.round((x0+x)*11),Math.round((z0+z)*11))();
      const kind=variety<.07?'blossom':variety<.54?'oak':'bush';
      if(plantings.some(tree=>Math.hypot(tree.x-x,tree.z-z)<2.55))return;
      plantings.push({x,z,kind,scale:.62+h*.18});
    }
    function batch(shape,material,placements){
      if(!placements.length)return;
      const mesh=new T.InstancedMesh(shape,material,placements.length);
      placements.forEach(([x,y,z,sx,sy,sz],i)=>{
        dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);dummy.updateMatrix();
        mesh.setMatrixAt(i,dummy.matrix);
      });
      mesh.computeBoundingSphere();root.add(mesh);instances.add(mesh);
    }
    function point(kind,x,z,label){
      const object=new T.Group(),wx=x0+x,wz=z0+z;
      object.position.set(x,sampleGround(wx,wz),z);root.add(object);
      const target={kind,object,position:new T.Vector3(wx,object.position.y,wz),id:cx+':'+cz+':'+kind,label};
      points.push(target);
      return target;
    }

    const signX=12,signZ=roadZ(x0+signX,cz)-z0+2.8;
    if((cx===2&&cz===0 || signRoll<.26)&&Math.hypot(x0+signX,z0+signZ)>36){
      const target=point('sign',signX,signZ,'星光许愿风车');
      target.line=cx===2&&cz===0?signs[0]:signs[Math.floor(random()*signs.length)];
      const p=target.object;
      part(p,trunk,copper,0,1.5,0,.78,3,.78);
      part(p,cone,wood,0,3.21,0,1,1.05,1);
      part(p,box,wood,1.75,.9,.2,.16,1.8,.15);
      part(p,box,copper,1.75,1.6,.2,1.22,.42,.17);
      part(p,crystal,light,1.75,2.03,.2,.16,.23,.16);
      const rotor=new T.Group();rotor.position.set(0,2.83,.71);p.add(rotor);target.rotor=rotor;
      part(rotor,crystal,light,0,0,0,.19,.19,.18);
      for(let i=0;i<4;i++){
        const spoke=new T.Group();spoke.rotation.z=i*Math.PI/2;rotor.add(spoke);
        part(spoke,box,wood,0,.7,0,.085,1.42,.07);
        part(spoke,box,light,.22,.92,0,.37,.91,.06);
      }
    }

    const chestX=22+random()*9,chestZ=21+random()*12;
    if((cx===2&&cz===0 || chestRoll<.38)&&Math.hypot(x0+chestX,z0+chestZ)>36){
      const target=point('chest',chestX,chestZ,'野外星光宝箱');
      tree(chestX+1.15,chestZ,2.9);
      part(target.object,box,wood,0,.25,0,.89,.49,.66);
      const lid=new T.Group();lid.position.set(0,.49,-.32);target.object.add(lid);target.lid=lid;
      part(lid,box,copper,0,.09,.32,.95,.19,.7);
      part(lid,crystal,light,0,.01,.69,.12,.14,.075);
    }

    if((cx===2&&cz===0 || travelerRoll<.26)&&Math.hypot(x0+27,z0+10)>43){
      const target=point('traveler',27,roadZ(x0+27,cz)-z0,'彩斗篷旅人');
      target.line=tales[Math.floor(random()*tales.length)];
      const actor=makeTraveler(target.object);
      actor.root.traverse(o=>{
        if(o.material?.vertexColors){o.material.vertexColors=false;o.material.color.setHex(random()<.5?0x9e60ae:0x467eaa);}
      });
      actors.push(actor);
      target.actor=actor;
    }

    for(let i=0;i<22;i++){
      const x=1+random()*38,z=1+random()*38;
      const wx=x0+x,wz=z0+z;
      if(occupied(wx,wz)||Math.hypot(wx,wz)<29 || Math.abs(wz-roadZ(wx,cz))<2.4 ||
         points.some(p=>Math.hypot(p.object.position.x-x,p.object.position.z-z)<3.8))continue;
      if(i<13){tree(x,z,1.6+random()*2.7);continue;}
      for(let j=0;j<4;j++){
        const mx=x+(random()-.5)*1.6,mz=z+(random()-.5)*1.6;
        const y=sampleGround(x0+mx,z0+mz),h=.13+random()*.26;
        stems.push([mx,y+h*.5,mz,.07,h,.07]);
        caps.push([mx,y+h,mz,h*.77,h*.47,h*.77]);
      }
    }
    const removeTrees=trees.add(root,plantings);
    batch(trunk,wood,stems);
    batch(dome,mushroom,caps);

    // Fixed world positions keep the silhouettes still as the player travels.
    if(random()<.29){
      const x=6+random()*28,z=6+random()*28,r=4+random()*9,y=20+r*.7+random()*18;
      const underside=part(root,cone,rock,x,y-3,z,r,r*1.4,r*.8);
      underside.rotation.z=Math.PI;
      part(root,isletTop,islandGrass,x,y+r*.65-3,z,r,r*.22,r*.83);
    }
    return {root,geometry,instances,actors,points,cx,cz,removeTrees};
  }

  const chunks=streamChunks(load,chunk=>{
    chunk.removeTrees();
    chunk.root.removeFromParent();
    chunk.geometry.dispose();
    chunk.instances.forEach(mesh=>mesh.dispose());
    const geometries=new Set(),materials=new Set();
    chunk.actors.forEach(actor=>actor.root.traverse(object=>{
      if(!object.isMesh)return;
      geometries.add(object.geometry);
      materials.add(object.material);
    }));
    geometries.forEach(geometry=>geometry.dispose());
    materials.forEach(material=>material.dispose());
  });

  function teleport(position){
    const x=2*CHUNK_SIZE+12,z=roadZ(x,0)+1.2;
    position.set(x,sampleGround(x,z),z);
    chunks.update(x,z);
  }

  function update(t,position,inventory,dialogAnchor){
    chunks.update(position.x,position.z);
    let closest=null,best=2.9;
    for(const chunk of chunks.values())for(const point of chunk.points){
      if(point.rotor)point.rotor.rotation.z=t*.73;
      if(point.actor && point.position===dialogAnchor){
        point.actor.pose(t,.016,{stride:0});
      }else if(point.actor){
        const phase=t*.23+chunk.cx+chunk.cz;
        const x=chunk.cx*CHUNK_SIZE+27+6*Math.sin(phase);
        const z=roadZ(x,chunk.cz);
        point.position.set(x,sampleGround(x,z),z);
        point.object.position.set(x-chunk.cx*CHUNK_SIZE,point.position.y,z-chunk.cz*CHUNK_SIZE);
        const heading=Math.sign(Math.cos(phase));
        point.actor.root.rotation.y=Math.atan2(-heading,-heading*(roadZ(x+.5,chunk.cz)-roadZ(x-.5,chunk.cz)));
        point.actor.pose(t,.016,{stride:.38*Math.abs(Math.cos(phase))});
      }
      const distance=position.distanceTo(point.position);
      if(point.lid && point.opened===undefined)point.opened=inventory.hasWildChest(point.id);
      if(point.lid)point.lid.rotation.x=point.opened?-1.12:0;
      if(distance<best){closest=point;best=distance;}
    }
    return closest;
  }

  return {teleport,update};
}
