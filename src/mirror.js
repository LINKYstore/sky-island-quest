import * as T from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { sound } from './audio.js';

export const proofs=[
  ['完整三步镜像心法','D = −D，f(−x) = −f(x)','proof'],
  ['凭直觉跳过证明步骤','奇函数','proof'],
  ['忘记负负得正','f(−x) = −x − 1/x','proof']
];
export const feedback=[null,
  ['还缺证明过程','直觉超准！你已经猜对它是奇函数了，但大题要写出“定义域对称”和“f(−x) = −f(x)”才能拿满步骤分哦！'],
  ['负负得正','小心！把 x 换成 −x 时，−1/(−x) 负负得正会变成 +1/x 哦，再试一次！']
];

const branch=Array.from({length:161},(_,i)=>{
  const x=.32+2.08*i/160;
  return [x,x-1/x];
});

export function makeMirror(scene,{mesh,glow,tube,stone}){
  const lake=new Reflector(new T.PlaneGeometry(180,180),{
    textureWidth:640,textureHeight:384,color:0xafa2df,clipBias:.004,multisample:0
  });
  lake.rotation.x=-Math.PI/2;
  lake.position.y=-.42;
  scene.add(lake);
  const gold=glow('#ffd08a',2.1);
  const basalt=stone.clone();
  basalt.color.set(0x9c87b6);
  const disk=new T.Group();
  disk.position.set(0,5.05,-15);
  disk.scale.setScalar(.78);
  scene.add(disk);
  mesh(disk,new T.CircleGeometry(6.1,128),new T.MeshBasicMaterial({color:0x281d57,transparent:true,opacity:.79,side:T.DoubleSide,depthWrite:false}),0,0,-.16);
  for(const radius of [5.75,6.08,6.26]){
    mesh(disk,new T.TorusGeometry(radius,.035,6,128),gold);
  }
  const glyphs=glow('#ffce71',.7);
  // 两层金属包边围住水镜，刻度共用一张网格。
  const frame=mesh(disk,new T.TorusGeometry(6.28,.17,12,120),basalt,0,0,-.09);
  frame.material.roughness=.41;frame.material.metalness=.34;
  const ticks=new T.InstancedMesh(new T.OctahedronGeometry(.13),glyphs,48),tick=new T.Object3D();
  for(let i=0;i<48;i++){
    const a=i*Math.PI/24;tick.position.set(5.91*Math.sin(a),5.91*Math.cos(a),.06);
    tick.rotation.z=-a;tick.scale.set(.56,i%4?1:2,.6);tick.updateMatrix();ticks.setMatrixAt(i,tick.matrix);
  }
  disk.add(ticks);
  const axis=glow('#c5baff',1.15);
  mesh(disk,new T.BoxGeometry(10.9,.082,.082),axis);
  mesh(disk,new T.BoxGeometry(.082,10.9,.082),axis);
  for(const sign of [-1,1]){
    mesh(disk,new T.BoxGeometry(.045,.31,.025),axis,sign*1.86,0,0);
  }
  const core=mesh(disk,new T.OctahedronGeometry(.34),glow('#ffedb0',5),0,0,.18);
  const moving=new T.Group();
  disk.add(moving);
  const flare=glow('#ffbd51',4);
  for(const sign of [-1,1]){
    const points=branch.map(([x,y])=>new T.Vector3(sign*x*1.86,sign*y*1.86,.06));
    tube(disk,points,.068,glow('#9ceaff',1.9),160);
    tube(moving,points,.088,flare,160).position.z=.12;
  }
  const flicker=glow('#ffcb85');
  const corner=mesh(disk,new T.TorusGeometry(5.92,.13,8,36,.72),flicker,0,0,.18);
  let elapsed=0;
  function update(time,index){
    if(index<0)elapsed=0;
    core.rotation.z=time;
    core.scale.set(.76,1.55,.8).multiplyScalar(1+.2*Math.sin(time*4));
    glyphs.color.set('#ffd576').multiplyScalar(index===0?5:.68);
    moving.visible=index===0&&elapsed>=3;
    moving.rotation.z=Math.PI*T.MathUtils.smoothstep(elapsed,3.15,5.25);
    corner.visible=index===1&&elapsed<1.65;
    flicker.color.set('#ffcd85').multiplyScalar(Math.max(0,Math.sin(Math.min(1,elapsed/1.65)*Math.PI))*1.6);
  }
  function fly(t,index,from,hero,sparks){
    if(index){
      elapsed=t;
      hero.position.y=from.y+.28*Math.sin(Math.PI*Math.min(t/2,1));
      return t>=2;
    }
    const k=T.MathUtils.smoothstep(t,0,3.45);
    hero.position.lerpVectors(from,new T.Vector3(0,4.3,-16),k);
    hero.rotation.y=0;
    if(elapsed<3&&t>=3){
      sound('wing');
      sparks.burst(disk.position,120,undefined,7);
    }
    elapsed=t;
    return t>=5.85;
  }
  return {update,fly};
}
