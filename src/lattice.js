import {morning} from './morningIsland.js';
import {worldShaderMaterial} from './utils/WorldShaderMaterial.js';
import {makeRevelation} from './revelation.js';
import * as T from 'three';
import {sound} from './audio.js';

const vertex=`
  uniform float dissolve; varying float ash; uniform float time, birth, power, pixel, wind, motion;
  uniform vec2 cursor;
  attribute float seed;
  varying float light;
  void main(){
    vec3 p=position;
    float a=seed*6.283;
    float age=clamp((time-birth)/.68,0.,1.);
    float scatter=1.-smoothstep(0.,1.,age);
    p+=vec3(cos(a)*.53,sin(a)*.32,sin(a*3.)*.22)*scatter;
    vec2 delta=p.xy-cursor;
    float r=length(delta);
    float wave=wind*exp(-r*r*15.);
    p.xy+=delta*wave*.32;
    p.y+=sin(8.*r-time*7.)*wave*.155+sin(time*2.+a)*.004*motion;
    p.z+=wave*(.36+.13*sin(r*9.-time*5.))+.025*sin(time+a)*motion;
    ash=clamp(dissolve,0.,1.);
    float drift=ash*(.56+.9*seed);
    float angle=a+drift*5.6+position.x*3.;
    p+=vec3(sin(angle)*.96+drift*.55,1.4+seed*1.3,cos(angle)*.67)*drift;
    vec4 view=modelViewMatrix*vec4(p,1.);
    gl_PointSize=clamp(pixel*power*(1.93+.36*sin(time*2.+a))*21./max(1.,-view.z),1.35,7.);
    gl_PointSize*=1.+ash*2.8;
    gl_Position=projectionMatrix*view;
    light=.75+.25*sin(a+time*2.);
  }`;
const fragment=`
  uniform vec3 ink;uniform float opacity;varying float ash;
  varying float light;
  void main(){
    vec2 uv=gl_PointCoord-.5;uv.x+=uv.y*.22*ash;uv.x*=1.+ash*4.;float d=length(uv)*2.;
    gl_FragColor=vec4(ink*light*(1.+ash*2.),opacity*(1.-smoothstep(.45,1.,ash))*(1.-smoothstep(.2,1.,d)));
  }`;

