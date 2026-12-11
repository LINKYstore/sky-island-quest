import {morning} from './morningIsland.js';
import {line} from './morningDialogue.js';
import * as T from 'three';
import {rewardSound,sound} from './audio.js';
import {makePhotonDialogue,photonWords} from './photonWords.js';

export function wings(size){
  const pair=new T.Group(),material=new T.MeshBasicMaterial({color:0xffe7ac,transparent:true,opacity:.8,depthWrite:false});
  for(const sign of [-1,1])for(let i=0;i<3;i++){
    const f=new T.Mesh(new T.OctahedronGeometry(1),material);pair.add(f);
    f.position.set(sign*(.17+.12*i),.07*i,0);f.scale.set(.085,.23+.05*i,.045);f.rotation.z=-sign*(.6+.09*i);
  }
  pair.scale.setScalar(size);return pair;
}
export function canUseFlight(level,wing){
  return level>=3||level===2&&wing;
}

export function makeSkills(scene,hero,altars,sparks,notify,canCast,progressStore,scope,onCast,level){
  const twin=level===2;
  const wingName=twin?'隐形的翅膀':'光之翼';
  const key='sky-island-quest:twinSkills';
  let record;
  try{record=JSON.parse(progressStore.getItem(key));}catch{}
  record??={visits:[0,0,0],wing:false,wave:false};
  const back=new T.Object3D();hero.add(back);back.position.set(0,1,.22);
  const wingLight=new T.MeshBasicMaterial({color:0xffe7ac,transparent:true,opacity:.8,depthWrite:false});
  const arc=new T.Group();scene.add(arc);
  for(const [r,c] of [[1,0xa8e8ff],[.93,0xffdb89]]){
    const m=new T.Mesh(new T.RingGeometry(r-.035,r,64,1,Math.PI/2-.67,1.34),new T.MeshBasicMaterial({color:c,side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
    m.rotation.x=-Math.PI/2;arc.add(m);
  }
  const grains=new Float32Array(160*3);
  for(let i=0;i<160;i++){
    const theta=(Math.random()-.5)*1.34,r=.69+.31*Math.random();
    grains.set([r*Math.sin(theta),(Math.random()-.5)*.055,-r*Math.cos(theta)],3*i);
  }
  const dust=new T.BufferGeometry();dust.setAttribute('position',new T.BufferAttribute(grains,3));
  arc.add(new T.Points(dust,new T.PointsMaterial({color:0xd6eeff,size:.045,transparent:true,blending:T.AdditiveBlending,depthWrite:false})));
  arc.visible=false;
  const shield=new T.Mesh(new T.SphereGeometry(1.35,28,16),new T.MeshBasicMaterial({color:0xffcf69,transparent:true,opacity:.25,wireframe:true}));scene.add(shield);shield.visible=false;
  const beamDots=Array.from({length:36},()=>{const d=new T.Mesh(new T.OctahedronGeometry(.055),wingLight);scene.add(d);d.visible=false;return d;});
  let castAge=2,awardAge=3;
  const target=new T.Vector3(),origin=new T.Vector3();
  const button=document.createElement('button');button.className='skills-button';button.textContent='⚡ 技能';document.querySelector('#game').append(button);
  const panel=document.createElement('dialog');panel.className='skills-sheet';panel.innerHTML='<h2>拯救玩家技能列表</h2><p></p><p></p><button>原地测试特效</button> <button>关闭</button>';document.body.append(panel);
  const [fly,wave]=panel.querySelectorAll('p'),[test,close]=panel.querySelectorAll('button');
  function draw(){
    fly.textContent=canUseFlight(level,record.wing)?'起飞 · 按 F ／ 滑翔 · 长按空格'
      :level===1?'本关可跳跃。第二关获得隐形的翅膀后解锁起飞。':'起飞尚未解锁 · 集齐三座暗黑界碑的隐形的翅膀碎片';
    wave.textContent='光能冲击波 · '+(record.wave?'已解锁':'收齐星芒后再确认一次错误演示')+' · 按 V 释放';
    test.disabled=!record.wave;
  }
  function save(){progressStore.setItem(key,JSON.stringify(record));draw();}
  function cast(){
    if(!record.wave||!canCast()||castAge<.85)return;
    if(panel.open)panel.close();
    onCast();
    castAge=0;arc.visible=true;arc.position.copy(hero.position);arc.position.y+=.6;arc.rotation.y=hero.rotation.y;sound('shockwave');
    const dir=target.set(0,0,-1).applyQuaternion(hero.quaternion);
    altars.forEach((g,i)=>{
      if(!g.visible)return;
      const dx=g.position.x-hero.position.x,dz=g.position.z-hero.position.z,d=Math.hypot(dx,dz);
      if(d>6||Math.abs(hero.position.y-g.position.y)>2.4||dx*dir.x+dz*dir.z<d*Math.cos(.67))return;
      origin.copy(g.position);origin.y+=1;
      if(i===0){shield.position.copy(origin);shield.visible=true;}else{g.visible=false;sparks.burst(origin,100,new T.Color('#b6b1ff'),4);}
    });
  }
  scope.add(() => { button.remove(); panel.remove(); });
  button.onclick=()=>{draw();panel.showModal();};close.onclick=()=>panel.close();test.onclick=cast;
  scope.listen(window,'keydown',e=>{if(e.code==='KeyV'&&!e.repeat)cast();});
  function place(){const r=document.querySelector('#starCoins').getBoundingClientRect();button.style.right=(innerWidth-r.left+7)+'px';button.style.top=r.top+'px';}
  scope.observe(new ResizeObserver(place),document.querySelector('#starCoins'));scope.listen(window,'resize',place);place();draw();
  return {get wing(){return record.wing;},get open(){return panel.open;},grant(){record.wing=record.wave=true;save();rewardSound('item');},
    acknowledge(i){
      record.visits[i-1]++;
      if(!record.wing&&record.visits.every(n=>n>0)){
        record.wing=true;awardAge=0;notify(twin?()=>line('wingAward'):'集齐三座暗黑界碑的星芒，你终于获得了属于自己的'+wingName+'！',6500);rewardSound('wing');
      }
      if(record.wing&&!record.wave&&record.visits.reduce((a,b)=>a+b,0)>=4){
        record.wave=true;notify(twin?()=>line('waveAward'):'执着求索的奖励！你领悟了主动技能【光能冲击波】（按 V 键释放）！',7500);rewardSound('item');
      }
      save();
    },
    update(dt){
      awardAge+=dt;castAge+=dt;
      if(awardAge<2){back.getWorldPosition(target);beamDots.forEach((d,i)=>{const u=T.MathUtils.clamp(awardAge-(i%12)*.075,0,1);d.visible=u>0&&u<1;d.position.copy(altars[1+Math.floor(i/12)].position).lerp(target,u);d.position.y+=1-u+2*Math.sin(Math.PI*u);});}else if(beamDots.some(d=>d.visible))beamDots.forEach(d=>d.visible=false);
      arc.visible=castAge<.85;if(arc.visible){arc.scale.setScalar(.3+6*castAge/.85);arc.children.forEach(m=>m.material.opacity=1-castAge/.85);}
      if(shield.visible){shield.material.opacity=.45*Math.max(0,1-castAge);if(castAge>=1)shield.visible=false;}
    }};
}

export function wingDiscovery(scene,traveler,cat,sparks,oracle,inventory,canInspect,scope){
  const hero=traveler.root,nest=morning.nest,pos=nest.clone();
  const label=document.createElement('button');label.className='ice-talk';label.hidden=true;document.body.append(label);
  photonWords(label,'走近小猫，按 E 看看它发现了什么');
  const hollow=new T.Mesh(new T.SphereGeometry(1,20,12),new T.MeshStandardMaterial({color:0xfff5dd,emissive:0xc8aa6d,emissiveIntensity:.4}));
  hollow.position.copy(nest);hollow.position.y=.04;hollow.scale.set(.63,.16,.52);hollow.visible=false;scene.add(hollow);
  const speech=document.createElement('div');speech.className='ice-thought';speech.hidden=true;document.body.append(speech);
  const dialogue=makePhotonDialogue(speech,scope);
  scope.add(()=>{label.remove();speech.remove();});
  function say(text,onConfirm){dialogue.show(text,onConfirm);}
  let mode='idle',age=0,stage=0;
  const tmp=new T.Vector3(),start=new T.Vector3(),cue={rescuePosition:pos,wag:0};
  function interact(){
    if(mode!=='call'||!canInspect()||hero.position.distanceTo(pos)>2.15)return false;
    mode='dig';age=0;label.hidden=true;hero.rotation.y=Math.atan2(hero.position.x-nest.x,hero.position.z-nest.z);return true;
  }
  label.onclick=interact;
  return {get busy(){return mode==='dig';},get calling(){return mode==='call';},get cue(){return mode==='call'||mode==='dig'?cue:null;},interact,
    start(){mode='call';age=0;start.copy(cat.position);hollow.visible=true;},
    update(dt,camera,pose){
      if(mode==='idle'||mode==='done')return;
      const prev=age;if(!dialogue.open)age+=dt;cue.wag=Math.sin(age*8);
      if(mode==='call'){
        tmp.copy(nest);tmp.x+=.65*Math.sin(age*2);tmp.z+=.46*Math.cos(age*2);tmp.y+=.25*Math.abs(Math.sin(age*4));
        pos.lerpVectors(start,tmp,T.MathUtils.smoothstep(age,0,1.25));
        if(Math.floor(age*1.25)>Math.floor(prev*1.25))sound('catBell');
        tmp.copy(pos);tmp.y+=1.18;tmp.project(camera);label.hidden=!canInspect()||tmp.z>1||Math.abs(tmp.x)>1||Math.abs(tmp.y)>1;
        label.style.left=T.MathUtils.clamp(50+50*tmp.x,25,75)+'%';label.style.top=(50-50*tmp.y)+'%';
      }else{
        pose.motion='idle';
        pose.crouch=T.MathUtils.smoothstep(age,0,.85)*(1-T.MathUtils.smoothstep(age,2.45,3.55));
        if(age>=2.4&&stage===0){stage++;sparks.burst(pos,55);sound('wing');say(()=>line('wingDiscovery'),()=>{});hollow.visible=false;}
        const orbit=T.MathUtils.smoothstep(age,2.4,5.4);pos.copy(nest);pos.x+=Math.sin(orbit*Math.PI*2);pos.z+=1-Math.cos(orbit*Math.PI*2);pos.y+=.9*Math.sin(orbit*Math.PI);
        if(age>=5.8&&stage===1){
          stage++;
          say(()=>line('wingQuestion'),()=>{
            mode='done';inventory.gain('mirror');
            oracle.say(()=>line('wingQuest'));
          });
        }
        if(dialogue.open){
          tmp.copy(hero.position);tmp.y+=1.95-.43*pose.crouch;tmp.project(camera);
          const margin=speech.offsetWidth/2+8;
          speech.style.left=T.MathUtils.clamp((1+tmp.x)*innerWidth/2,margin,innerWidth-margin)+'px';
          speech.style.top=T.MathUtils.clamp((1-tmp.y)*innerHeight/2,speech.offsetHeight+8,innerHeight-8)+'px';
        }
      }
    }};
}
