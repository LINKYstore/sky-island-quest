import {worldShaderMaterial} from './utils/WorldShaderMaterial.js';
import * as T from 'three';
import {makeWindCape} from './utils/windCape.js';
import { glow, mesh } from './scenery.js';

export function makeTraveler(scene,firelit=false) {
  const root=new T.Group();
  const body=new T.Group();
  root.add(body);
  scene.add(root);
  const linen=new T.MeshStandardMaterial({color:0xead0a4,roughness:.88});
  const boots=new T.MeshStandardMaterial({color:0x36484a,roughness:.91});
  const copper=new T.MeshStandardMaterial({color:0x75513f,roughness:.8});
  const face=new T.MeshStandardMaterial({color:0xfff1d3,emissive:0xffd9ac,emissiveIntensity:firelit?.12:.36,roughness:firelit?.31:.22});
  const gilt=glow('#ffd58b', 2.5);
  mesh(body,new T.CapsuleGeometry(.207,.30,5,12),linen,0,.75,0,true);
  const head=mesh(body,new T.SphereGeometry(.248,24,16),copper,0,1.21,.01,true);
  head.scale.set(1,1.1,1);
  const mask=mesh(body,new T.SphereGeometry(.23,24,16),face,0,1.2,-.114);
  mask.scale.set(.91,1.03,.65);
  for(const x of [-.085,.085]){
    const eye=mesh(body,new T.SphereGeometry(.021,12,8),boots,x,1.22,-.247);
    eye.scale.y=1.3;
  }
  const star=mesh(body,new T.OctahedronGeometry(.091),gilt,0,1.66,0);
  star.scale.y=1.55;
  const legs=[-.103,.103].map(x=>{
    const pivot=new T.Group();
    pivot.position.set(x,.54,0);
    body.add(pivot);
    mesh(pivot,new T.CapsuleGeometry(.066,.30,4,8),boots,0,-.217,0,true);
    const foot=mesh(pivot,new T.SphereGeometry(.086,12,8),copper,0,-.468,-.058,true);
    foot.scale.set(.97,.58,1.5);
    return pivot;
  });
  const arms=[-.21,.21].map(x=>{
    const pivot=new T.Group();
    pivot.position.set(x,.97,0);
    body.add(pivot);
    mesh(pivot,new T.CapsuleGeometry(.055,.18,4,8),linen,0,-.13,0,true);
    mesh(pivot,new T.SphereGeometry(.061,12,8),boots,0,-.271,0,true);
    return pivot;
  });
  const cape=makeWindCape(body,{roughness:firelit?.72:1});
  cape.cape.material.color.setHex(0xc86e34);
  const brooch=mesh(body,new T.OctahedronGeometry(.085),gilt,0,.97,.242);
  brooch.scale.y=1.45;
  const flightPivot=new T.Vector3(0,.75,0);
  const hand=new T.Object3D();
  hand.position.y=-.27;arms[1].add(hand);
  return {root, body, hand, pose(time,dt,{stride=0,glide=0,flip=0,land=0,tumble=0,raise=0,reach=0,crouch=0,glance=0}={}){
    const targetPitch=glide*.79+flip+tumble;
    body.rotation.x=T.MathUtils.damp(body.rotation.x,glide*.79+tumble,14,dt);
    const pitch=flip ? targetPitch : body.rotation.x;
    body.rotation.x=pitch+crouch*.42;head.rotation.x=glance*.25;mask.rotation.x=head.rotation.x;
    body.position.set(0,flightPivot.y*(1-Math.cos(pitch))+.045*Math.sin(time*17)*stride,-flightPivot.y*Math.sin(pitch));
    body.position.y-=crouch*.26;
    body.scale.set(1+land*.11,1-land*.23,1+land*.11);
    for(let i=0;i<2;i++){
      legs[i].rotation.x=Math.sin(time*16+i*Math.PI)*stride*.65+glide*.28+(i===1?.37:-.35)*reach;
      arms[i].rotation.x=-Math.sin(time*16+i*Math.PI)*stride*.43+(i===1?reach*1.52-raise*1.7:0);
      arms[i].rotation.z=(i===0?-1:1)*(.2+glide*1.12);
    }
    star.rotation.y=time*1.9;
    star.position.y=1.65+Math.sin(time*3)*.033;
    cape.update(time,stride,glide);
  }};
}

export function makeSparks(scene, random) {
  const count=760;
  const positions=new Float32Array(count*3);
  const colors=new Float32Array(count*3);
  const sizes=new Float32Array(count);
  const alphas=new Float32Array(count);
  const geo=new T.BufferGeometry();
  for (const [key,data,dim] of [['position',positions,3],['color',colors,3],['size',sizes,1],['alpha',alphas,1]]){
    geo.setAttribute(key,new T.BufferAttribute(data,dim).setUsage(T.DynamicDrawUsage));
  }
  const uniforms={pixel:{value:1}};
  const mat=worldShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms,
    vertexShader:`uniform float pixel;attribute vec3 color;attribute float size;attribute float alpha;varying vec4 light;void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=clamp(size*pixel*195./-p.z,1.,32.);gl_Position=projectionMatrix*p;light=vec4(color,alpha);}`,
    fragmentShader:`varying vec4 light;void main(){vec2 p=abs(gl_PointCoord-.5)*2.;float r=length(p);float core=max(0.,1.-r);float star=max(0.,1.-(p.x+p.y))*exp(-min(p.x,p.y)*11.);gl_FragColor=vec4(light.rgb,light.a*(core*core+star*.48));}`
  });
  const cloud=new T.Points(geo,mat);
  cloud.frustumCulled=false;
  scene.add(cloud);
  const gold=new T.Color('#ffd089').multiplyScalar(2);
  const motes=[];
  const cursor=new T.Vector3();
  function burst(at,total,color=gold,spread=1,gravity=-1){
    while(motes.length+total>count) motes.shift();
    for(let i=0;i<total;i++) {
      const life=.45+random()*1.23;
      motes.push({p:at.clone(),v:new T.Vector3((random()-.5)*spread,random()*spread*.55,(random()-.5)*spread),life,max:life,color,gravity,size:.11+random()*.35});
    }
  }
  function put(i,x,y,z,c,size,alpha){
    positions.set([x,y,z],i*3);
    colors.set([c.r,c.g,c.b],i*3);
    sizes[i]=size;
    alphas[i]=alpha;
  }
  return {burst, trail(at,wide){
    cursor.copy(at);
    cursor.x+=(random()-.5)*(wide?1.8:.53);
    cursor.y+=.3+random()*.42;
    cursor.z+=.32;
    burst(cursor,1,gold,.8,.19);
  }, update(time,dt,pixel){
    uniforms.pixel.value=pixel;
    for(let i=motes.length-1;i>=0;i--){
      const m=motes[i];
      m.life-=dt;
      if(m.life<=0){motes.splice(i,1);continue;}
      m.v.y+=m.gravity*dt;
      m.p.addScaledVector(m.v,dt);
    }
    motes.forEach((m,i)=>put(i,m.p.x,m.p.y,m.p.z,m.color,m.size,m.life/m.max));
    geo.setDrawRange(0,motes.length);
    for(const key of Object.keys(geo.attributes))geo.attributes[key].needsUpdate=true;
  }};
}

