import {morning} from './morningIsland.js';
import {worldShaderMaterial} from './utils/WorldShaderMaterial.js';
import {makePierRise,pierRune} from './pierRise.js';
import * as T from 'three';
import { rewardSound } from './audio.js';
import { playableLevels } from './playableLevels.js';

export const choices = [
  ['小于取中间 · 无等号用空气墙小括号 ()','(−2, 1)','middle'],
  ['错用中括号 [] · 严格 < 0 不能踩边界','[−2, 1]','closed'],
  ['大于才取两边 · 小于 < 0 飞出两侧深渊','(−∞, −2) ∪ (1, +∞)','split'],
  ['十字相乘符号反啦 · 零点是 −2 和 1','(−1, 2)','shift']
];

export function mountLevels({level,chapter,vault,mirror,forest,twins},scope){
  const nav=document.createElement('nav');
  nav.className='levels';
  const names=['','第一关 · 断裂石桥','第二关 · 双生光桥','第三关 · 雨林共鸣圈','第四关 · 镜像圣殿','第五关 · 魔法换元','','','','♛ 终极试炼 · 实战检验'];
  nav.innerHTML=playableLevels.map(id=>`<a href="?level=${id}" data-level-id="${id}">${names[id]}</a>`).join('');
  nav.querySelector(`[data-level-id="${level}"]`).setAttribute('aria-current','page');
  document.querySelector('#game').append(nav);
  scope.add(() => nav.remove());
  if(level>=3&&level<=9){
    const menu=document.createElement('details'),summary=document.createElement('summary');
    menu.className='levelMenu chapterMenu';summary.textContent=nav.querySelector('[aria-current]').textContent+'　⌄';
    nav.before(menu);menu.append(summary,nav);scope.add(()=>menu.remove());
  }
  if(chapter){
    document.title=chapter.title+' · 云岛寻迹';
    document.querySelector('#game').setAttribute('aria-label',chapter.title);
    document.body.dataset.level=level;
    document.querySelector('.heading').innerHTML=`<div class="chapter">✧ 云岛寻迹 <i></i> 第${'六七八九'[level-6]}关</div><h1>${chapter.title}</h1><div class="rule"></div><p>${chapter.task}</p><div class="formula">${chapter.formula}</div>`;
    return;
  }
  if(vault){
    document.title='禁阁魔法换元台 · 云岛寻迹';
    document.querySelector('#game').setAttribute('aria-label','禁阁魔法换元台');
    document.querySelector('.heading').innerHTML='<div class="chapter">✧ 云岛寻迹 <i></i> 第五关</div><h1>禁阁魔法换元台</h1><div class="rule"></div><p>激活禁阁置换台 · 已知下式，求 f(x)</p><div class="formula">f(x + 1) = 3x + 2</div>';
    return;
  }
  if(mirror){
    document.title='霞谷镜像圣殿 · 云岛寻迹';
    document.querySelector('#game').setAttribute('aria-label','霞谷镜像圣殿');
    document.querySelector('.heading').innerHTML='<div class="chapter">✧ 云岛寻迹 <i></i> 第四关</div><h1>霞谷镜像圣殿</h1><div class="rule"></div><p>激活霞谷水镜 · 证明下列函数为奇函数</p><div class="formula">f(x) = x − 1/x</div>';
    return;
  }
  if(forest){
    document.title='雨林先祖共鸣圈 · 云岛寻迹';
    document.querySelector('#game').setAttribute('aria-label','雨林先祖共鸣圈');
    document.querySelector('#world').setAttribute('aria-label','雨林中的先祖与共鸣圈');
    document.querySelector('.heading').innerHTML='<div class="chapter">✧ 云岛寻迹 <i></i> 第三关</div><h1>雨林先祖共鸣圈</h1><div class="rule"></div><p>选择与 4 号先祖相距不超过 5 米的区间</p><div class="formula">|4 − x| ≤ 5</div>';
    return;
  }
  if(!twins)return;
  document.title='晨岛双生先祖光桥 · 云岛寻迹';
  document.querySelector('#game').setAttribute('aria-label','晨岛双生先祖光桥');
  document.querySelector('.heading').innerHTML='<div class="chapter">✧ 云岛寻迹 <i></i> 第二关</div><h1>晨岛双生先祖光桥</h1><div class="rule"></div><p>点亮双生光桥 · 求解</p><div class="formula">x² + x − 2 &lt; 0</div>';
}

