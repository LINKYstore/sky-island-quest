import * as T from 'three';
import {sound} from './audio.js';
import {worldShaderMaterial} from './utils/WorldShaderMaterial.js';
import {balance, covers, pools} from './lessons.js';
import {makeCastleIsland,castleLayout} from './castleIsland.js';
import {placeTrialCastle} from './art/trialCastle.js';

export const chapters={
  6:{
    title:'暮土基本不等式平衡天平',task:'求最小值 · x > 1',formula:'y = x + 1/(x − 1) + 5',
    fog:0x494263,ground:0x736982,art:balance,
    options:[['配凑同分母 · 2 + 6','yₘᵢₙ = 8'],['直接套用 2 + 5','yₘᵢₙ = 7'],['减 1 后漏掉补偿','yₘᵢₙ = 6']],
    errors:['x 与 1/(x − 1) 的积不是常数。把 x 写成 (x − 1) + 1，再把 1 加到 5 上。','配凑时减去的 1 要加回来。常数变为 6，两个正数的和还至少是 2。']
  },
  7:{
    title:'圣岛含参集合包含光罩',task:'x ∈ A 是 x ∈ B 的充分条件，求 m 的范围',formula:'A = (−4, 3)　B = (m, 6)',
    fog:0x98deda,ground:0x72beaa,art:covers,
    options:[['左界可重合 · 完全包含','m ≤ −4'],['左界严格靠左','m < −4'],['左界向右移动','m ≥ −4']],
    errors:['试试 m = −4。两集合都不含 −4，A 的每个元素仍在 B 中。','若 m = 0，−2 属于 A 却不属于 B。大光罩的左端要向左延伸。']
  },
  8:{
    title:'星光藏宝图韦恩光池',task:'U = {0, 1, …, 10} · 求 A ∩ B 的子集数及 A ∪ B 在 U 中的补集',formula:'A = {2, 4, 5, 7}　B = {1, 5, 7, 9}',
    fog:0x517ea4,ground:0x6391ae,art:pools,
    options:[['子集 4 个 · 并集的补集','4；{0, 3, 6, 8, 10}'],['子集 2 个 · 并集的补集','2；{0, 3, 6, 8, 10}'],['子集 4 个 · 并集的补集','4；{5, 7}']],
    errors:['交集有 2 个元素。每个元素都能选或不选，别漏掉空集和集合本身。','5 和 7 在两圆交叠处。求并集的补集，要找全集中两个圆都没覆盖的数。']
  },
  9:{title:'云岛终极试炼',task:'独立作答 · 五题全对，开启城堡结界',formula:'',fog:0x362960,ground:0x655184}
};

