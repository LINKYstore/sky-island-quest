import * as T from 'three';
import {makeFireworkAudio} from './audio.js';
import {worldShaderMaterial} from './utils/WorldShaderMaterial.js';

// Each flight and its burst share an origin. The later samples on each ray draw its fading tail.
export function makeCastleFireworks(parent,random,scope){
  const position=[],direction=[],color=[],timing=[];
  const shells=[
    [-10,15,-17,'#ff9a38','#ff406e'],[9,17,-20,'#35dfff','#8b70ff'],
    [-2,20,-26,'#ffad38','#ffe088'],[14,14,-19,'#ff4da2','#ffa35e'],
    [-14,16,-22,'#35e4bc','#b09eff'],[4,20,-21,'#ffad3f','#ee518d'],
  ];
  const interval=1.22,ascent=.85,cycle=shells.length*interval;
  shells.forEach(([x,y,z,inner,outer],shell)=>{
    const primary=new T.Color(inner),secondary=new T.Color(outer);
    function sample(dx,dy,dz,trail,tint,power,rocket){
      position.push(x,y,z);direction.push(dx,dy,dz);
      color.push(tint.r,tint.g,tint.b);
      timing.push(shell*interval,trail,power,rocket);
    }
    for(let j=0;j<22;j++)sample(0,0,0,j*.014,primary,1,1);
    for(let i=0;i<140;i++){
      const ang=i*2.399963+shell,vertical=1-2*(i+.5)/140;
      const radial=Math.sqrt(1-vertical*vertical),velocity=7.6+random()*3.6;
      let dx=Math.cos(ang)*radial,dy=vertical,dz=Math.sin(ang)*radial;
      if(shell%3===1&&i%3===0){
        const ring=i*Math.PI/70;dx=Math.cos(ring);dy=.85*Math.sin(ring);dz=.52*Math.sin(ring);
      }
      const tint=i%5<2?secondary:primary;
      for(let j=0;j<10;j++)sample(dx*velocity,dy*velocity,dz*velocity,j*.043,tint,.78+random()*.25,0);
    }
  });
  const geometry=new T.BufferGeometry();
  for(const [key,array,size] of [['position',position,3],['direction',direction,3],['tint',color,3],['timing',timing,4]])
    geometry.setAttribute(key,new T.Float32BufferAttribute(array,size));
  const age={value:0};
  const material=worldShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{age,cycle:{value:cycle},ascent:{value:ascent},pixelRatio:{value:Math.min(devicePixelRatio,1.4)}},
    vertexShader:`
      uniform float age,cycle,ascent,pixelRatio;
      attribute vec3 direction,tint; attribute vec4 timing;
      varying vec3 lightColor; varying float power;
      void main(){
        float t=mod(age-timing.x,cycle)-timing.y;
        vec3 p=position;
        if(timing.w>.5){
          float u=clamp(t/ascent,0.,1.);
          p.y=mix(1.,position.y,u*(2.-u));
          power=step(0.,t)*(1.-step(ascent,t))*(1.-timing.y*2.8);
        }else{
          t-=ascent;
          float u=max(0.,t);
          p+=direction*(1.-exp(-1.65*u));
          p.y-=.68*u*u;
          power=step(0.,t)*(1.-smoothstep(1.1,2.65,u))*(1.-timing.y*2.3);
          power*=mix(1.,.7+.3*sin(22.*u+direction.x*9.),smoothstep(.7,2.,u));
        }
        if(age<timing.x)power=0.;
        power*=timing.z;
        lightColor=tint*2.3+vec3(.045);
        vec4 eye=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp(170./max(5.,-eye.z),1.6,7.)*(.65+.48*power)*pixelRatio;
      }`,
    fragmentShader:`varying vec3 lightColor; varying float power;
      void main(){float r=length(gl_PointCoord-.5)*2.;
        if(r>=1.||power<.015)discard;
        gl_FragColor=vec4(lightColor,(1.-smoothstep(.12,1.,r))*power);
      }`
  });
  const sparks=new T.Points(geometry,material);
  sparks.name='CastleFireworks';sparks.frustumCulled=false;sparks.visible=false;
  parent.add(sparks);
  const audio=makeFireworkAudio();
  scope.add(audio.stop);
  let last=-1;
  return elapsed=>{
    sparks.visible=elapsed>=0;age.value=Math.max(0,elapsed);
    if(elapsed<0||elapsed<last){
      if(last>=0)audio.stop();
      last=-1;
    }
    if(elapsed<0)return;
    const launch=Math.floor(elapsed/interval),burst=Math.floor((elapsed-ascent)/interval);
    // Compare animation times so a paused tab or a restored save never plays a backlog.
    function cue(index,offset,isBurst){
      const at=index*interval+offset;
      if(index<0||at<=last||elapsed-at>.15)return;
      const shell=index%shells.length;
      audio.play(isBurst,shell,shells[shell][0]/20);
    }
    cue(launch,0,false);cue(burst,ascent,true);last=elapsed;
  };
}
