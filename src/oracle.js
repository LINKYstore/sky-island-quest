import {morning} from './morningIsland.js';
import {line} from './morningDialogue.js';
import {worldShaderMaterial} from './utils/WorldShaderMaterial.js';
import {makePhotonDialogue} from './photonWords.js';
import * as T from 'three';
import { oracleText } from './audio.js';
import './oracle.css';

export function makeOracle(scene, level, bridgeEnd, scope){
  // 第九关的终点由城堡正门处理。
  if(level===9)return null;
  const bridge=level<=1;
  const x=level===2?7:0;
  const z=bridge?bridgeEnd:level===2?morning.bridgeZ+2.55:level===3?-14.75:level===5?-15:level>=6?-14:-16;
  const gate=new T.Group();
  gate.position.set(x,2.15,z+.35);
  scene.add(gate);
  const stones=[],path=level===2?new T.Group():scene;
  const stepWidth=level===3?1.85:1.05,stepDepth=level===3?1.26:1.05;
  if(level===2)scene.add(path);
  if(!bridge){
    // Give free explorers a visible landing surface on the approach across the clouds.
    const material=new T.MeshStandardMaterial({color:0xbab4a3,roughness:.78});
    const geometry=new T.CylinderGeometry(1.05,.79,.33,10);
    geometry.scale(stepWidth/1.05,1,stepDepth/1.05);
    for(let n=1;n<=6;n++){
      const f=n/6;
      const stone=new T.Mesh(geometry,material);
      stone.position.set(x*f,-.165+(level===3?.024+.026*(n%2):0),-4+(z+4)*f);
      path.add(stone);stones.push(stone.position);
    }
    if(level!==5&&level!==3){
      const rim=new T.Mesh(new T.TorusGeometry(2.12,.035,8,72),new T.MeshBasicMaterial({color:0xffdc8c}));
      rim.scale.x=.81;gate.add(rim);
    }
  }
  const wall=new T.Mesh(new T.PlaneGeometry(4.5,5),worldShaderMaterial({
    uniforms:{age:{value:0}},transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    vertexShader:'varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 p;uniform float age;void main(){
      float r=length(p),a=atan(p.y,p.x);
      float rings=pow(.5+.5*cos(r*37.-age*9.),5.);
      float rim=exp(-65.*abs(r-.83));
      float glyph=exp(-42.*abs(abs(r-.72)+.044*abs(sin(12.*a))-.05));
      float fade=smoothstep(0.,.12,age)*(1.-smoothstep(.85,2.45,age));
      gl_FragColor=vec4(1.8,1.25,.49,fade*(1.-smoothstep(.86,1.,r))*(.1+.32*rings+.65*rim+.8*glyph));}`
  }));
  gate.add(wall);wall.visible=false;
  const caption=document.createElement('div');
  caption.className='oracle-caption shown';document.body.append(caption);
  const dialogue=makePhotonDialogue(caption,scope);
  scope.add(() => caption.remove());
  let timer,praised=false;
  const praiseText=(level<=2?'你的精灵被黑暗的力量传送进了光域，不过你刚刚赢得了进入光域的资格！':'干得漂亮，你赢得了进入光域的资格！')+'光子勇士，在进入光域之前，我想那些界碑里的金币也许你会感兴趣。带上他们进入光之界碑，它将把你带到正确的地方。';
  function show(text,duration,onConfirm){
    scope.clearTimeout(timer);
    dialogue.show(text,onConfirm);
    if(duration)timer=scope.timeout(dialogue.hide,duration);
  }
  return {
    showPath(visible){if(level===2)path.visible=gate.visible=visible;},
    caption:show,
    say(text,onConfirm){show(text,0,onConfirm);},
    get awaitingConfirmation(){return dialogue.open;},
    praise(){
      if(praised)return;
      praised=true;
      const shimmer=()=>{
        document.querySelectorAll('.marker.altar').forEach((el,i)=>{
          if(i)el.classList.add('oracle-coin-hint');
        });
      };
      show(praiseText,0,shimmer);
    },
    get threshold(){return gate.position;},
    supports(px,pz){return stones.some(p=>Math.hypot((px-p.x)/stepWidth,(pz-p.z)/stepDepth)<=1);},
    touches(p){return Math.abs(p.x-x)<1.73 && Math.abs(p.z-gate.position.z)<.78 && p.y>-.95 && p.y<4.55;},
    reveal(){
      wall.visible=true;wall.material.uniforms.age.value=0;
      show(level===2?()=>line('gateOracle'):oracleText);
    },
    update(t){wall.material.uniforms.age.value=t;wall.visible=t<2.45;}
  };
}
