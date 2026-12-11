import * as T from 'three';
import {tickZ} from '../scenery.js';
import {makeStormRuby} from '../stormRuby.js';
import {worldShaderMaterial} from '../utils/WorldShaderMaterial.js';

export function makeStoneBridge(scene, addMarker, {routes, circle, glow, mesh, stoneShape, stone, dark, gold, brightGold, random, tube}) {
  const endSlabs=[];
  const gapZ=tickZ(-1), missing=[],inlays=new T.Group();
  scene.add(inlays);inlays.visible=false;
  const wave=circle(scene,1,glow('#ffe6a8',3.2),0,.18,gapZ);
  wave.material.transparent=true;wave.material.depthWrite=false;wave.visible=false;
  let reconnecting=false,joined=false,startedAt=null;
  const bridge={
    supports(x,z){
      return Math.abs(x)<1.79 && z<=-5 && z>=tickZ(2)-.05 && (joined||Math.abs(z-gapZ)>=2);
    },
    reconnect(){if(!joined)reconnecting=true;}
  };
  function restore(time){
    if(!reconnecting)return;
    startedAt??=time;
    const age=time-startedAt;
    missing.forEach((tile,i)=>{
      const k=T.MathUtils.smoothstep(age,i*.13,.78+i*.13);
      tile.visible=k>0;
      tile.position.y=-.62-3.8*(1-k);
      tile.rotation.x=(i%2?1:-1)*.48*(1-k);
    });
    if(age<1.17)return;
    joined=true;inlays.visible=true;
    const k=Math.min(1,(age-1.17)/.63);
    wave.visible=k<1;wave.scale.setScalar(.48+3.5*k);wave.material.opacity=(1-k)*.92;
    if(k===1)reconnecting=false;
  }
  for(let n=-3;n<=4;n++) {
    const z=tickZ(n);
    if(n<=2){
      for(let j=0;j<(n===2?2:4);j++){
        const slab=mesh(scene,stoneShape(3.85,1.25,.48,.14),n===-1?dark:stone,(random()-.5)*.15,-.62,z+1.47-j*.98,true);
        if(n===-1){missing.push(slab);slab.visible=false;}
        if(n===2)endSlabs.push(slab);
        slab.rotation.y=(random()-.5)*.12;
      }
      for(const x of [-1.38,1.38]) {
        mesh(n===-1?inlays:scene,new T.BoxGeometry(.025,.015,n===-1?2.45:3.74),n===-1?glow('#fa6365'):gold,x,.035,z);
      }
      mesh(n===-1?inlays:scene,new T.BoxGeometry(.55,.01,.034),gold,1.12,.04,z);
    }
    addMarker(n<0?'−'+Math.abs(n):String(n),new T.Vector3(n>2?2.5:1.13,n>2?.12:.32,z),'tick',n>2?'#f6e2cb':undefined);
  }
  const hazard=new T.Group();
  hazard.position.set(0,.77,tickZ(-1));
  scene.add(hazard);
  const red=glow('#ff403e',2.6);
  const crystal=makeStormRuby(.75);hazard.add(crystal);
  const pulses=Array.from({length:3},()=>{
    const mat=red.clone();
    mat.transparent=true;
    mat.depthWrite=false;
    return circle(scene,1,mat,0,.08,tickZ(-1));
  });
  addMarker('−1 · 红石禁区',new T.Vector3(0,2.5,tickZ(-1)),'portal','#ffb1a4');
  const gate=new T.Group();
  const gateZ=tickZ(2);
  gate.position.z=gateZ;
  scene.add(gate);
  const arch=offset=>Array.from({length:17},(_,i)=>{
    const a=Math.PI*i/16;
    return new T.Vector3(Math.cos(a)*(1.5+offset),2.05+Math.sin(a)*(2.15+offset),0);
  });
  for(const x of [-1.52,1.52]){
    mesh(gate,stoneShape(1.22,1,.28,.1),stone,x,-.02,0,true);
    mesh(gate,stoneShape(.52,.55,2.05,.12),stone,x,.15,0,true);
    mesh(gate,new T.BoxGeometry(.065,1.85,.07),brightGold,x,1.16,.29);
  }
  tube(gate,arch(0),.16,stone);
  tube(gate,arch(.115).map(v=>v.setZ(.14)),.045,brightGold);
  tube(gate,arch(.39).map(v=>v.setZ(.04)),.033,gold);
  const pillar=mesh(gate,new T.OctahedronGeometry(.26),brightGold,0,4.72,0);
  pillar.scale.y=1.55;
  addMarker('2 · 光翼终点',new T.Vector3(0,5.45,gateZ),'portal','#ffe2a2');
  const veil = worldShaderMaterial({
    transparent:true, side:T.DoubleSide, depthWrite:false, blending:T.AdditiveBlending,
    uniforms:{time:{value:0}},
    vertexShader:`varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float time;varying vec2 st;void main(){vec2 p=st*2.-1.;float edge=pow(max(0.,1.-abs(p.x)),1.7);float rays=.52+.24*sin(st.x*55.+sin(st.y*8.-time*2.))+.19*sin(st.x*120.+time);float end=smoothstep(1.,.49,st.y);gl_FragColor=vec4(2.1,1.2,.31,edge*rays*end*.49);}`
  });
  mesh(gate,new T.PlaneGeometry(2.9,11),veil,0,5.52,.04);
  const visibleRails=routes.map((r,i)=>{
    const group=new T.Group();
    scene.add(group);
    group.visible=false;
    const mat=glow(r.color,2.15);
    const left=tickZ(-3)+.9, right=tickZ(2), hole=tickZ(-1);
    const ranges=i===1?[[left,right]]:[[left,hole+1.8],[hole-1.8,right+(i===2 ? .55 : 0)]];
    for(const [a,b] of ranges){
      tube(group,[new T.Vector3(0,.16,a),new T.Vector3(0,.19,(a+b)*.5),new T.Vector3(0,.16,b)],.032,mat,16);
      for(let z=a;z>b;z-=.62) mesh(group,new T.OctahedronGeometry(.047),mat,0,.19,z);
    }
    return group;
  });
    return {bridge,endSlabs,rock:hazard,update(time,selected){
    restore(time);
    crystal.rotation.set(time*.65,time*.92,.21);
    crystal.position.y=Math.sin(time*2)*.13;
    pulses.forEach((pulse,i)=>{
      const t=(time*.74+i/3)%1;
      pulse.visible=hazard.visible;
      pulse.scale.setScalar(.54+t*1.6);
      pulse.material.opacity=(1-t)*.75;
    });
    veil.uniforms.time.value=time;
    visibleRails.forEach((group,index)=>{group.visible=index===selected;});
    pillar.rotation.y=time*.6;
    }};
}
