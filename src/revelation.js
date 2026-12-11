import {worldShaderMaterial} from './utils/WorldShaderMaterial.js';
import * as T from 'three';
import { LightningStrike } from 'three-stdlib';
import { playRevelation } from './audio.js';

export function makeRevelation(scene,board,target,bloom,renderer){
  const bolts=[];
  const luminous=color=>new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(5),transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  for(let i=0;i<3;i++){
    const geometry=new LightningStrike({
      sourceOffset:new T.Vector3([-8,4,9][i],18+i,-1.5),
      destOffset:new T.Vector3([-2.5,.1,2.8][i],9,.06),
      radius0:.085,radius1:.032,minRadius:.012,
      maxIterations:7,ramification:4,maxSubrayRecursion:2,recursionProbability:.65,
      roughness:.82,straightness:.66,subrayPeriod:.22,subrayDutyCycle:.92,isEternal:true
    });
    const bolt=new T.Mesh(geometry,luminous(i===1?'#ffdd91':'#c49cff'));
    bolt.frustumCulled=false;bolt.visible=false;bolt.renderOrder=7;
    board.add(bolt);bolts.push(bolt);
  }
  const beacon=new T.Group();
  beacon.position.set(target.x,.1,target.z);
  beacon.visible=false;
  scene.add(beacon);
  const clock={value:0}, descent={value:1};
  const column=new T.Mesh(new T.CylinderGeometry(1.45,.91,38,48,1,true),worldShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    uniforms:{clock,descent},vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform float clock,descent;varying vec2 st;void main(){
      float streak=pow(.5+.5*cos(6.283*st.x*13.+.6*sin(st.y*8.-clock*2.)),6.);
      float veil=(.085+.26*streak)*(1.-.64*st.y)*smoothstep(descent-.04,descent+.014,st.y);
      gl_FragColor=vec4(3.,1.65,.38,veil);
    }`
  }));
  column.position.y=19;
  beacon.add(column);
  const engravings=new T.Group();
  beacon.add(engravings);
  const runes=luminous('#ffd87e');
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8;
    const rune=new T.Mesh(new T.OctahedronGeometry(i%4?.075:.12),runes);
    rune.position.set(1.25*Math.sin(a),.04,1.25*Math.cos(a));
    rune.scale.z=2;rune.rotation.y=a;
    engravings.add(rune);
  }
  const sigil=new T.Group();
  sigil.position.set(0,.61,.4);
  beacon.add(sigil);
  const corners=[[0,.39],[.19,0],[0,-.39],[-.19,0],[0,.39]];
  corners.slice(1).forEach(([x,y],i)=>{
    const [a,b]=corners[i];
    const edge=new T.Mesh(new T.CylinderGeometry(.019,.019,Math.hypot(x-a,y-b),6),runes);
    edge.position.set((x+a)/2,(y+b)/2,0);
    edge.rotation.z=Math.atan2(b-y,a-x)-Math.PI/2;
    sigil.add(edge);
  });
  const rings=Array.from({length:3},()=>{
    const ring=new T.Mesh(new T.TorusGeometry(1,.022,5,76),luminous('#ffdd91'));
    ring.rotation.x=Math.PI/2;ring.position.y=.06;
    beacon.add(ring);return ring;
  });
  const particles=new T.BufferGeometry();
  const data=new Float32Array(640*3);
  for(let i=0;i<data.length;i++)data[i]=Math.random();
  particles.setAttribute('position',new T.BufferAttribute(data,3));
  const dust=new T.Points(particles,worldShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{clock,descent},
    vertexShader:`uniform float clock,descent;varying float alpha;void main(){
      float h=fract(position.y+clock*(.055+.04*position.x));
      float a=position.z*6.283+clock*.4+h*5.;
      vec3 p=vec3(cos(a)*position.x*1.7,h*12.,sin(a)*position.x*1.7);
      vec4 mv=modelViewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*mv;gl_PointSize=clamp(45./-mv.z,1.,6.);
      alpha=sin(h*3.14159)*smoothstep(descent-.04,descent+.014,h*12./38.);
    }`,
    fragmentShader:'varying float alpha;void main(){gl_FragColor=vec4(3.,2.,.6,alpha*(1.-smoothstep(.1,.5,length(gl_PointCoord-.5))));}'
  }));
  dust.frustumCulled=false;beacon.add(dust);
  const lamp=new T.PointLight(0xffce74,0,7,2);
  lamp.position.y=1.85;beacon.add(lamp);
  const originalBloom=bloom.strength, exposure=renderer.toneMappingExposure;
  const clearsSky=scene.userData.sunlight!==undefined;
  const flash=document.createElement('div');
  flash.setAttribute('aria-hidden','true');
  flash.style.cssText='position:fixed;inset:0;pointer-events:none;background:#fff4e2;opacity:0;z-index:4';
  document.querySelector('#game').append(flash);
  let start=null,elapsed=-1;
  return {
    get busy(){return start!==null&&elapsed<4.5;},
    trigger(settled=false){
      if(start!==null)return;
      elapsed=settled?5:0;start=performance.now()-elapsed*1000;if(!settled)playRevelation(clearsSky ? .17 : 0);
    },
    tick(camera,dt){
      if(start===null)return -1;
      elapsed=clearsSky?elapsed+dt:(performance.now()-start)/1000;
      const t=elapsed;
      const pulse=Math.exp(-Math.pow((t-.32)/.105,2));
      scene.userData.cloudShadow=T.MathUtils.smoothstep(t,0,.13)*(1-T.MathUtils.smoothstep(t,.6,2.6));
      if(clearsSky)scene.userData.sunlight=T.MathUtils.smoothstep(t,1.55,3.25);
      bloom.strength=originalBloom+1.12*pulse+.24*Math.exp(-Math.pow((t-2.7)/.5,2));
      renderer.toneMappingExposure=exposure*(1-.68*Math.min(t/.17,1)*Math.max(0,1-t/1.45));
      flash.style.opacity=String(.48*pulse);
      bolts.forEach((bolt,i)=>{
        const life=(t-[.12,.23,.35][i])/.44;
        bolt.visible=life>=0&&life<1;
        if(!bolt.visible)return;
        bolt.geometry.update(1+t);
        bolt.material.opacity=Math.sin(Math.PI*life)**.55;
      });
      if(t<.9){
        const shake=.09*pulse+.028*Math.max(0,1-t/.9);
        camera.translateX(Math.sin(t*59)*shake);camera.translateY(Math.sin(t*71)*shake*.55);
        camera.updateMatrixWorld();
      }
      beacon.visible=t>=2;
      if(beacon.visible){
        clock.value=t-2;
        descent.value=1-T.MathUtils.smoothstep(t,2,2.76)-.055;
        const landed=T.MathUtils.smoothstep(t,2.65,2.94);
        sigil.visible=engravings.visible=landed>0;
        engravings.scale.setScalar(.4+.6*landed);
        lamp.intensity=landed*(12+1.4*Math.sin(t*3));
        rings.forEach((ring,i)=>{
          const phase=((t-2.65)*.56+i/3)%1;
          ring.visible=landed>0;
          ring.scale.setScalar(.55+2.2*phase);
          ring.material.opacity=landed*(1-phase)*.72;
        });
      }
      return t;
    }
  };
}