export function makeStage(scene,mark,{mesh,glow,tube,random,scope},{level,chapter}){
  const root=new T.Group();
  root.position.set(0,3,level===9?castleLayout.z:-16);
  scene.add(root);
  const gold=glow('#ffd176',2.5), mint=glow('#68ffd2',1.9);
  const base=new T.MeshStandardMaterial({color:chapter.ground,metalness:.32,roughness:.4});
  const at=(x,y)=>new T.Vector3(x,y,-16);
  const ring=(parent,r,mat,x,y)=>mesh(parent,new T.TorusGeometry(r,.065,8,96),mat,x,y,0);
  const line=(parent,a,b,mat)=>tube(parent,[new T.Vector3(...a),new T.Vector3(...b)],.055,mat,12);
  if(level!==9){
    const platform=mesh(root,new T.CylinderGeometry(10,7,1.5,48),base,0,-3.65,0);
    platform.scale.z=.48;
    const rim=ring(root,9.9,gold,0,-2.88);
    rim.rotation.x=Math.PI/2;rim.scale.y=.48;
  }
  const motes=new T.BufferGeometry();
  motes.setAttribute('position',new T.Float32BufferAttribute(Array.from({length:1200},()=>[(random()-.5)*100,random()*36-5,-random()*70]).flat(),3));
  const stars=new T.Points(motes,new T.PointsMaterial({color:0xffdf94,size:.105}));
  scene.add(stars);
  let castleIsland;
  let animate=()=>{};
  if(level===6){
    const arm=new T.Group();
    arm.position.y=2;
    root.add(arm);
    mesh(root,new T.CylinderGeometry(.22,.85,5,10),base,0,-.5,0);
    const bronze=new T.MeshStandardMaterial({color:'#b98759',metalness:.55,roughness:.38});
    const brass=new T.MeshStandardMaterial({color:'#edc784',metalness:.46,roughness:.32});
    tube(arm,[-6,-3,0,3,6].map(x=>new T.Vector3(x,.25*Math.cos(x*.5),0)),.19,bronze,32);
    ring(root,1.0,brass,0,2);
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6;
      mesh(root,new T.BoxGeometry(.19,.28,.24),bronze,1.02*Math.sin(a),2+1.02*Math.cos(a),0).rotation.z=-a;
    }
    mesh(arm,new T.OctahedronGeometry(.58),gold,0,0,.15);
    const pans=[-1,1].map(sign=>{
      const pan=new T.Group();
      arm.add(pan);
      pan.position.x=sign*5.6;
      for(let i=0;i<3;i++){
        const a=i*2*Math.PI/3,x=1.68*Math.cos(a),z=1.68*Math.sin(a);
        line(pan,[0,0,0],[x,-2.4,z],brass);
      }
      mesh(pan,new T.LatheGeometry([[.02,-.6],[.64,-.48],[1.36,-.23],[1.72,0],[1.75,.075],[1.62,.08],[.63,-.36],[.02,-.42]].map(([r,y])=>new T.Vector2(r,y)),48),bronze,0,-2.42,0);
      ring(pan,1.75,gold,0,-2.36).rotation.x=Math.PI/2;
      mesh(pan,new T.OctahedronGeometry(.57),mint,0,-1.65,0);
      const pos=at(sign*5.6,6);
      mark(sign<0?'x':'1 / (x − 1)',pos,'rune','#ffdf9b');
      return {pan,pos,sign};
    });
    animate=(k,time)=>{
      arm.rotation.z=(.22+.025*Math.sin(time))*(1-k);
      for(const {pan,pos,sign} of pans){
        pan.rotation.z=-arm.rotation.z;
        pos.y=6+sign*5.6*Math.sin(arm.rotation.z);
        pos.x=sign*5.6*Math.cos(arm.rotation.z);
      }
      document.querySelector('.rune').textContent=k>.25?'x − 1':'x';
    };
  }else if(level===7){
    const tide={value:0};
    const water=mesh(scene,new T.CircleGeometry(90,80),worldShaderMaterial({
      uniforms:{tide},vertexShader:'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`varying vec2 p;uniform float tide;void main(){
        float wave=sin(p.x*.71+sin(p.y*.43+tide*.5))+sin(p.y*1.25+p.x*.24-tide*.72);
        float caustic=pow(max(0.,1.-abs(wave)*.92),12.);
        vec3 sea=mix(vec3(.095,.42,.48),vec3(.34,.67,.62),.5+.5*sin(p.y*.11+p.x*.08));
        gl_FragColor=vec4(sea+vec3(.21,.26,.2)*caustic,1.);
      }`}),0,-3,0);
    water.rotation.x=-Math.PI/2;
    for(let i=0;i<8;i++){
      const rock=mesh(scene,new T.DodecahedronGeometry(2+random()*4,1),base,(i%2?1:-1)*(20+random()*20),-3,-random()*45);
      rock.scale.y=.28;
    }
    function dome(color,mat){
      const g=new T.Group();
      root.add(g);
      mesh(g,new T.SphereGeometry(1,48,20,0,Math.PI*2,0,Math.PI/2),new T.MeshBasicMaterial({color,transparent:true,opacity:.24,depthWrite:false,side:T.DoubleSide}));
      mesh(g,new T.TorusGeometry(1,.013,6,80,Math.PI),mat);
      ring(g,1,mat,0,0).rotation.x=Math.PI/2;
      g.position.y=-2.7;
      return g;
    }
    const outer=dome(0xffc341,gold),inner=dome(0x25ff9b,mint);
    inner.position.x=-.75;inner.scale.set(5.25,3.9,2);
    mark('A  (−4, 3)',at(-1,3.1),'rune','#baffdf');
    mark('B  (m, 6)',at(2,7.7),'rune','#ffda83');
    animate=(k,time)=>{
      tide.value=time;
      const left=-3-3*k;
      outer.position.x=(left+9)/2;
      outer.scale.set((9-left)/2,6.6,3.3);
    };
  }else if(level===8){
    const poolsFrame=new T.Group();
    root.add(poolsFrame);
    poolsFrame.rotation.x=-.23;
    const rippleTime={value:0};
    for(const side of [-1,1]){
      const mat=side<0?mint:gold;
      ring(poolsFrame,4.25,mat,side*2.55,0);
      const setting=new T.MeshStandardMaterial({color:side<0?'#778da8':'#c2a078',metalness:.42,roughness:.37});
      mesh(poolsFrame,new T.TorusGeometry(4.41,.105,8,96),setting,side*2.55,0,-.12);
      for(let i=0;i<16;i++){
        const a=i*Math.PI/8;
        mesh(poolsFrame,new T.OctahedronGeometry(i%4?.09:.17),mat,side*2.55+4.43*Math.cos(a),4.43*Math.sin(a),.06);
      }
      const poolSurface=worldShaderMaterial({
        transparent:true,depthWrite:false,uniforms:{rippleTime,tint:{value:new T.Color(side<0?'#6bcfc3':'#e1b272')}},
        vertexShader:'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:`varying vec2 p;uniform vec3 tint;uniform float rippleTime;void main(){
          float r=length(p);float ripple=pow(.5+.5*cos(11.*r+rippleTime*1.25+.4*sin(p.y*2.2)),9.);
          gl_FragColor=vec4(tint*(1.+.42*ripple),.36+.11*ripple+.16*smoothstep(3.4,4.2,r));
        }`
      });
      mesh(poolsFrame,new T.CircleGeometry(4.24,80),poolSurface,side*2.55,0,side*.012);
      mark(side<0?'A · 2, 4':'B · 1, 9',at(side*4.6,4),'rune',side<0?'#afffde':'#ffe192');
    }
    const wings=[5,7].map((n,i)=>{
      const wing=new T.Group();
      poolsFrame.add(wing);
      wing.position.set(-.4,1.55-i*1.95,.3);
      for(const side of [-1,1]){
        const feather=mesh(wing,new T.OctahedronGeometry(.27),gold,side*.27,0,0);
        feather.scale.y=2;feather.rotation.z=-side*.8;
      }
      mark(String(n),at(.6,4.55-i*1.95),'tick','#ffdf89');
      return wing;
    });
    animate=(k,time)=>{
      rippleTime.value=time;
      wings.forEach(w=>w.scale.setScalar(1+k*.45+.1*Math.sin(time*3)));
    };
  }else{
    const crown=new T.Group();
    const crownGold=glow('#ffd176',2);
    scope.own(crownGold);
    root.add(crown);
    for(let i=0;i<5;i++){
      const x=(i-2)*2;
      const h=[3,2,4,2,3][i];
      mesh(crown,new T.OctahedronGeometry(.45),crownGold,x,h,0);
      line(crown,[x,h,0],[x*.83,-1,0],crownGold);
      if(i<4)line(crown,[x,h,0],[x+1,1,0],crownGold);
      if(i>0)line(crown,[x,h,0],[x-1,1,0],crownGold);
    }
    line(crown,[-3.4,-1,0],[3.4,-1,0],crownGold);
    castleIsland=makeCastleIsland(scene,random,scope);
    placeTrialCastle(root,crown,-root.position.y,castleIsland.solid,scope);
    animate=(_,time)=>{
      const intensity=castleIsland.opened?3.4+.45*Math.sin(time*2):1.8+.12*Math.sin(time);
      crownGold.color.set('#ffd176').multiplyScalar(intensity);
    };
  }
  let progress=0;
  return {
    castleIsland,
    update(time,index){
      if(index<0)progress=0;
      stars.rotation.y=time*.012;
      gold.color.set('#ffd176').multiplyScalar(2+progress*2);
      animate(progress,time);
    },
    fly(t,index,from,hero,sparks){
      if(index)return t>1;
      const k=T.MathUtils.smoothstep(t,0,3.6);
      progress=T.MathUtils.smoothstep(t,.35,2.75);
      hero.position.lerpVectors(from,at(0,2),k);
      hero.position.z+=k*2;
      hero.position.y+=Math.sin(k*Math.PI)*2.2;
      hero.rotation.y=0;
      if(t>3.6){sound('wing');sparks.burst(hero.position,85,undefined,6);return true;}
      return false;
    }
  };
}
