import * as T from 'three';
import {addCapeFabricCoordinates,applyCapeFabric} from './capeFabric.js';

const transitionSeconds=.25;
const isCapeMaterial=material=>material?.name?.toLowerCase().includes('cape_mat');

function findWingTips(capeMeshes){
  const tips=[null,null];
  const best=[-Infinity,-Infinity];
  const ground=new T.Vector3(), flown=new T.Vector3(), delta=new T.Vector3();
  for(const {mesh,index} of capeMeshes){
    const {geometry}=mesh;
    const base=geometry.attributes.position;
    const target=geometry.morphAttributes.position?.[index];
    if(!target)continue;
    const vertices=new Set();
    if(Array.isArray(mesh.material)&&geometry.groups.length){
      for(const group of geometry.groups){
        if(!isCapeMaterial(mesh.material[group.materialIndex]))continue;
        for(let i=group.start;i<group.start+group.count;i++)vertices.add(geometry.index?.getX(i)??i);
      }
    }else{
      for(let i=0;i<base.count;i++)vertices.add(i);
    }
    // Choose emitters from the authored extended cape. The render-time
    // position is sampled again after both morphing and skeletal animation.
    for(const vertex of vertices){
      ground.fromBufferAttribute(base,vertex);
      flown.fromBufferAttribute(target,vertex);
      if(geometry.morphTargetsRelative)flown.add(ground);
      delta.subVectors(flown,ground);
      if(delta.lengthSq()<1e-6)continue;
      const side=Number(flown.x>=0);
      const score=Math.abs(flown.x)+delta.length()*.55+Math.max(0,-delta.z)*.28;
      if(score>best[side]){
        best[side]=score;
        tips[side]={mesh,vertex};
      }
    }
  }
  return tips.filter(Boolean);
}

export function bindFlightCape(model,sparks){
  const materials=new Set(), bindings=[], capeMeshes=[];
  const trimColor=new T.Color();
  model.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const capeMaterials=[mesh.material].flat().filter(isCapeMaterial);
    const index=mesh.morphTargetDictionary?.FlightSpread;
    if(capeMaterials.length)addCapeFabricCoordinates(mesh.geometry,index);
    for(const material of capeMaterials)materials.add(material);
    if(index===undefined||mesh.morphTargetInfluences?.[index]===undefined)return;
    mesh.morphTargetInfluences[index]=0;
    bindings.push({mesh,index});
    if(capeMaterials.length)capeMeshes.push({mesh,index});
  });
  for(const material of materials)applyCapeFabric(material,trimColor);
  const tips=findWingTips(capeMeshes);
  const point=new T.Vector3(), trailColor=new T.Color();
  let value=0, target=0, start=0, elapsed=transitionSeconds, trailClock=0;
  return {
    setTheme({collar,hem,light,edge}){
      const cloth=new T.Color(collar).lerp(new T.Color(hem),.31);
      trimColor.set(edge).lerp(new T.Color('#ffcb72'),.33);
      for(const material of materials){
        material.color?.copy(cloth);
        if(material.emissive){
          material.emissive.set(light);
          material.emissiveIntensity=.043;
        }
      }
      trailColor.set(light).multiplyScalar(2.25);
    },
    update(time,dt,flying,diving){
      const next=flying?(diving?1.15:1):0;
      if(next!==target){
        start=value;
        elapsed=0;
        target=next;
      }
      elapsed=Math.min(transitionSeconds,elapsed+dt);
      value=T.MathUtils.lerp(start,target,T.MathUtils.smoothstep(elapsed,0,transitionSeconds));
      const ripple=target>1?Math.sin(time*8)*.012*T.MathUtils.smoothstep(value,1,1.15):0;
      const breeze=(.055+.025*Math.sin(time*2.2))*(1-T.MathUtils.smoothstep(value,0,.38));
      for(const {mesh,index} of bindings)mesh.morphTargetInfluences[index]=value+ripple+breeze;
      if(!sparks||!flying||value<.72||!tips.length){trailClock=0;return;}
      trailClock+=dt;
      if(trailClock<.036)return;
      trailClock=0;
      model.updateWorldMatrix(true,false);
      model.updateMatrixWorld(true);
      for(const {mesh,vertex} of tips){
        mesh.getVertexPosition(vertex,point);
        sparks.burst(point.applyMatrix4(mesh.matrixWorld),2,trailColor,.32,.03);
      }
    }
  };
}
