import * as T from 'three';
import {makeWrapCape} from './wrapCape.js';
import {bindFlightCape} from './flightCape.js';

export function makeBlacksmithFlightCape(model,joints,sparks,owned){
  const chest=joints.get('spine2')??joints.get('chest');
  if(!chest)throw Error('铁匠模型缺少胸部骨骼');
  const mount=new T.Group();
  chest.getWorldQuaternion(mount.quaternion).invert();
  mount.position.set(0,.015,0).applyQuaternion(mount.quaternion);
  chest.add(mount);
  const cloth=makeWrapCape(mount,model,{color:'#ffffff',hem:'#ffffff',trim:'#ffffff'});
  const {cape,emblem}=cloth;
  // The fully authored Tripo body stays intact. Its cape supplies a separate
  // flight target so it can use the same color and particle binding as the dress.
  cape.material.name='Cape_Mat';
  cape.material.vertexColors=false;
  const {geometry}=cape;
  const positions=geometry.attributes.position, uv=geometry.attributes.uv;
  const wing=new T.Float32BufferAttribute(positions.count*3,3);
  wing.name='FlightSpread';
  geometry.morphAttributes.position=[wing];
  cape.updateMorphTargets();
  for(const mesh of [cape,emblem]){
    owned.add(mesh.geometry);
    owned.add(mesh.material);
  }

  function makeWingTarget(){
    cloth.update(0);
    const fabric=new T.Float32BufferAttribute(positions.count*2,2);
    for(let i=0;i<wing.count;i++){
      const v=1-uv.getY(i), span=uv.getX(i)*2-1;
      const side=Math.abs(span);
      const curve=Math.sin(side*4+v*5)*v*side;
      fabric.setXY(i,v,v);
      wing.setXYZ(i,
        -span*(.74+.40*Math.sin(v*Math.PI)-.29*v),
        .09+.048*side-v*(.25+.11*side)+curve*.045,
        -.17-.39*side-.25*v+curve*.024);
    }
    geometry.setAttribute('capeFabric',fabric);
  }
  makeWingTarget();
  const flight=bindFlightCape(model,sparks);
  return {
    setTheme(theme){
      flight.setTheme(theme);
      emblem.material.emissive.set(theme.edge);
    },
    update(time,dt,flying,diving){
      // Three uploads morph positions once. Folded cloth still moves and
      // gives way to the fixed projected wing silhouette as it opens.
      cloth.update(time);
      flight.update(time,dt,flying,diving);
      emblem.visible=cape.morphTargetInfluences[0]<.32;
      cape.castShadow=cape.morphTargetInfluences[0]<.20;
    }
  };
}
