import {worldShaderMaterial} from './utils/WorldShaderMaterial.js';
import * as T from 'three';
import {sound} from './audio.js';

export const masks=[
  ['戴上 t 面具 · 3(t − 1) + 2','f(x) = 3x − 1','proof'],
  ['反向代入 3(t + 1) + 2','f(x) = 3x + 5','proof'],
  ['凭感觉换系数和常数','f(x) = 2x + 3','proof']
];
export const errors=[null,
  ['反解时要减 1','差点就对啦！因为 t = x + 1，两边同时减 1 就得到 x = t − 1。代回去时记得减 1 哦！'],
  ['先给括号戴上面具','不能直接把数字凑在一起哦，先给 (x + 1) 戴上 t 面具，把 x 替换成 (t − 1) 试试看！']
];

export function makeVault(scene,mark,{mesh,glow,stoneShape,stone,random}){
  const gold=glow('#ffcc78',2.8), blue=glow('#71dfff',2);
  const dark=stone.clone();
  dark.color.set(0x5961ae);
  const z=-15;
  const stage=new T.Group();
  stage.position.z=z;
  scene.add(stage);
  for(let i=0;i<3;i++){
    mesh(stage,stoneShape(21-i,9-i,.6,.14),dark,0,-2.2+i*.72,0);
    const rim=mesh(stage,new T.TorusGeometry(4-i*.45,.035,6,96),gold,0,-1.53+i*.72,0);
    rim.rotation.x=Math.PI/2;
    rim.scale.x=2.3;
  }
  const gems=[];
  for(const sign of [-1,1]){
    const x=sign*6;
    mesh(stage,new T.CylinderGeometry(.7,1.28,2.25,8),dark,x,1,0);
    for(const y of [.3,1.97])mesh(stage,new T.CylinderGeometry(1,1,.08,8),gold,x,y,0);
    const gem=mesh(stage,new T.OctahedronGeometry(.81),sign<0?blue:gold,x,3.5,0);
    gem.scale.y=1.58;
    gems.push(gem);
    mark(sign<0?'t = x + 1':'x = t − 1',new T.Vector3(x,5.55,z),'rune',sign<0?'#9befff':'#ffe59e');
  }
  mark('f(x + 1) = 3x + 2',new T.Vector3(0,7.3,z),'rune','#fff1c1');
  const gate=new T.Group();
  gate.position.y=3.45;
  stage.add(gate);
  for(const radius of [2.65,2.92,3.06])mesh(gate,new T.TorusGeometry(radius,.033,8,96),radius===2.92?blue:gold);
  for(let i=0;i<32;i++){
    const a=i*Math.PI/16;
    const gem=mesh(gate,new T.OctahedronGeometry(.1),gold,2.8*Math.sin(a),2.8*Math.cos(a),0);
    gem.scale.y=i%4?1:3;
    gem.rotation.z=-a;
  }
  const portal=mesh(gate,new T.CircleGeometry(2.6,64),worldShaderMaterial({
    uniforms:{time:{value:0},power:{value:0}},transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 v;uniform float time,power;
      void main(){vec2 p=v*2.-1.;float r=length(p);
      float s=pow(.5+.5*cos(atan(p.y,p.x)*5.+r*13.-time*2.),4.);
      vec3 col=mix(vec3(.035,.09,.43),vec3(.22,.73,1.),s*.55+r*.33);
      gl_FragColor=vec4(col+power*vec3(2.,1.3,.35)*(1.-r+s*.25),.86);}`
  }));
  const beads=Array.from({length:64},(_,i)=>mesh(stage,new T.OctahedronGeometry(.055),i%2?gold:blue));
  const relics=[];
  for(let i=0;i<16;i++){
    const relic=new T.Group();
    scene.add(relic);
    relic.position.set((i%2?1:-1)*(8.8+random()*10),2+random()*8,-5-random()*27);
    if(i%3){
      mesh(relic,new T.OctahedronGeometry(.28+random()*.47),i%2?blue:gold).scale.y=1.75;
    }else{
      for(const side of [-1,1]){
        const page=mesh(relic,new T.BoxGeometry(.84,.08,1.14),gold,side*.42,.1,0);
        page.rotation.z=side*.26;
        mesh(relic,new T.BoxGeometry(.92,.12,1.25),dark,side*.42,0,0).rotation.z=side*.26;
      }
      relic.rotation.x=.55;
    }
    relics.push([relic,relic.position.y]);
  }
  const stars=new T.BufferGeometry();
  const coords=Array.from({length:1800},()=>[(random()-.5)*130,random()*47-10,9-random()*90]).flat();
  stars.setAttribute('position',new T.Float32BufferAttribute(coords,3));
  const sky=new T.Points(stars,new T.PointsMaterial({color:0xffe1ab,size:.105,transparent:true,opacity:.89}));
  scene.add(sky);
  let elapsed=0;
  function update(time,index){
    if(index<0)elapsed=0;
    const k=index===0?T.MathUtils.smoothstep(elapsed,.25,1.95):0;
    const positions=stars.attributes.position;
    for(let i=0;i<positions.count;i++)positions.setY(i,(coords[i*3+1]+10+time*.46)%47-10);
    positions.needsUpdate=true;
    relics.forEach(([object,y],i)=>{
      object.position.y=y+.55*Math.sin(time+i);
      object.rotation.y=time*.38+i;
    });
    gate.rotation.z=time*.22+k*Math.PI;
    portal.material.uniforms.time.value=time;
    portal.material.uniforms.power.value=k;
    gems.forEach((gem,i)=>{
      gem.position.set((i?1:-1)*6*(1-k),3.45+Math.sin(time*2+i)*.16+Math.sin(k*Math.PI)*1.5,.43);
      gem.rotation.y=time+k*6;
      gem.visible=k<1;
    });
    beads.forEach((obj,i)=>{
      const u=(time*.48+i/64)%1;
      obj.position.set((i%2?1:-1)*6*(1-u),3.45+Math.sin(u*6.28+time)*.4,.55+Math.cos(u*6.28+time)*.4);
    });
  }
  function fly(t,index,from,hero,sparks){
    if(index)return t>.85;
    if(!elapsed)sparks.burst(new T.Vector3(0,3.45,z),80,undefined,6);
    if(elapsed<1.95&&t>=1.95){
      sound('wing');
      sparks.burst(new T.Vector3(0,3.45,z),170,undefined,9);
    }
    elapsed=t;
    const k=T.MathUtils.smoothstep(t,.2,4.25);
    hero.position.lerpVectors(from,new T.Vector3(0,2.75,z-.8),k);
    hero.position.y+=Math.sin(k*Math.PI)*1.7;
    hero.rotation.y=0;
    return t>=4.35;
  }
  return {fly,update};
}

export function maskArtwork(){
  return `<svg class="maskMath" viewBox="0 0 660 478" role="img" aria-label="设 t = x + 1，移项得 t − 1 = x，即 x = t − 1。代入并展开得 f(t) = 3t − 3 + 2 = 3t − 1，故 f(x) = 3x − 1。">
    <defs>
      <marker id="multiplyTip" viewBox="0 0 10 10" markerWidth="6" markerHeight="6" refX="9" refY="5" orient="auto">
        <polygon points="0,0 10,5 0,10" fill="#ffdb87"/>
      </marker>
    </defs>
    <g class="caption">
      <text class="introMask" x="330" y="26">给括号里的 x + 1 戴上新面具 t</text>
      <text class="crossHint" x="330" y="26">+1 过等号要变号成 −1</text>
      <text class="appear" style="--delay:5s" x="330" y="26">左右翻个身，算出旧面具 x 等于多少</text>
    </g>
    <text class="introMask" x="237" y="100">设</text>
    <text x="330" y="100">=</text>
    <path class="goldArc sun shine" pathLength="1" d="M418 90 Q354 4 290 90"/>
    <g class="leftSide sun">
      <text class="slideT" x="288" y="100">t</text>
      <g class="carry shine"><text class="outPlus" x="418" y="100">+ 1</text><text class="inMinus" x="418" y="100">− 1</text></g>
    </g>
    <text class="rightSide sun" x="372" y="100">x</text>
    <g class="appear" style="--delay:7.4s">
      <rect x="65" y="143" width="530" height="126" rx="20" opacity=".35"/>
      <text x="175" y="229">f(</text>
      <text class="removeMask sun shine" x="229" y="229">x + 1</text>
      <text class="insertMask sun shine" x="229" y="229">t</text>
      <text x="300" y="229">) =</text><text x="343" y="229">3</text>
      <text class="removeMask sun shine" x="399" y="229">· x</text>
      <text class="insertMask sun shine" x="399" y="229">(t − 1)</text>
      <text x="478" y="229">+ 2</text>
      <g class="sun shine" marker-end="url(#multiplyTip)">
        <path class="multiply" d="M343 200 Q354 163 373 200"/>
        <path class="multiply" style="animation-delay:10.65s" d="M343 200 Q381 119 414 200"/>
      </g>
    </g>
    <g class="appear" style="--delay:11.65s">
      <text x="278" y="324">f(t) = 3t</text>
      <text class="combine sun shine" x="396" y="324">− 3 + 2</text>
      <text class="appear sun" style="--delay:13.95s" x="369" y="324">− 1</text>
    </g>
    <text class="appear caption" style="--delay:15s" x="330" y="383">把自变量 t 改名为 x，函数规则不变</text>
    <text class="answer sun" style="animation-delay:16s" x="330" y="448" font-size="44">f(x) = 3x − 1</text>
  </svg>`;
}
