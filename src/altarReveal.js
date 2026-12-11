import {worldShaderMaterial} from './utils/WorldShaderMaterial.js';
import * as T from 'three';

// The first ring wakes the chosen stone; the second travels across the full row.
export function makeAltarReveal(scene,routes,markers,needsBeacon){
  const labels=markers.filter(m=>m.kind==='altar');
  let age=-1;
  if(!labels.length)return {get revealed(){return false;},start(){},update(){}};
  const origin=routes[0];
  const radius=Math.max(...routes.map(r=>Math.hypot(r.x-origin.x,r.z-origin.z)))+1.6;
  let beacon;
  if(needsBeacon){
    beacon=new T.Mesh(new T.CylinderGeometry(.65,.98,13,40,1,true),worldShaderMaterial({
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
      uniforms:{power:{value:0}},
      vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec2 st;uniform float power;void main(){float rays=.65+.35*cos(st.x*94.25);gl_FragColor=vec4(1.5,1.05,.44,power*rays*(1.-st.y)*.21);}'
    }));
    beacon.position.set(origin.x,6.5,origin.z);beacon.visible=false;scene.add(beacon);
  }
  const rings=[.095,.035].map(width=>{
    const ring=new T.Mesh(new T.TorusGeometry(1,width,8,100),new T.MeshBasicMaterial({
      color:new T.Color(2.2,1.65,.68),transparent:true,depthWrite:false,blending:T.AdditiveBlending
    }));
    ring.rotation.x=-Math.PI/2;ring.position.set(origin.x,.14,origin.z);ring.visible=false;
    scene.add(ring);return ring;
  });
  return {
    get revealed(){return age>=0;},
    start(){
      if(age>=0)return;
      age=0;
      labels[0].el.classList.add('matched');
    },
    update(dt){
      if(age<0||age>=1.7)return;
      age+=dt;
      if(beacon){beacon.visible=true;beacon.material.uniforms.power.value=T.MathUtils.smoothstep(age,0,.24);}
      rings.forEach((ring,i)=>{
        const k=T.MathUtils.clamp((age-(i?.15:0))/(i?1.1:.82),0,1);
        ring.visible=k>0&&k<1;
        ring.scale.setScalar(.6+k*(i?radius:2.4));ring.material.opacity=(1-k)*.8;
      });
      for(let i=0;i<labels.length;i++){
        const delay=.15+1.1*Math.hypot(routes[i].x-origin.x,routes[i].z-origin.z)/radius;
        if(age>=delay)labels[i].el.classList.add('explained');
      }
    }
  };
}