export function createLattice(scene,camera,canvas,target,box,bloom,renderer,onReveal,twin,onRoots,scope,tasks){
  const board=new T.Group();
  board.position.z=twin?morning.boardZ:-2;
  if(twin)board.name='MorningPuzzle';
  // Keep all interaction and lettering in board-local coordinates.
  const resizeBoard=()=>{
    const scale=Math.min(1.36,Math.max(.91,canvas.clientWidth/canvas.clientHeight*1.28));
    board.scale.setScalar(scale);
    board.position.y=(twin?2.65:4.22)-3.6*scale;
    board.updateMatrixWorld(true);
  };
  resizeBoard();
  scope.listen(window,'resize',resizeBoard);
  scene.add(board);
  const sample=document.createElement('canvas');
  sample.width=1536;sample.height=144;
  const ctx=sample.getContext('2d',{willReadFrequently:true});
  const cache=new Map(),lettering=new Map();
  const gold=0xE8D5B7,blue=0xB8D4E3;
  const letterPlane=twin?new T.PlaneGeometry(1,1):null;
  if(letterPlane)scope.own(letterPlane);
  const ritual=makeRevelation(scene,board,target,bloom,renderer);
  const dissolve={value:0};
  const clock={value:0},pixel={value:1};
  function glyph(text,x,y,color,width){
    if(!cache.has(text)){
      ctx.clearRect(0,0,1536,144);
      ctx.font=/[一-鿿]/.test(text)?'300 78px Microsoft YaHei Light, Microsoft YaHei, sans-serif':'300 104px Segoe UI Light, sans-serif';
      if(twin)ctx.font=/[一-鿿]/.test(text)?'500 82px Microsoft YaHei, sans-serif':'500 104px Segoe UI, sans-serif';
      ctx.fillStyle='#fff';
      const w=Math.ceil(ctx.measureText(text).width)+12;
      ctx.fillText(text,6,108);
      if(twin){
        const stamp=document.createElement('canvas');
        stamp.width=w;stamp.height=144;
        const letteringContext=stamp.getContext('2d');
        letteringContext.font=ctx.font;
        letteringContext.lineJoin='round';
        letteringContext.lineWidth=7;
        letteringContext.strokeStyle='#233344';
        letteringContext.strokeText(text,6,108);
        letteringContext.drawImage(sample,0,0);
        const map=new T.CanvasTexture(stamp);
        map.colorSpace=T.SRGBColorSpace;
        scope.own(map);lettering.set(text,map);
      }
      const pixels=ctx.getImageData(0,0,w,144).data;
      const vertices=[],seeds=[];
      for(let row=0;row<144;row+=2)for(let col=0;col<w;col+=2){
        if(pixels[(row*w+col)*4+3]<80)continue;
        vertices.push((col-w/2)/w,(72-row)/w,(Math.random()-.5)*.012);
        seeds.push(Math.random());
      }
      const geometry=new T.BufferGeometry();
      geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
      geometry.setAttribute('seed',new T.Float32BufferAttribute(seeds,1));
      cache.set(text,geometry);
      scope.own(geometry);
    }
    const material=worldShaderMaterial({
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      uniforms:{time:clock,pixel,dissolve,motion:{value:1},opacity:{value:twin?.035:.45},birth:{value:clock.value},power:{value:1},wind:{value:0},cursor:{value:new T.Vector2(100,100)},ink:{value:new T.Color(color)}},
      vertexShader:vertex,fragmentShader:fragment
    });
    const points=new T.Points(cache.get(text),material);
    if(twin){
      // 光粒下叠加连续笔画，保留负号、括号和不等号的边缘。
      const map=lettering.get(text);
      const ink=new T.MeshBasicMaterial({map,color:0xfff5db,transparent:true,depthWrite:false,fog:false});
      ink.onBeforeCompile=shader=>{
        shader.uniforms.letterDissolve=dissolve;
        shader.fragmentShader='uniform float letterDissolve;\n'+shader.fragmentShader.replace('#include <alphamap_fragment>',
          '#include <alphamap_fragment>\ndiffuseColor.a*=1.-smoothstep(0.,.3,letterDissolve);');
      };
      scope.own(ink);
      const face=new T.Mesh(letterPlane,ink);
      face.scale.y=map.image.height/map.image.width;
      face.renderOrder=5;points.add(face);
    }
    points.scale.setScalar(width);
    points.position.set(x,y,0);
    points.userData.width=width;
    points.renderOrder=4;
    points.frustumCulled=false;
    board.add(points);
    return points;
  }
  const lines=twin?[glyph("解不等式：x² + x − 2 < 0",0,8.85,blue,9.8)]:[
    glyph('y = 1/',-4.35,8.85,blue,2.68),
    glyph('(x + 1)',-1.42,8.85,gold,3.05),
    glyph('+ √',1.07,8.85,blue,1.68),
    glyph('(2 − x)',3.58,8.85,gold,3.1)
  ];
  const factors=twin?[glyph('(x + 2)',-2.2,5.35,gold,3.6),glyph('(x − 1)',2.2,5.35,blue,3.6)]:[];
  let projecting=false;
  factors.forEach(f=>f.visible=false);
  const shade=new T.Mesh(new T.PlaneGeometry(19,10),worldShaderMaterial({
    side:T.DoubleSide,transparent:true,depthWrite:false,uniforms:{veil:{value:1}},
    vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:twin
      ?'uniform float veil;varying vec2 st;void main(){vec2 p=(2.*st-1.)*vec2(.83,1.24);float r=length(p);float f=1.-smoothstep(.22,1.07,r);vec3 c=mix(vec3(.065,.085,.145),vec3(.22,.25,.37),smoothstep(0.,.92,r));gl_FragColor=vec4(c,f*.88*veil);}'
      // 第一关：暮色薄纱，中心偏深紫以托住光粒文字，边缘大范围羽化并透出天空
      :'uniform float veil;varying vec2 st;void main(){vec2 p=(2.*st-1.)*vec2(1.,1.25);float r=length(p*vec2(.82,1.));float f=1.-smoothstep(.22,1.02,r);vec3 c=mix(vec3(.11,.09,.19),vec3(.3,.22,.3),smoothstep(0.,.9,r));gl_FragColor=vec4(c,f*.86*veil);}'
  }));
  shade.position.set(0,6.25,-.14);
  shade.renderOrder=2;
  board.add(shade);
  const halo=new T.Mesh(new T.RingGeometry(.955,1,96),new T.MeshBasicMaterial({color:gold,side:T.DoubleSide,transparent:true,depthWrite:false}));
  const landing=halo.clone();
  landing.material=halo.material.clone();
  landing.material.color.set(0x76edff);
  const socket=new T.Mesh(new T.CircleGeometry(1,64),new T.MeshBasicMaterial({
    color:twin?0x103957:0x3a2f52,side:T.DoubleSide,transparent:true,opacity:twin?.46:.32,depthWrite:false
  }));
  socket.renderOrder=2;
  board.add(socket);
  halo.renderOrder=landing.renderOrder=3;
  board.add(halo,landing);
  const guide=new T.Group();
  board.add(guide);
  for(let i=0;i<7;i++){
    const dash=new T.Mesh(new T.CylinderGeometry(.038,.038,.085,6),halo.material);
    guide.add(dash);
  }
  guide.add(new T.Mesh(new T.ConeGeometry(.15,.26,10),halo.material));
  for(const part of guide.children)part.renderOrder=3;
  const ray=new T.Raycaster(),mouse=new T.Vector2(),hit=new T.Vector3();
  const plane=new T.Plane(new T.Vector3(0,0,1),-board.position.z);
  const prompt=box.querySelector('p'),options=box.querySelector('.runes'),note=box.querySelector('output');
  const anchor=new T.Vector3();
  let question=null;
  const questionShade=shade.clone();
  questionShade.material=shade.material.clone();
  questionShade.renderOrder=3;
  questionShade.visible=false;
  board.add(questionShade);
  function clearQuestion(){
    if(!question)return;
    board.remove(question);
    question.material.dispose();
    question=null;
    questionShade.visible=false;
    box.classList.remove('asking');
  }
  function ask(task){
    const [x,y]=task.to;
    const width=task.ask.length*.56;
    question=glyph(task.ask,x,y-.98,0xE8D5B7,width);
    question.material.uniforms.power.value=.78;
    question.material.uniforms.motion.value=.08;
    question.material.uniforms.opacity.value=twin?.035:.21;
    question.material.uniforms.birth.value=clock.value-.56;
    question.position.z=.08;
    questionShade.position.set(x,y-1.13,-.05);
    questionShade.scale.set((width+3)/19,.215,1);
    questionShade.visible=true;
    box.classList.add('asking');
    prompt.textContent=task.ask;
    followHint();
  }
  function followHint(){
    const source=lines[tasks[step]?.from];
    box.classList.toggle('following-source',!!source&&!question);
    if(!source&&!question){
      box.style.removeProperty('left');
      box.style.removeProperty('top');
      box.style.removeProperty('visibility');
      return;
    }
    anchor.copy(question?.position ?? source.position);
    anchor.y -= question ? .47 : .68;
    anchor.applyMatrix4(board.matrixWorld).project(camera);
    const bounds=canvas.getBoundingClientRect();
    const half=box.offsetWidth/2+5;
    box.style.left=T.MathUtils.clamp((anchor.x+1)*bounds.width/2,half,bounds.width-half)+'px';
    box.style.top=Math.min((1-anchor.y)*bounds.height/2,bounds.height-box.offsetHeight-8)+'px';
    box.style.visibility=anchor.z>1||anchor.z<0?'hidden':'';
  }
  let step=0,held=null,ghost=null,waiting=false,inside=false;
  const fragments=[];
  function locate(e){
    const rect=canvas.getBoundingClientRect();
    mouse.set(2*(e.clientX-rect.left)/rect.width-1,1-2*(e.clientY-rect.top)/rect.height);
    ray.setFromCamera(mouse,camera);
    inside=!!ray.ray.intersectPlane(plane,hit);
    if(!inside)return false;
    board.worldToLocal(hit);
    const task=tasks[step];
    if(projecting||!task||waiting||!board.visible)return false;
    const source=lines[task.from];
    return Math.abs(hit.x-source.position.x)<source.userData.width/2+.32&&Math.abs(hit.y-source.position.y)<.69;
  }
  function discard(){
    for(const p of fragments){board.remove(p);p.material.dispose();}
    fragments.length=0;
    ghost=null;
  }
  function next(preview=false,settled=false){
    const task=tasks[step];
    if(task.result){
      discard();
      const final=step===tasks.length-1;
      const width=task.width??(final?8.3:step<2?4.25:3.1);
      lines.push(glyph(task.result,...task.to,final?gold:blue,width));
    }
    if(twin && step===1)onRoots(preview,factors);
    step++;
    waiting=false;
    clearQuestion();
    options.replaceChildren();
    note.textContent='';
    prompt.textContent=tasks[step]?.prompt??'星光共鸣';
    if(step===tasks.length){
      lines.at(-1).material.uniforms.birth.value=-1;
      ritual.trigger(settled);
    }else if(!preview)sound('wing');
  }
  function drop(){
    const task=tasks[step];
    ghost.position.set(...task.to,.1);
    if(!task.answers){
      ghost.position.x=-1.55;
      ghost=null;
      next();
      return;
    }
    if(!twin&&step===tasks.length-1)ghost.position.x=1.55;
    waiting=true;
    ask(task);
    task.answers.forEach((answer,i)=>{
      const button=document.createElement('button');
      button.textContent=answer;
      button.onclick=()=>{
        if(i===0){next();return;}
        note.textContent=task.errors?.[i-1]??(i===2?'−1 会让分母为零，必须用 ∪ 连接挖洞后的两段。':task.error);
        sound('warning');
      };
      options.append(button);
    });
    sound('heart');
  }
  prompt.textContent=tasks[0].prompt;
  scope.listen(canvas,'pointerdown',e=>{
    if(held!==null){e.stopImmediatePropagation();return;}
    if(!locate(e)||!e.isPrimary)return;
    e.stopImmediatePropagation();
    canvas.setPointerCapture(e.pointerId);
    held=e.pointerId;
    const task=tasks[step];
    ghost=glyph(task.copy,hit.x,hit.y,gold,twin?6:step<2?2.55:step<4?4.25:2.7);
    ghost.material.uniforms.birth.value=-1;
    ghost.position.z=.18;
    fragments.push(ghost);
    canvas.style.cursor='grabbing';
    note.textContent='';
  });
  scope.listen(canvas,'pointermove',e=>{
    if(held!==null&&held!==e.pointerId)return;
    const hover=locate(e);
    if(held===null){
      canvas.style.cursor=hover?'grab':e.buttons?'grabbing':'default';
      return;
    }
    e.stopImmediatePropagation();
    if(inside)ghost.position.set(hit.x,hit.y,.18);
  });
  function release(e){
    if(e.pointerId!==held)return;
    held=null;
    canvas.style.cursor='default';
    locate(e);
    const [x,y]=tasks[step].to;
    if(e.type==='pointerup'&&inside&&Math.abs(hit.y-y)<.83&&Math.abs(hit.x-x)<2.6){
      drop();
    }else{
      fragments.pop();
      board.remove(ghost);
      ghost.material.dispose();
      ghost=null;
      note.textContent='把分身拖到下方光圈里再松手';
    }
  }
  for(const type of ['pointerup','pointercancel','lostpointercapture'])scope.listen(canvas,type,release);
  scope.listen(canvas,'pointerleave',()=>{inside=false;});
  return {
    ignite(){lines[0].material.uniforms.birth.value=clock.value;},
    previewPiers(){next(true);next();},
    projectFactors(side){
      projecting=side!==null;
      shade.material.uniforms.veil.value=projecting && side<2?.14:1;
      factors.forEach((f,i)=>{
        f.visible=projecting && side<2;
        f.material.uniforms.opacity.value=i===side?.22:.05;
        f.children[0].material.opacity=i===side?1:.45;
      });
      lines[2].visible=!projecting || side>=2;
      box.hidden=projecting;
    },
    finish(settled){while(step<tasks.length)next(true,settled);},
    get busy(){return ritual.busy;},
    get solved(){return step===tasks.length;},
    get dragging(){return held!==null;},
    get visible(){return board.visible;},
    show(visible){board.visible=visible;box.hidden=!visible;},
    update(time,dt){
      clock.value=time;
      pixel.value=Math.max(.88,canvas.height/760);
      const elapsed=ritual.tick(camera,dt);
      if(elapsed>=0){
        dissolve.value=T.MathUtils.smoothstep(elapsed,.6,2.6);
        shade.material.uniforms.veil.value=1.-T.MathUtils.smoothstep(elapsed,.6,1.6);
        if(elapsed>=2.6){
          shade.visible=false;
          for(const row of lines)row.visible=false;
        }
        if(elapsed>=2.7&&!box.classList.contains('beaconLit')){
          box.classList.add('beaconLit');
          onReveal();
          prompt.textContent='走向圣光照亮的界碑，点亮心火';
        }
      }
      if(!board.visible)return;
      if(!box.hidden)followHint();
      const rows=twin?Math.min(4,step+2):step<2?2:step<4?3:4;
      const height=3.55+(rows-1)*2.15;
      shade.scale.y=T.MathUtils.damp(shade.scale.y,height/10,8,dt);
      shade.position.y=T.MathUtils.damp(shade.position.y,8.85-(rows-1)*.875,8,dt);
      const task=tasks[step];
      socket.visible=halo.visible=landing.visible=guide.visible=!!task&&!waiting&&!projecting;
      if(halo.visible){
        const src=lines[task.from], [x,y]=task.to;
        halo.position.copy(src.position);
        halo.scale.set(src.userData.width*.57,.63,1);
        halo.material.opacity=.64+.31*Math.sin(time*4);
        landing.position.set(x,y,0);
        landing.scale.set(step<4?2.23:3.1,.55,1);
        socket.position.copy(landing.position);
        socket.scale.copy(landing.scale);
        landing.material.opacity=held===null ? .73 : 1;
        guide.children.forEach((obj,i)=>{
          const f=i===7?.73:.3+((i+time*4)%7)*.055;
          obj.position.set(T.MathUtils.lerp(src.position.x,x,f),T.MathUtils.lerp(src.position.y,y,f),.2);
          obj.rotation.z=Math.atan2(y-src.position.y,x-src.position.x)-Math.PI/2;
        });
      }
      for(const points of lines){
        const u=points.material.uniforms;
        const width=points.userData.width;
        const x=(hit.x-points.position.x)/width,y=(hit.y-points.position.y)/width;
        const close=inside&&Math.abs(x)<.68&&Math.abs(y)<.26;
        if(close)u.cursor.value.set(x,y);
        u.wind.value=T.MathUtils.damp(u.wind.value,close?.28:0,9,dt);
        u.power.value=points===lines[task?.from]?1.12+.08*Math.sin(time*4):1;
      }

    }
  };
}

