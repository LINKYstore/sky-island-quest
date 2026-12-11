import * as T from 'three';
import {worldShaderMaterial} from './utils/WorldShaderMaterial.js';

const windup=.24, speed=13, range=9;
const solid=m=>m.visible&&m.depthWrite&&!m.transparent&&!m.alphaTest&&!m.isShaderMaterial;

// All points are local to the casting hand until release. Afterwards the shot
// keeps that world transform, even if the player turns or changes outfits.
export function makeStarLight(scene,traveler,scope){
  const positions=[],styles=[],colors=[];
  const palette=['#fff4bf','#ffb342','#24e6ff','#9f6aff','#ff5da8'].map(hex=>new T.Color(hex));
  function point(x,y,z,kind,lag,seed,tint){
    positions.push(x,y,z);styles.push(kind,lag,seed);colors.push(tint.r,tint.g,tint.b);
  }
  point(0,0,0,0,0,1,palette[0]);
  for(let i=0;i<72;i++){
    const a=i*2.39996,h=1-2*(i+.5)/72,r=Math.sqrt(1-h*h);
    point(r*Math.cos(a),h,r*Math.sin(a),1,0,i/72,palette[i%4]);
  }
  for(let strand=0;strand<3;strand++)for(let j=0;j<36;j++){
    const a=strand*2*Math.PI/3;
    point(Math.cos(a),Math.sin(a),0,2,j/170,strand/3,palette[[1,2,3][strand]]);
  }
  for(let i=0;i<100;i++){
    const a=i*2.39996,h=1-2*(i+.5)/100,r=Math.sqrt(1-h*h);
    const length=1.65+1.55*((i*43)%101)/100;
    for(let j=0;j<7;j++)point(r*Math.cos(a)*length,h*length,r*Math.sin(a)*length,3,j*.027,i/100,palette[i%5]);
  }
  for(let i=0;i<90;i++){
    const a=2*Math.PI*i/90;
    point(Math.cos(a),Math.sin(a),0,4,0,i/90,palette[i%5===0?0:2]);
  }
  const geometry=new T.BufferGeometry();
  for(const [name,data] of [['position',positions],['style',styles],['tint',colors]])
    geometry.setAttribute(name,new T.Float32BufferAttribute(data,3));
  scope.own(geometry);
  const material=worldShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{age:{value:0},reach:{value:range},windup:{value:windup},speed:{value:speed},pixel:{value:1}},
    vertexShader:`attribute vec3 style,tint;
      uniform float age,reach,windup,speed,pixel;
      varying float power;varying vec3 color;
      void main(){
        float fly=age-windup,hit=fly-reach/speed;
        float dist=clamp(fly*speed,0.,reach);
        vec3 p=vec3(0.,0.,-dist);
        color=tint*2.6;power=1.;float size=60.;
        if(style.x<.5){
          power=smoothstep(0.,.07,age)*(1.-smoothstep(.02,.18,hit));
          size=330.+140.*sin(clamp(age/windup,0.,1.)*3.14)+600.*exp(-36.*abs(hit));
        }else if(style.x<1.5){
          float a=age*9.;vec3 v=position;
          v.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*v.xy;
          p+=v*(.17+.30*(1.-smoothstep(0.,windup,age))+.055*sin(age*18.+style.z*12.));
          power=(.65+.35*sin(age*24.+style.z*30.))*smoothstep(0.,.09,age)*(1.-smoothstep(0.,.12,hit));
          size=55.+70.*style.z;
        }else if(style.x<2.5){
          float t=fly-style.y,a=age*12.-style.y*25.;
          p.z=-clamp(t*speed,0.,reach);
          p.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*position.xy*(.14+style.y*.5);
          power=step(0.,t)*(1.-smoothstep(0.,.06,hit-style.y))*(1.-style.y*3.7);
          size=96.;
        }else if(style.x<3.5){
          float t=max(0.,hit-style.y);
          p=vec3(0.,0.,-reach)+position*(1.-exp(-2.65*t));
          p.y-=.84*t*t;
          power=step(style.y,hit)*(1.-smoothstep(.55,1.22,t))*(1.-3.6*style.y);
          power*=.74+.26*sin(17.*t+style.z*40.);
          size=115.-230.*style.y;
        }else{
          float t=max(0.,hit),r=3.15*(1.-exp(-4.*t));
          p=vec3(position.xy*r,-reach+.12);
          power=step(0.,hit)*(1.-smoothstep(.09,.48,t));
          size=72.+48.*cos(style.z*10.*3.14159);
        }
        vec4 eye=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp(size*pixel/max(2.,-eye.z),1.25,80.);
      }`,
    fragmentShader:`varying float power;varying vec3 color;
      void main(){
        vec2 p=abs(gl_PointCoord-.5)*2.;float r=length(p);
        if(r>1.||power<.015)discard;
        float glow=exp(-5.*r)*(1.-r)+.60*max(0.,1.-max(p.x,p.y))*exp(-13.*min(p.x,p.y));
        gl_FragColor=vec4(color,min(1.,power*glow));
      }`
  });
  scope.own(material);
  const shots=[],ray=new T.Raycaster(),forward=new T.Vector3(),hits=[];
  function impactDistance(shot){
    forward.set(0,0,-1).applyQuaternion(shot.quaternion);
    ray.set(shot.position,forward);ray.near=.06;ray.far=range;
    hits.length=0;
    for(const root of scene.children){
      if(root===traveler.root||root.name==='CompanionCat')continue;
      root.traverseVisible(o=>{
        if(!o.isMesh||o.isInstancedMesh||o.isSkinnedMesh)return;
        // Only solid scenery interrupts the spell. Leaves, grass and light
        // effects often use much larger transparent carrier geometry.
        const mats=o.material;
        if(Array.isArray(mats)?mats.some(solid):solid(mats))o.raycast(ray,hits);
      });
    }
    return hits.reduce((nearest,hit)=>Math.min(nearest,hit.distance),range);
  }
  function cast(){
    let shot=shots.find(o=>!o.visible);
    if(!shot&&shots.length<8){
      const ink=material.clone();scope.own(ink);
      shot=new T.Points(geometry,ink);shot.name='StarLightSpell';shot.frustumCulled=false;
      shots.push(shot);scene.add(shot);
    }
    if(!shot)shot=shots.reduce((a,b)=>a.material.uniforms.age.value>b.material.uniforms.age.value?a:b);
    shot.material.uniforms.age.value=0;shot.material.uniforms.reach.value=range;
    traveler.hand.getWorldPosition(shot.position);traveler.root.getWorldQuaternion(shot.quaternion);
    shot.visible=true;
  }
  function update(dt,pixel){
    for(const shot of shots){
      if(!shot.visible)continue;
      const u=shot.material.uniforms;
      if(u.age.value<windup){
        traveler.hand.getWorldPosition(shot.position);traveler.root.getWorldQuaternion(shot.quaternion);
        if(u.age.value+dt>=windup)u.reach.value=impactDistance(shot);
      }
      u.age.value+=dt;u.pixel.value=pixel;
      if(u.age.value>windup+u.reach.value/speed+1.43)shot.visible=false;
    }
  }
  scope.add(()=>shots.forEach(shot=>shot.removeFromParent()));
  return {cast,update};
}
