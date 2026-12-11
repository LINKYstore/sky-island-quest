import * as T from 'three';

// 先保留待机姿态的双脚落点，再根据髋部的新位置解两条腿的膝盖位置。
export function makeCrouchPose(model,joints){
  const hips=joints.get('hips');
  const legs=['left','right'].map(side=>({
    thigh:joints.get(side+'upleg'),shin:joints.get(side+'leg'),foot:joints.get(side+'foot'),
    ankle:new T.Vector3(),sole:new T.Quaternion(),bend:new T.Vector3(),
  }));
  const torso=[['spine',.44],['neck',.1],['rightarm',-.65],['rightforearm',-.45],['leftarm',-.3]]
    .filter(([name])=>joints.has(name)).map(([name,angle])=>({bone:joints.get(name),angle}));
  const bones=[...torso.map(part=>part.bone),...legs.flatMap(({thigh,shin,foot})=>[thigh,shin,foot])];
  if(bones.some(bone=>!bone))return null;
  const original=bones.map(bone=>bone.quaternion.clone());
  const hip=new T.Vector3(),knee=new T.Vector3(),axis=new T.Vector3(),pole=new T.Vector3(),local=new T.Vector3();
  const basis=new T.Quaternion(),turn=new T.Quaternion();
  let applied=false;

  function pointAt(bone,child,world){
    bone.worldToLocal(local.copy(world)).normalize();
    bone.quaternion.multiply(turn.setFromUnitVectors(axis.copy(child.position).normalize(),local));
  }
  return {
    restore(){
      if(applied)bones.forEach((bone,i)=>bone.quaternion.copy(original[i]));
      applied=false;
    },
    apply(weight){
      if(!weight)return;
      bones.forEach((bone,i)=>original[i].copy(bone.quaternion));
      applied=true;
      model.getWorldQuaternion(basis);
      for(const leg of legs){
        leg.thigh.getWorldPosition(hip);leg.shin.getWorldPosition(knee);
        leg.foot.getWorldPosition(leg.ankle);leg.foot.getWorldQuaternion(leg.sole);
        leg.upper=hip.distanceTo(knee);leg.lower=knee.distanceTo(leg.ankle);
        axis.subVectors(leg.ankle,hip).normalize();
        leg.bend.subVectors(knee,hip).addScaledVector(axis,-leg.bend.dot(axis)).normalize();
      }
      const length=legs[0].upper+legs[0].lower;
      hips.getWorldPosition(hip).add(local.set(0,-.57,-.16).applyQuaternion(basis).multiplyScalar(length*weight));
      hips.position.copy(hips.parent.worldToLocal(hip));
      for(const leg of legs){
        leg.thigh.getWorldPosition(hip);
        axis.subVectors(leg.ankle,hip);
        const span=Math.max(.0001,axis.length());axis.divideScalar(span);
        pole.set(0,0,1).applyQuaternion(basis);
        pole.lerpVectors(leg.bend,pole,T.MathUtils.smoothstep(weight,0,.5));
        pole.addScaledVector(axis,-pole.dot(axis)).normalize();
        const along=(leg.upper**2-leg.lower**2+span**2)/(2*span);
        const out=Math.sqrt(Math.max(0,leg.upper**2-along**2));
        knee.copy(hip).addScaledVector(axis,along).addScaledVector(pole,out);
        pointAt(leg.thigh,leg.shin,knee);pointAt(leg.shin,leg.foot,leg.ankle);
        leg.foot.quaternion.copy(leg.foot.parent.getWorldQuaternion(turn).invert()).multiply(leg.sole);
      }
      for(const {bone,angle} of torso){
        local.set(1,0,0).applyQuaternion(basis).applyQuaternion(bone.getWorldQuaternion(turn).invert());
        bone.rotateOnAxis(local,weight*angle);
      }
    },
  };
}
