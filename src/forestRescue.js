import * as T from 'three';
import {forestNote,sound} from './audio.js';
import {makePhotonDialogue} from './photonWords.js';
import {dialogueScripts} from './dialogueScripts.js';
import './forestRescue.css';

export const forestNodes=[
  ['arrival','小猫奔向蓝宝石'],['capture','蓝宝石放出绝对值结界'],['spell','神谕与星之光'],
  ['scale','绝对之光入袋与往返音阶'],['choice','三座先祖界碑'],
  ['route1','中界碑 · 飞出结界'],['route2','右界碑 · 坠落悬崖'],
  ['route0','左界碑 · 解除禁锢'],['rescued','解救之后 · 先祖传送门、封印与金币']
];
const {line,changed}=dialogueScripts[3];
const clamp=T.MathUtils.clamp,mix=T.MathUtils.lerp;
const ease=(t,a,b)=>T.MathUtils.smoothstep(t,a,b);
const captionDuration=3.6, returnDuration=1.2;
const key='sky-island-quest:forest:rescued';

export function mountForestRescue({axis,portal,scene,hero,cat,camera,altars,markers,inventory,store,progress,sparks,scope,cast,setCastPrompt,canChoose,inPreview}){
  const game=document.querySelector('#game'),guide=document.querySelector('#guide');
  const speech=document.createElement('div');speech.className='oracle-caption shown forest-speech';speech.setAttribute('aria-live','polite');
  game.append(speech);
  const dialogue=makePhotonDialogue(speech,scope,changed);
  const proceed=document.createElement('button');
  proceed.type='button';proceed.className='forest-continue';
  proceed.textContent='点击继续 / 空格';proceed.hidden=true;
  game.append(proceed);
  scope.add(()=>proceed.remove());
  let advanceCaption,advanceRequested;
  scope.listen(proceed,'click',()=>advanceCaption?.());
  scope.listen(window,'keydown',event=>{
    if(event.code!=='Space'||event.repeat||proceed.hidden||event.target.closest?.('input,textarea,select,[contenteditable],dialog,#director'))return;
    event.preventDefault();event.stopImmediatePropagation();advanceCaption?.();
  },true);
  const portalHint=document.createElement('p');portalHint.className='forest-portal-hint';
  document.querySelector('.heading').append(portalHint);
  scope.add(()=>{speech.remove();portalHint.remove();delete game.dataset.forestStage;});
  const {z,unit,span,railZ}=axis, ground=.08, landing=.28;
  const position=new T.Vector3(),source=new T.Vector3(),target=new T.Vector3(),burstAt=new T.Vector3();
  const lastEye=new T.Vector3(),lastAim=new T.Vector3(),returnEye=new T.Vector3(),returnAim=new T.Vector3();
  const cue={rescuePosition:position,facing:Math.PI,wag:0};
  const labels=markers.filter(m=>m.kind==='altar');
  const sealed=new T.MeshStandardMaterial({color:'#424751',emissive:'#131722',roughness:.97,metalness:.12});
  scope.own(sealed);
  let state,age=0,travel=0,rise=0,stageTime=0,catHidden=false,ready=false,receiptShown=false,returnDestination,spellRequestedAt;
  const coins=[],runes=[];
  const runePoints=[[-.24,.78],[0,1.05],[.24,.78],[0,.51],[-.24,.78],[0,.85],[.24,.78]];
  const runeShape=new T.BufferGeometry().setFromPoints(runePoints.map(([x,y])=>new T.Vector3(x,y,.47)));
  scope.own(runeShape);
  for(const g of altars.slice(1)){
    const ink=new T.LineBasicMaterial({color:'#a5b0c1',transparent:true,opacity:0,depthWrite:false});
    scope.own(ink);
    const rune=new T.Line(runeShape,ink);rune.name='ForestSeal';g.add(rune);runes.push({rune,g});
  }
  const coinGeo=new T.CylinderGeometry(.19,.19,.055,20),coinGold=new T.MeshStandardMaterial({color:'#ffcc57',emissive:'#d67a20',emissiveIntensity:.65,metalness:.62,roughness:.26});
  coinGeo.rotateX(Math.PI/2);
  const faceGeo=new T.OctahedronGeometry(.105),shine=new T.MeshBasicMaterial({color:new T.Color(2.8,2.1,.76)});
  for(const r of [coinGeo,coinGold,faceGeo,shine])scope.own(r);
  function fountain(){
    const coin=new T.Mesh(coinGeo,coinGold),star=new T.Mesh(faceGeo,shine);
    star.scale.set(.64,1,.43);coin.add(star);coin.position.copy(altars[0].position);coin.position.y=1.6;
    scene.add(coin);coins.push({coin,t:0,vx:(Math.random()-.5)*2.2,vz:.4+Math.random()*.8});
    inventory.fountainCoin();
  }
  function setAltars(k){
    rise=k;
    altars.forEach((g,i)=>{
      const u=ease(k,i*.12,.76+i*.12);
      g.visible=u>0;g.position.y=-2.45*(1-u);labels[i].point.y=(camera.aspect<.85&&axis.restored?1.91:2.48)+g.position.y;
    });
  }
  function seal(){
    for(const g of altars.slice(1)){
      g.userData.sealMaterial=sealed;
      g.traverse(o=>{
        if(o.isMesh && o.material?.visible!==false && !o.material?.isMeshBasicMaterial)o.material=sealed;
      });
    }
    labels.forEach(({el},i)=>{
      const label=i?'暗黑封印':'星光金币';
      el.classList.add('explained',i?'forest-sealed':'forest-blessed');
      el.querySelector('small').textContent=label;
      el.setAttribute('aria-label',el.getAttribute('aria-label')+' · '+label);
    });
  }
  function refreshText(){
    setCastPrompt(state==='oracle'?line('castSpell'):null);
    guide.textContent=state==='demo'||state==='retry'?line('chooseInterval'):'';
    if(state==='rescued'){
      document.querySelector('.heading p').textContent=line('resonanceRule');
      portalHint.textContent=line('portalGuide');
    }
  }
  scope.listen(window,changed,refreshText);
  function change(next){
    state=next;age=0;receiptShown=false;spellRequestedAt=undefined;catHidden=false;
    speech.style.opacity='1';proceed.hidden=true;advanceCaption=undefined;advanceRequested=false;
    if(next==='returnView'||next==='returnResult'){returnEye.copy(lastEye);returnAim.copy(lastAim);}
    game.dataset.forestStage=next;
    document.querySelector('.heading').hidden=next!=='rescued';
    dialogue.hide();
    refreshText();
    if(next==='oracle'){
      dialogue.caption(()=>line('rescueOracle'));
    }
    if(next==='capture'){axis.flash();sparks.burst(target.set(0,2,z),100,new T.Color('#8de6ff'),5);}
    if(next==='scatter'||next==='tumble'){sound('warning');source.copy(position);}
    if(next==='returnResult'&&returnDestination==='retry')holdAtNine();
    if(next==='release'){
      source.copy(position);burstAt.copy(axis.binding.position);
      sparks.burst(burstAt,145,new T.Color('#bbebff'),5);sound('success');
      axis.captive(false);axis.equation(false);
    }
    if(next==='rescued'){
      portal.open();
      axis.setRestored(true);axis.reveal(1);axis.captive(false);axis.equation(false);
      axis.endpoints(burstAt,1);setAltars(1);seal();cat.scale.setScalar(1);
    }
  }
  function holdAtNine(){
    cat.scale.setScalar(1.55);position.set(span,landing,railZ);cue.facing=-Math.PI/2;
    axis.reveal(1);axis.bind(position,span,4);axis.captive(true);
  }
  function select(i){
    if(i<0||i>=altars.length||!canChoose()||!interactive())return;
    if(state==='rescued'){
      if(i===0)fountain();else altars[i].userData.sealPulse=1;
      return;
    }
    if(i===0){change('release');return;}
    change(i===1?'scatter':'tumble');
  }
  function collect(immediate=false){
    if(state!=='oracle'||!canChoose())return;
    if(!immediate){spellRequestedAt??=Math.max(3.2,age);return;}
    cast();change('collect');
    const bag=inventory.bag.getBoundingClientRect();
    axis.bars.forEach(bar=>{
      const p=bar.position.clone().project(camera),x=(1+p.x)*innerWidth/2,y=(1-p.y)*innerHeight/2;
      for(let i=0;i<20;i++){
        const dot=document.createElement('i');dot.className='forest-mote';game.append(dot);
        const sx=x+(Math.random()-.5)*6,sy=y+(i-9.5)*2.3,dx=bag.left+bag.width/2-sx,dy=bag.top+bag.height/2-sy;
        dot.style.left=sx+'px';dot.style.top=sy+'px';
        scope.animateTransient(dot,[{opacity:.95,transform:'translate(0,0)'},{opacity:1,transform:'translate('+dx*.43+'px,'+(dy*.48-52-i)+'px)'},{opacity:0,transform:'translate('+dx+'px,'+dy+'px) scale(.35)'}],{delay:i*9,duration:770,easing:'ease-in-out'});
      }
    });
    axis.equation(false);
  }
  const canvas=document.querySelector('#world'),ray=new T.Raycaster(),pointer=new T.Vector2();
  let press;
  scope.listen(canvas,'pointerdown',e=>{press=e.button===0?[e.pointerId,e.clientX,e.clientY]:null;});
  scope.listen(canvas,'pointercancel',()=>{press=null;});
  scope.listen(canvas,'pointerup',e=>{
    const down=press;press=null;
    if(!down||down[0]!==e.pointerId||Math.hypot(e.clientX-down[1],e.clientY-down[2])>6||!interactive()||!canChoose())return;
    const r=canvas.getBoundingClientRect();
    pointer.set(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height);
    ray.setFromCamera(pointer,camera);
    const hit=ray.intersectObjects(altars.filter(o=>o.visible),true)[0];
    if(!hit)return;
    let obj=hit.object;while(obj&&!altars.includes(obj))obj=obj.parent;
    select(altars.indexOf(obj));
  });
  labels.forEach(({el},i)=>scope.listen(el,'click',()=>select(i)));
  function interactive(){return state==='rescued'||state==='retry'||state==='demo'&&rise>=1;}
  function enterPortal(from,to){
    if(state!=='rescued'||!portal.crossed(from,to))return false;
    change('passing');
    progress.complete();
    sparks.burst(target.copy(to).addScaledVector(T.Object3D.DEFAULT_UP,.85),90,new T.Color('#a7ffe9'),3);
    sound('wing');
    scope.timeout(()=>location.assign(inPreview?'?level=4&preview=reset':'?level=4'),680);
    return true;
  }
  function returnFromResult(destination){
    returnDestination=destination;
    if(destination==='rescued')store.setItem(key,'1');
    change('returnResult');
  }
  function fadeCaption(elapsed){
    speech.style.opacity=String(ease(elapsed,0,.4)*(1-ease(elapsed,3.2,captionDuration)));
  }
  function readResult(elapsed,destination){
    const extraHold=advanceRequested?0:.4;
    fadeCaption(elapsed<3.2?elapsed:Math.max(3.2,elapsed-extraHold));
    if(elapsed>=captionDuration+extraHold){returnFromResult(destination);return;}
    proceed.hidden=advanceRequested||elapsed<.4||elapsed>=3.6;
    advanceCaption=()=>{advanceRequested=true;proceed.hidden=true;};
  }
  function startDemo(){
    holdAtNine();axis.equation(false);travel=0;change('demo');
  }
  // One flight between endpoints is a single parabola. Each integer crossing is handled
  // once, including the endpoint, independently of how many frames the flight takes.
  function hop(dt){
    const prev=travel;travel+=dt/3.8;
    const leg=Math.floor(travel),u=travel-leg,side=leg%2?1:-1;
    position.set(side*span*(2*u-1),landing+4.0*4*u*(1-u),railZ);
    cue.facing=side*Math.PI/2;
    for(let edge=Math.floor(prev*10)+1;edge<=Math.floor(travel*10);edge++){
      const segment=(edge-1)%10+1,direction=Math.floor((edge-1)/10)%2?1:-1;
      if(segment<=5){axis.light(-direction,6-segment);}
      else{const step=segment-5;axis.light(direction,step);forestNote(step,direction);}
    }
    axis.bind(position);
  }
  function update(dt){
    if(state==='approach'&&!ready){ready=cat.visible;if(!ready)dt=0;}
    age+=dt;stageTime+=dt;axis.update(dt);
    cue.wag=Math.sin(stageTime*7);
    for(const {rune,g} of runes){
      const pulse=Math.max(0,(g.userData.sealPulse||0)-dt*1.25);
      g.userData.sealPulse=pulse;rune.material.opacity=pulse*.68;
    }
    for(let i=coins.length-1;i>=0;i--){
      const o=coins[i];o.t+=dt;
      o.coin.position.set(altars[0].position.x+o.vx*o.t,1.6+4.5*o.t-3.6*o.t*o.t,altars[0].position.z+o.vz*o.t);
      o.coin.rotation.set(.25+o.t*2,o.t*10,.12);o.coin.scale.setScalar(1-ease(o.t,1.08,1.42));
      if(o.t>1.42){o.coin.removeFromParent();coins.splice(i,1);}
    }
    if(state==='approach'){
      const u=ease(age,.65,4.55);
      position.lerpVectors(source,target.set(0,ground,railZ),u);position.y+=.15*Math.abs(Math.sin(u*70));
      cue.facing=Math.atan2(-source.x,railZ-source.z);
      if(age>=5.75)change('capture');
    }else if(state==='capture'){
      const beam=ease(age,.16,.65),push=ease(age,.67,1.95);
      axis.reveal(ease(age,0,1.4));position.set(span*push,mix(ground,landing,push)+.87*4*push*(1-push),railZ);
      axis.captive(age>.16);axis.bind(position,position.x,mix(2,position.y+1.5,beam)+2.22*push);
      axis.shoot(position,beam);
      cue.facing=Math.PI/2;axis.equation(age>1.68);
      if(age>=5.78){holdAtNine();change('returnView');}
    }else if(state==='returnView'&&age>=returnDuration){
      change('oracle');
    }else if(state==='oracle'){
      const fade=spellRequestedAt===undefined?0:ease(age,spellRequestedAt,spellRequestedAt+.4);
      speech.style.opacity=String(ease(age,0,.4)*(1-fade));
      if(fade===1)collect(true);
    }else if(state==='collect'){
      if(age>=.99&&!receiptShown){
        receiptShown=true;
        const receipt=line('receiveLight');
        if(!inventory.gain('absoluteLight',receipt))inventory.notifyItem('absoluteLight',receipt);
        dialogue.caption(()=>line('receiveLight'));
      }
      if(receiptShown)fadeCaption(age-.99);
      if(age>=.99+captionDuration)startDemo();
    }else if(state==='demo'){
      setAltars(Math.min(1,Math.max(0,age-7.6)/1.2));hop(dt);
    }else if(state==='scatter'||state==='tumble'){
      const scatter=state==='scatter',u=ease(age,0,.46);
      if(scatter){
        position.lerpVectors(source,target.set(span,landing,railZ),u);
        const f=clamp((age-.46)/1.42,0,1);position.x+=f*16;position.z-=f*5;
        position.y+=4.7*4*f*(1-f)+f*1.4;cue.facing=Math.PI/2;
        cat.scale.setScalar(1.55*(1-ease(f,.57,1)));
        catHidden=f>=1;
      }else{
        const x=-3*unit;
        const fall=clamp(age/.75,0,1);
        position.set(mix(source.x,x,fall),mix(source.y,landing,fall*fall)+2.4*4*fall*(1-fall),railZ);
        const bounce=clamp((age-.75)/.55,0,1),slide=clamp((age-1.30)/1.05,0,1);
        position.x-=bounce*.65+slide*(span+unit*2+x);position.y+=1.2*4*bounce*(1-bounce);
        position.y-=6*ease(slide,.67,1)**2;
        cue.facing=-Math.PI/2;catHidden=slide>=1;
      }
      axis.bind(position);axis.captive(!catHidden);
      if(scatter)axis.surge(age);
      const reading=age-(scatter?1.88:2.35);
      if(reading>=0&&!receiptShown){
        const failure=state;
        receiptShown=true;dialogue.caption(()=>line(failure));
      }
      if(receiptShown)readResult(reading,'retry');

    }else if(state==='release'){
      axis.shatter(burstAt,age);
      const k=ease(age,0,1.35);axis.endpoints(burstAt,k);
      if(k===1&&!axis.restored){axis.setRestored(true);portal.open();sparks.burst(target.set(-span,.6,railZ),45);sparks.burst(target.set(span,.6,railZ),45);}
      const toCenter=ease(age,.35,1.66),home=ease(age,1.66,4.1);
      position.lerpVectors(source,target.set(0,ground,railZ),toCenter);
      target.set(.91,0,.88).applyAxisAngle(T.Object3D.DEFAULT_UP,hero.rotation.y).add(hero.position);
      cat.scale.setScalar(mix(1.55,1,home));position.lerp(target,home);position.y+=.19*Math.abs(Math.sin((toCenter+home)*34));
      cue.facing=home>0?Math.atan2(target.x,target.z-railZ):Math.atan2(-source.x,railZ-source.z);
      if(age>=4.15&&!receiptShown){
        receiptShown=true;dialogue.caption(()=>line('resonanceRule'));
      }
      if(receiptShown)readResult(age-4.15,'rescued');
    }else if(state==='returnResult'&&age>=returnDuration){
      change(returnDestination);
    }
  }
  function preview(id){
    if(id==='arrival')return;
    position.set(0,ground,railZ);ready=true;
    if(id==='capture'){change('capture');return;}
    holdAtNine();axis.equation(true);
    if(id==='spell'){change('returnView');return;}
    if(id==='scale'){change('oracle');collect(true);return;}
    if(!inventory.has('absoluteLight'))inventory.gain('absoluteLight',line('receiveLight'));
    startDemo();
    if(id==='choice')return;
    setAltars(1);age=8.8;
    if(id==='rescued'){change('rescued');return;}
    if(id.startsWith('route'))select(Number(id.slice(-1)));
  }
  function cameraGoals(eye,aim,camera,yaw,elevation){
    shotGoals(eye,aim,camera,yaw,elevation);
    lastEye.copy(eye);lastAim.copy(aim);
  }
  function shotGoals(eye,aim,camera,yaw,elevation){
    if(state==='oracle'||state==='passing')return;
    const halfFov=Math.tan(T.MathUtils.degToRad(camera.fov/2));
    const fit=(wide,pad)=>Math.max(pad,wide/(halfFov*camera.aspect));
    if(state==='returnView'||state==='returnResult'){
      const blend=1-ease(age,0,returnDuration);
      aim.lerp(returnAim,blend);
      eye.lerp(returnEye,blend);
      return;
    }
    if(state==='approach'||state==='capture'||state==='collect'||state==='demo'&&age<8.8){
      const wide=fit(span+4,16.8);
      if(state==='approach'){
        const blend=ease(age,.15,4.55);
        aim.lerp(target.set(0,2.45,z),blend);
        eye.lerp(target.set(1.2,3.9,z+fit(2.8,6.4)),blend);
      }else if(state==='capture'){
        const blend=ease(age,0,2.28);
        aim.set(0,mix(2.45,2.3,blend),z);
        eye.set(mix(1.2,0,blend),mix(3.9,5.3,blend),z+mix(fit(2.8,6.4),wide,blend));
      }else{
        const tracking=state==='demo'?ease(age,0,1.2)*(1-ease(age,7.6,8.8)):0;
        const sweep=state==='collect'?ease(age,0,.85)*(1-ease(age,1.1,2.4)):0;
        const focus=position.x*.14*tracking+2.6*sweep;
        const blend=state==='collect'?ease(age,0,.8):1;
        aim.lerp(target.set(focus,mix(2.3,1.9,tracking)+1.3*sweep,z),blend);
        eye.lerp(target.set(focus*.55,mix(5.3,4.1,tracking),z+wide),blend);
      }
      return;
    }
    if(state==='retry'||state==='rescued'&&returnDestination==='rescued')return;
    if(state==='rescued'||state==='demo'){
      const rescued=state==='rescued',depth=Math.min(0,hero.position.z)*.66;
      if(rescued)for(const label of labels)label.point.y=camera.aspect<.85?1.91:2.48;
      const blend=rescued?ease(hero.position.z,-5,3):1,home=rescued?ease(hero.position.z,2,7.4):0;
      const d=fit(6.9,12.3),x=hero.position.x*.35,z=-7.8+depth*.6+home*2.8;
      const orbit=Math.max(2.7,hero.position.z*.45)+d+(rescued?home*3.1:-depth*.22)-z;
      aim.lerp(target.set(x,rescued?1.6:1.15,z),blend);
      eye.lerp(target.set(x+orbit*Math.sin(yaw),6.7+d*.11+elevation*8,z+orbit*Math.cos(yaw)),blend);
      return;
    }
    if(state==='release'&&age>1.55&&age<4.15){
      const d=fit(4.8,8.3);
      aim.set(position.x*.6,1.14,position.z-2.1);
      eye.set(position.x*.45+2,4.25+d*.09,position.z+d);
      return;
    }
    const focus=state==='release'?0:state==='scatter'?Math.min(13,position.x*.67):state==='tumble'?Math.max(-7.3,position.x*.57):camera.aspect>=1?3.05:1.3;
    const d=fit(state==='scatter'||state==='tumble'?5.5:span+4,state==='scatter'||state==='tumble'?10.5:16.8);
    aim.set(focus,2.3,z);eye.set(focus,4.35+d*.075,z+d);
  }
  source.set(.95,ground,.68).add(hero.position);
  position.copy(source);cat.scale.setScalar(1.55);setAltars(0);
  const alreadyRescued=!inPreview&&store.getItem(key)==='1';
  if(alreadyRescued)portal.open(true);
  change(alreadyRescued?'rescued':'approach');
  return {select,preview,update,cameraGoals,interactive,collect,enterPortal,
    get awaitingSpell(){return state==='oracle';},get rescued(){return state==='rescued';},
    get canMove(){return state==='returnView'||state==='oracle'||interactive();},get cue(){return state==='rescued'?null:catHidden?false:cue;},
    get ticks(){return axis.restored;},get labels(){return rise>.72;},
    hint(i){return i<0?'':state==='rescued'?line(i===0?'callCoin':'touchSeal'):'选择 '+labels[i].el.getAttribute('aria-label');}
  };
}
