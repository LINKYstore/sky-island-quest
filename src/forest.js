import * as T from 'three';
import {dressRainKeeper} from './art/rainKeeper.js';
import {makeResonanceAxis} from './resonanceAxis.js';
import {makeForestPortal} from './forestPortal.js';

export const center=4, radius=5, left=center-radius, right=center+radius;
export const forestChoices=[
  ['左界碑','[-1, 9]','middle'],
  ['中界碑','[9, +∞)','short'],
  ['右界碑','[-9, 1]','offset']
];
export function makeForest(scene,mark,{mesh,glow,stoneShape,stone,random,scope}){
  const axis=makeResonanceAxis(scene,mark,{mesh,glow,stoneShape,stone,scope},center,radius);
  const {z,span}=axis;
  const portal=makeForestPortal(scene,z,scope);

  const gold=glow('#ffcd66',2.6), aqua=glow('#6dffe2',1.55);
  const rock=stone.clone();
  rock.color.set(0x447782);
  const orb=new T.SphereGeometry(.32,18,12);
  const spirit=new T.Group();
  scene.add(spirit);
  spirit.position.set(0,0,z-.55);
  const fallback=new T.Group();spirit.add(fallback);
  const robe=glow('#83ffea',1.6);
  mesh(fallback,new T.CylinderGeometry(.42,1.05,2.65,18),robe,0,1.48,0);
  mesh(fallback,orb,gold,0,3.32,0).scale.setScalar(1.48);
  mesh(spirit,new T.TorusGeometry(.98,.024,8,72),gold,0,2.88,-.49);
  for(const side of [-1,1]){
    mesh(fallback,new T.CapsuleGeometry(.17,1.18),robe,side*.96,2.35,0).rotation.z=side*1.18;
    for(let i=0;i<3;i++){
      const plume=mesh(fallback,new T.OctahedronGeometry(.38),gold,side*(.95+i*.34),2.97-i*.33,-.34);
      plume.scale.set(.5,3,.5);
      plume.rotation.z=-side*(.5+i*.24);
    }
  }
  const animateKeeper=dressRainKeeper(spirit,fallback,scope);
  for(let i=0;i<44;i++){
    const x=(i%2?1:-1)*(5.1+random()*1.55), depth=1+random()*7;
    const h=.15+random()*.64;
    mesh(scene,new T.CylinderGeometry(.035,.08,h,7),rock,x,h/2,depth);
    mesh(scene,new T.SphereGeometry(h*.47,12,7,0,Math.PI*2,0,Math.PI/2),i%4?aqua:gold,x,h,depth).scale.y=.84;
  }
  const rain=new T.Group();
  scene.add(rain);
  const drops=[];
  for(let i=0;i<550;i++){
    const x=(i%2?1:-1)*(span+random()*10), y=random()*15, depth=z+random()*11-5;
    drops.push(x,y,depth,x-.035,y-.43,depth);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(drops,3));
  rain.add(new T.LineSegments(geometry,new T.LineBasicMaterial({color:0x9deaff,transparent:true,opacity:.32})));

  function update(time){
    const rainPoints=geometry.attributes.position;
    for(let i=0;i<rainPoints.count;i+=2){
      const y=15-((time*7+drops[i*3+1])%15);
      rainPoints.setY(i,y);
      rainPoints.setY(i+1,y-.43);
    }
    rainPoints.needsUpdate=true;
    spirit.visible=axis.restored;
    animateKeeper(time,axis.restored);
    spirit.position.y=.12+.09*Math.sin(time*1.9);
    axis.animate(time);
    portal.update(time);
  }
  spirit.visible=false;
  return {axis,portal,update};
}
