import * as T from 'three';
import {landing,doorstep} from './castleIsland.js';
import {makePhotonDialogue} from './photonWords.js';
import {mountTrial} from './trial.js';
import {sound} from './audio.js';

const passKey='sky-island-quest:trial:passed';
const teaser='勇士啊，即将进入你的领地。期待吧。';

export function mountCastleQuest({island,garden,hero,scope,progress,store,guide,stopMotion,returnToStart}){
  const from=new T.Vector3(),anchor=new T.Vector3();
  const routePoint=new T.Vector3();
  let highFlight=false,flightCeiling=0;
  let stage='sealed',elapsed=0,totalWalk=0,allCleared=false;
  const launch=document.createElement('button');
  launch.id='launch';launch.type='button';launch.setAttribute('aria-keyshortcuts','E');
  guide.before(launch);
  const caption=document.createElement('div');
  caption.className='oracle-caption shown castle-teaser';
  document.body.append(caption);
  const dialogue=makePhotonDialogue(caption,scope);
  const quiz=mountTrial(()=>{
    stopMotion();
    store.setItem(passKey,'1');
    island.unlock();
    stage=island.opening?'opening':'ready';sound('success');draw();
  },scope);
  const menu=document.querySelector('.chapterMenu');
  const replay=document.createElement('button');
  replay.type='button';replay.className='castle-replay';replay.textContent='重玩第九关';
  menu.querySelector('nav').append(replay);
  replay.onclick=()=>{
    if(busy())return;
    menu.open=false;store.setItem(passKey,'0');resetGarden();
    stopMotion();returnToStart();draw();
  };
  const title=document.querySelector('.heading p');
  scope.add(()=>{caption.remove();launch.remove();replay.remove();});
  const saved=store.getItem(passKey);
  if(saved==='1'||(saved===null&&progress.cleared)){
    island.unlock(true);stage='ready';
  }
  function resetGarden(){
    garden.resetPetals();island.seal();stage='sealed';
  }
  const busy=()=>quiz.open||['opening','flying','walking','arrival','ending'].includes(stage);
  function inForecourt(){
    const p=hero.position;
    return island.supports(p.x,p.z)&&p.z>doorstep.z-.35&&Math.abs(p.x)<4.8&&p.y<1.55;
  }
  function draw(){
    replay.hidden=stage!=='ready'&&stage!=='finished';
    const near=inForecourt();
    const label=stage==='sealed'?'开始独立试炼':stage==='ready'?(near?'走向城门':'飞向城堡'):'';
    if(launch.textContent!==label)launch.textContent=label;
    launch.hidden=!label;
    const hint=stage==='opening'?'五题全对 · 城堡结界正在开启':stage==='flying'?'飞越云海 · 前庭着陆':
      stage==='ready'&&near?'向前走到大门前':stage==='ending'?'第九关通关 · 下集预告':
      stage==='finished'?(allCleared?'全部关卡完成 · 云岛盛典':'第九关已通关'):'';
    if(guide.textContent!==hint)guide.textContent=hint;
    const objective=stage==='sealed'?'独立作答 · 五题全对，开启城堡结界':
      ['arrival','ending','finished'].includes(stage)?'终极试炼完成':'试炼已通过 · 与小猫在城门前会合';
    if(title.textContent!==objective)title.textContent=objective;
  }
  function directFlight(out,u){
    const k=T.MathUtils.smoothstep(u,0,1);
    out.lerpVectors(from,landing,k);out.x+=1.85*Math.sin(k*Math.PI);out.y+=5.3*Math.sin(u*Math.PI);
  }
  function routeHitsCastle(walking){
    const target=walking?doorstep:landing;
    const steps=Math.max(24,Math.ceil(from.distanceTo(target)/.1));
    for(let i=1;i<=steps;i++){
      if(walking)routePoint.lerpVectors(from,target,i/steps);
      else directFlight(routePoint,i/steps);
      const surface=island.solid.height(routePoint.x,routePoint.z);
      if(walking?surface>1.3:surface>routePoint.y+.04)return true;
    }
    return false;
  }
  function act(){
    if(busy()||stage==='finished')return;
    stopMotion();
    if(stage==='sealed'){quiz.start();return;}
    from.copy(hero.position);elapsed=0;
    if(inForecourt()&&!routeHitsCastle(true)){
      totalWalk=Math.max(.12,Math.hypot(from.x-doorstep.x,from.z-doorstep.z)/1.85);
      stage='walking';
    }else{
      highFlight=routeHitsCastle(false);flightCeiling=Math.max(from.y,island.solid.peak+1.8);
      stage='flying';sound('wing');
    }
    draw();
  }
  function finish(){
    stage='arrival';elapsed=0;
    allCleared=progress.complete();stopMotion();draw();
  }
  launch.onclick=act;
  draw();
  return {
    get busy(){return busy();},
    get stage(){return stage;},
    get viewingGarden(){return stage==='finished'&&hero.position.distanceToSquared(doorstep)<12;},
    act,
    preview(id){
      dialogue.hide();stopMotion();resetGarden();
      returnToStart();draw();quiz.preview(id);
    },
    update(dt,t,pose,interactive,grounded){
      island.update(dt,t,hero);
      const p=hero.position;
      if(!interactive)return;
      if(stage==='opening'&&!island.opening)stage='ready';
      if(quiz.open)return;
      if(stage==='arrival'){
        elapsed+=dt;
        if(elapsed>=1.15){
          stage='ending';
          dialogue.show(teaser,()=>{stage='finished';draw();});
        }
      }else if(stage==='flying'){
        elapsed+=dt;
        const u=Math.min(1,elapsed/(highFlight?7.2:4.8));
        const lastX=p.x,lastZ=p.z;
        if(highFlight){
          p.lerpVectors(from,landing,T.MathUtils.smoothstep(u,.28,.73));
          p.y=T.MathUtils.lerp(from.y,flightCeiling,T.MathUtils.smoothstep(u,0,.28))
            -flightCeiling*T.MathUtils.smoothstep(u,.73,1);
        }else directFlight(p,u);
        if(Math.hypot(lastX-p.x,lastZ-p.z)>.001)hero.rotation.y=Math.atan2(lastX-p.x,lastZ-p.z);
        pose.motion='dive';pose.glide=1;pose.flare=T.MathUtils.smoothstep(u,.73,1);
        if(u===1){stage='ready';hero.rotation.y=0;pose.motion='idle';pose.glide=0;pose.land=1;sound('heart');}
      }else if(stage==='walking'){
        elapsed+=dt;
        const k=Math.min(1,elapsed/totalWalk);
        p.lerpVectors(from,doorstep,k);p.y=island.floorY(p.x,p.z);
        hero.rotation.y=Math.atan2(from.x-doorstep.x,from.z-doorstep.z);
        pose.motion='walk';pose.groundSpeed=1.85;pose.stride=.37;
        if(k===1)finish();
      }else if(stage==='ready'&&grounded&&pose.groundSpeed>.08&&Math.abs(p.x-doorstep.x)<1.05&&Math.abs(p.z-doorstep.z)<.43){
        finish();
      }
      if(island.opened&&!island.opening&&stage!=='flying'&&grounded&&island.supports(p.x,p.z)&&p.y<=island.floorY(p.x,p.z)+.08)garden.arrive();
      draw();
    },
    updateCaption(camera){
      if(!dialogue.open)return;
      anchor.copy(hero.position);anchor.y+=2.2;anchor.project(camera);
      const top=(1-anchor.y)*innerHeight*.5-caption.offsetHeight;
      caption.style.top=Math.max(12,Math.min(innerHeight-caption.offsetHeight-12,top))+'px';
      caption.style.left=T.MathUtils.clamp((1+anchor.x)*50,34,66)+'%';
    }
  };
}