const z=morning.bridgeZ;
const point=u=>new T.Vector3(-7+14*u,4+2.6*Math.sin(Math.PI*u),z);
export function makeTwins(scene,mark,{mesh,glow,tube,stoneShape,stone}){
  const light=glow('#ffdc91',2.5);
  const structure=new T.Group();structure.name='TwinPiers';scene.add(structure);
  const towers=[new T.Group(),new T.Group()];structure.add(...towers);
  const rock=mesh(structure,new T.OctahedronGeometry(.52),glow('#92e9fc',1.7),...morning.crystal.toArray());
  const lip=mesh(structure,new T.CylinderGeometry(1.18,1,.23,28),stone,-7,3.88,z);
  const threshold=mesh(structure,new T.TorusGeometry(.92,.035,8,64),glow('#c0e5f2',1.4),-7,4.57,z);
  towers[0].add(lip,threshold);
  // 右墩的落脚面接到虹桥末端，留出主角和小猫并排站立的位置。
  mesh(towers[1],new T.CylinderGeometry(1.34,1.16,.92,28),stone,7,3.71,z,true);
  const crossings=[.22,.5,.78];
  const bands=[];
  const beams=[];
  for(let n=-3;n<=2;n++){
    const x=(n+.5)*14/3;
    const tower=n===-2||n===1;
    if(!tower)mark(String(n).replace('-','−'),new T.Vector3(x,3.5,z),'tick','#fff4cf');
    mesh(structure,new T.CylinderGeometry(.035,.035,.45),light,x,2.85,z);
    if(!tower)continue;
    const towerGroup=towers[n===-2?0:1];
    const rune=pierRune(n===-2?'−2':'1');rune.position.set(x,6.05,z);rune.name="PierRune";towerGroup.add(rune);
    for(let i=0;i<5;i++){
      const r=2.8-i*.29;
      mesh(towerGroup,stoneShape(r,r,.95,.09),stone,x,2*(-3.4+i),z,true).scale.y=2;
      mesh(towerGroup,new T.CylinderGeometry(r*.49,r*.49,.12,12),light,x,2*(-2.41+i),z);
    }
    for(const radius of [.12,.38,.78]){
      const mat=worldShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{strength:{value:1}},
        vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:'varying vec2 v;uniform float strength;void main(){gl_FragColor=vec4(1.,.72,.42,.23*strength*(1.-v.y));}'});
      beams.push(mesh(towerGroup,new T.CylinderGeometry(radius*2,radius,19,20,1,true),mat,x,13.1,z));
    }
  }
  tube(structure,[new T.Vector3(-14,2.85,z),new T.Vector3(0,2.85,z),new T.Vector3(14,2.85,z)],.026,light);
  // One translucent strip spans the distance between the two marked roots.
  const meteor=new T.Mesh(new T.PlaneGeometry(14,.8),worldShaderMaterial({
    uniforms:{phase:{value:0}},transparent:true,depthWrite:false,
    side:T.DoubleSide,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 st;
      void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float phase;varying vec2 st;
      void main(){
        float lead=(phase-st.x)*14.,y=(st.y-.5)*.8;
        float r=length(vec2(lead,y));
        float core=exp(-r*r*145.);
        float halo=exp(-r*r*23.);
        float tail=step(0.,lead)*exp(-max(0.,lead)*1.55-abs(y)*27.);
        float flare=exp(-abs(lead)*48.-abs(y)*12.);
        float fade=smoothstep(0.,.026,phase)*(1.-smoothstep(.97,1.,phase));
        vec3 light=vec3(.57,.81,1.)*tail+vec3(1.,.85,.57)*(2.*core+.43*halo+.6*flare);
        gl_FragColor=vec4(light,fade);
      }`
  }));
  meteor.position.set(0,2.85,z+.08);
  structure.add(meteor);
  const piers=makePierRise(scene,structure,towers,z);
  const bridge=new T.Group();
  scene.add(bridge);
  const curve=new T.CatmullRomCurve3(Array.from({length:49},(_,i)=>point(i/48)));
  for(const [i,color] of ['#ff6691','#ff995b','#ffdf72','#83f7bc','#59dfff','#959aff','#e691ff'].entries()){
    const mat=glow(color,1.42);
    mat.transparent=true;
    mat.opacity=.86;
    const band=mesh(bridge,new T.TubeGeometry(curve,100,.16,8,false),mat,0,0,(i-3)*.31);
    bands.push(band);
  }
  let progress=0;
  let meteorStart=null;
  function update(time,selected){
    if(structure.visible && meteor.visible){
      meteorStart??=time;
      meteor.material.uniforms.phase.value=((time-meteorStart)%3.6)/3.6;
    }

    rock.rotation.y=time*.75;
    bridge.visible=selected===0;
    if(selected<0)progress=0;
    // 临近落脚面时淡出光柱，让并肩降落的两名角色清楚可见。
    const arrivalGlow=1-.9*T.MathUtils.smoothstep(progress,.8,1);
    beams.forEach((b,i)=>{
      b.scale.x=1+.12*Math.sin(time*2+i);
      b.material.uniforms.strength.value=b.position.x>0?arrivalGlow:1;
    });
    bands.forEach((b,i)=>{
      b.geometry.setDrawRange(0,Math.floor(Math.min(1,progress*7)*100)*48);
      b.material.opacity=.74+.23*Math.sin(time*5-i*.9);
    });
  }
  function fly(t,index,from,hero,sparks){
    const p=hero.position;
    if(index!==0){
      const k=T.MathUtils.smoothstep(t,0,2.8);
      p.lerpVectors(from,new T.Vector3(index===1?-12:7/3,1.7,z),k);
      p.y+=3*Math.sin(k*Math.PI);
      hero.rotation.y=index===1?.55:-.12;
      return k===1;
    }
    const previous=progress;
    progress=Math.min(t/6,1);
    const u=Math.max(0,(progress-.3)/.7);
    if(progress<.3){
      const k=progress/.3;
      p.lerpVectors(from,point(0),k);
      p.y+=Math.sin(k*Math.PI)*2.2+.35*k;
    }else{
      p.copy(point(u));
      p.y+=.35;
    }
    hero.rotation.y=-Math.PI*.5*T.MathUtils.smoothstep(progress,.18,.35);
    for(const crossing of crossings){
      const at=.3+.7*crossing;
      if(previous<at&&progress>=at){
        rewardSound('wing');
        sparks.burst(point(crossing),48,undefined,3);
      }
    }
    return progress===1;
  }
  return {piers,update,fly,rock,endSlabs:[lip,threshold]};
}
