import {worldShaderMaterial} from './utils/WorldShaderMaterial.js';
import {LEVEL_ART} from './art/constants.js';
import * as T from 'three';

function windMotes(scene,time,random){
  const position=new Float32Array(180*3);
  for(let i=0;i<position.length;i++)position[i]=random();
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.BufferAttribute(position,3));
  const material=worldShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{windTime:time},
    vertexShader:`uniform float windTime;varying float alpha;varying vec3 tint;
    void main(){
      vec3 span=vec3(33.,14.,33.);
      float phase=position.y*113.+position.z*63.;
      float t=windTime*(.49+.28*position.x);
      vec3 travel=vec3(.48*t,.44*sin(t+phase),.23*t)+vec3(.65*cos(.7*t+phase),.42*sin(.7*t+phase),.59*sin(.83*t+phase));
      vec3 local=mod(position*span+travel-cameraPosition+.5*span,span)-.5*span;
      vec3 edge=1.-smoothstep(vec3(.39),vec3(.5),abs(local)/span);
      vec4 mv=viewMatrix*vec4(cameraPosition+local,1.);
      gl_Position=projectionMatrix*mv;
      gl_PointSize=clamp((40.+54.*position.x)/max(1.,-mv.z),2.,17.);
      alpha=edge.x*edge.y*edge.z*smoothstep(1.,4.,length(local))*(.33+.25*sin(t*1.5+phase));
      tint=mix(vec3(2.9,1.78,.63),vec3(.64,1.92,2.),step(.64,position.z));
    }`,
    fragmentShader:`varying float alpha;varying vec3 tint;void main(){
      float r=length(gl_PointCoord*2.-1.);
      float bloom=(exp(-5.*r*r)*.39+exp(-32.*r*r))*(1.-smoothstep(.75,1.,r));
      gl_FragColor=vec4(tint,alpha*bloom);
    }`
  });
  const points=new T.Points(geometry,material);
  points.frustumCulled=false;
  scene.add(points);
}

function mist(scene,time,random,scope){
  const c=document.createElement('canvas');c.width=256;c.height=96;
  const ctx=c.getContext('2d');
  ctx.scale(1,.375);
  for(let i=0;i<54;i++){
    const x=54+random()*148,y=99+random()*58,r=20+random()*29;
    const g=ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,'rgba(255,255,255,.23)');
    g.addColorStop(.52,'rgba(255,255,255,.12)');
    g.addColorStop(1,'rgba(255,255,255,0)');
    ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
  }
  const mask=new T.CanvasTexture(c);
  scope?.own(mask);
  const material=worldShaderMaterial({
    side:T.DoubleSide,depthWrite:false,transparent:true,
    uniforms:{mask:{value:mask},windTime:time,tint:{value:scene.fog.color.clone().lerp(new T.Color('#d6e3f0'),.27)}},
    vertexShader:`uniform float windTime;varying vec2 st;void main(){
      st=uv;
      vec4 p=instanceMatrix*vec4(position,1.);
      float seed=instanceMatrix[3].z;
      p.x+=4.*sin(windTime*(.053+.001*abs(seed))+seed);
      p.y+=.18*sin(windTime*.31+p.x*.16+seed);
      gl_Position=projectionMatrix*modelViewMatrix*p;
    }`,
    fragmentShader:`uniform sampler2D mask;uniform vec3 tint;uniform float windTime;varying vec2 st;
    void main(){
      vec2 uv=st+vec2(.023*sin(st.y*6.+windTime*.21),.032*sin(st.x*8.-windTime*.25));
      gl_FragColor=vec4(tint,texture2D(mask,uv).a*.29);
    }`
  });
  const layers=new T.InstancedMesh(new T.PlaneGeometry(1,1,8,2),material,4);
  const dummy=new T.Object3D();
  [[-6,-2.1,3,31],[6,-1.75,-9,30],[-4,-2.8,-21,42],[5,-3.1,-36,58]].forEach(([x,y,z,w],i)=>{
    dummy.position.set(x,y,z);dummy.scale.set(w,4+i*.6,1);
    dummy.rotation.set(-.42,i%2?.21:-.18,0);
    dummy.updateMatrix();layers.setMatrixAt(i,dummy.matrix);
  });
  layers.frustumCulled=false;layers.renderOrder=-1;scene.add(layers);
}

export function makeAtmosphere(scene,level,scope){
  let seed=91581;
  function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
  const time={value:0};
  windMotes(scene,time,random);
  if(!LEVEL_ART[level])mist(scene,time,random,scope);
  const density=scene.fog.density,base=scene.fog.color.clone();
  const warm=base.clone().lerp(new T.Color('#efd4c7'),.075);
  const speed=level===6?1.55:level===3?1.08:.81;
  return elapsed=>{
    time.value=elapsed*speed;
    const breath=.65*Math.sin(elapsed*.087)+.35*Math.sin(elapsed*.147+.7);
    if(scene.fog.isFogExp2)scene.fog.density=density*(1+.075*breath);
    scene.fog.color.copy(base).lerp(warm,.5+.5*breath);
  };
}
