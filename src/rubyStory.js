import {makeExperiment} from './experiment.js';
import * as T from 'three';
import {makeTraveler} from './traveler.js';
import {makePlayerHero} from './playerHero.js';
import {mesh,glow,tickZ} from './scenery.js';
import {sound} from './audio.js';
import {icon} from './inventory.js';

export function makeRubyStory(scene,traveler,scenery,inventory,sparks,guide,camera,twin,onAcknowledge,routes,scope){
  const tool=twin?"mirror":"glove",loot=twin?"prism":"ruby",toolName=twin?"双生光镜":"金手套";
  const rock=scenery.rock;
  const gray=new T.MeshLambertMaterial({
    color:0x919191,emissive:0x292929,transparent:true,opacity:.64,
    depthWrite:false,side:T.DoubleSide,forceSinglePass:true
  });
  scope.own(gray);
  const clone=makePlayerHero(scene,null,scope,{outfit:traveler.outfitId??'sky',shadowMaterial:gray});
  clone.ready.then(()=>{
    if(scope.active)scope.add(traveler.onOutfitChange(id=>{void clone.setOutfit(id);}));
  });
  clone.root.visible=false;
  const elder=makeTraveler(scene);
  const light=glow('#ffdf9a',2.4);
  elder.root.traverse(child=>{if(child.isMesh){child.material=light;child.castShadow=false;}});
  elder.root.visible=false;
  elder.root.scale.setScalar(1.45);
  const shaft=mesh(scene,new T.ConeGeometry(.9,12,32,1,true),new T.MeshBasicMaterial({color:0xffdd85,transparent:true,opacity:.18,side:T.DoubleSide,blending:T.AdditiveBlending,depthWrite:false}));
  shaft.visible=false;
  const cloud=new T.Group();
  scene.add(cloud);
  const geometry=new T.BufferGeometry();
  const seeds=[];
  for(let i=0;i<330;i++){
    const a=Math.random()*Math.PI*2,r=.8+Math.random()*.9;
    seeds.push(Math.cos(a)*r,Math.sin(a*3)*.23+Math.random()*.66,Math.sin(a)*r);
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(seeds,3));
  cloud.add(new T.Points(geometry,new T.PointsMaterial({size:.054,color:new T.Color(3,1.9,.53),transparent:true,opacity:.9,blending:T.AdditiveBlending,depthWrite:false})));
  cloud.visible=false;
  const beam=mesh(scene,new T.CylinderGeometry(.034,.084,1,10),light);
  beam.visible=false;
  const button=document.createElement('button');
  button.id='glove';button.hidden=true;button.innerHTML=icon(tool)+'点击使用 · '+toolName;
  document.querySelector('#game').append(button);
  scope.add(() => button.remove());
  const original=rock.position.clone(),hero=traveler.root;
  const altar=new T.Vector3(routes[1].x,0,routes[1].z);
  const hand=new T.Vector3(),up=new T.Vector3(0,1,0),dir=new T.Vector3();
  const smooth=T.MathUtils.smoothstep;
  const origin=new T.Vector3(),forward=new T.Vector3(),side=new T.Vector3();
  const approachDuration=.86;
  let approachDistance=0,warningConfirmed=false;
  const rippleMaterial=new T.MeshBasicMaterial({color:0xe8d5b7,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending});
  const ripple=mesh(scene,new T.RingGeometry(.97,1,80),rippleMaterial);
  ripple.rotation.x=-Math.PI/2;ripple.visible=false;
  let poseTime=0;

  const experiment=makeExperiment(scene,clone,gray,hero,scenery,(i,origin)=>{

    inventory.reward(i,origin);onAcknowledge?.(i);
  },camera,sparks,twin,routes,scope);
  let state='idle',t=0,meteor=false,shown=false,missing=false;
  rock.visible=!inventory.has(loot);
  button.onclick=()=>{
    if(state!=='hover'||!inventory.has(tool))return;
    state='capture';t=0;button.hidden=true;beam.visible=true;sound('heart');
  };
  return {
    experiment,shadowReady:clone.ready,
    skipIntro(){shown=true;},
    get shown(){return shown;},
    get demoAltar(){return ['reach','peel','automatic'].includes(state);},
    enterGate(){missing=true;},
    get catCue(){
      if(missing||experiment.swallowed)return false;
      if(experiment.carriedCat)return experiment.carriedCat;
      if(state==='cat')return t;

      return ['reach','peel','automatic'].includes(state)?3:null;
    },
    get reactionCut(){return (t===0&&(state==='reach'||state==='elder'))||experiment.cameraCut;},
    get frozenPoseTime(){return state==='reach'&&t>=approachDuration || state==='peel'||state==='automatic'?poseTime:null;},
    get engaged(){return experiment.active||state!=='idle';},
    get hovering(){return state==='hover'||state==='capture';},
    startDemo(){
      shown=true;state='cat';t=0;origin.copy(hero.position);
      warningConfirmed=false;
      forward.subVectors(altar,origin);forward.y=0;
      approachDistance=Math.min(2.3,Math.max(0,forward.length()-1.25));
      if(forward.lengthSq()<.01)forward.set(0,0,-1);else forward.normalize();
      side.set(-forward.z,0,forward.x);
      guide.textContent='小猫发现了一座界碑……';
    },
    startHover(){
      state='hover';t=0;meteor=false;
      hero.position.set(original.x,twin?original.y+.85:3,original.z);button.hidden=false;
      cloud.visible=true;guide.textContent=twin?'使用双生光镜收集桥心光晶':'悬停在 −1 上方，使用先祖赠予的金手套';
      sound('wing');
    },
    cameraGoals(eye,aim){
      if(experiment.active){experiment.camera(eye,aim);return true;}
      if(state==='idle')return false;
      if(state==='cat'){
        const k=smooth(t,1.55,2.62);
        eye.set(altar.x+2.5-k*.9,3.2-k*.45,altar.z+6.4-k*2.4);
        aim.set(altar.x,1.1+k*.69,altar.z+.6*(1-k));
      }else if(state==='reach'||state==='peel'){
        const k=state==='peel'?smooth(t,0,1.22):0;
        // 机位偏向岛心，避免角色靠边时把镜头切进岛边的树或断柱。
        const framing=camera.aspect<1?1.18:1;
        const inward=origin.x*side.x+(origin.z-4)*side.z>0?-1:1;
        eye.copy(hero.position).addScaledVector(forward,1.35*framing).addScaledVector(side,inward*(4.1-.6*k)*framing);
        eye.y+=3.65-.25*k;
        aim.copy(hero.position).addScaledVector(forward,.22+.45*k).addScaledVector(side,.12*k);
        aim.y+=.95+.15*k;
      }else if(state==='elder'){
        // 沿用跳碑反应镜头的侧上方视线，给主角和先祖都留出空间。
        const distance=camera.aspect<1?5.1:4.35;
        eye.set(hero.position.x+distance,hero.position.y+3.2,hero.position.z-1.35);
        aim.copy(hero.position).lerp(elder.root.position,.43);
        aim.y=hero.position.y+1.38;
      }else{
        eye.set(original.x+3.3,twin?original.y+1.95:3.6,original.z+3.9);
        aim.set(original.x,twin?original.y+.45:2,original.z);
      }
      return true;
    },
    update(dt,time,pose){
      if(state==='automatic')pose.reach=1;
      if(experiment.active){
        if(!experiment.update(dt,time))return;
        if(state!=='automatic')return 'experimentDone';
        state='elder';t=0;missing=true;hero.rotation.y=0;inventory.gain(tool);
        elder.root.position.copy(hero.position).add(new T.Vector3(1.35,.13,-.65));
        shaft.position.copy(hero.position);shaft.position.y+=6.2;
        elder.root.visible=shaft.visible=true;
        guide.textContent='先祖赠予奇术道具 · '+toolName;
        sound('heart');sparks.burst(hero.position.clone().add(up),65);return 'elderArrival';
      }
      t+=dt;
      if(state==='cat' && t>=2.65){
        sound('catBell');sparks.burst(altar.clone().addScaledVector(up,1.5),45);
        state='reach';t=0;
        hero.rotation.y=Math.atan2(-forward.x,-forward.z);
        guide.textContent=twin?'小猫触碰了严格不等式的边界':'小猫点亮了未挖洞的航线';
      }else if(state==='reach'){
        const k=smooth(t,0,approachDuration);
        const distance=approachDistance*k;
        hero.position.copy(origin).addScaledVector(forward,distance);
        pose.reach=k;
        if(t<approachDuration){
          const previousDistance=approachDistance*smooth(t-dt,0,approachDuration);
          pose.groundSpeed=Math.max(0,distance-previousDistance)/Math.max(dt,1e-4);
          if(pose.groundSpeed>.1)pose.motion='walk';
          poseTime=time;
        }else{
          pose.groundSpeed=0;
          if(t-dt<approachDuration)experiment.caption.show(['不要跳上去！'],()=>{warningConfirmed=true;});
          if(!warningConfirmed){
            t=Math.min(t,approachDuration+.3);
            experiment.caption.draw(t-approachDuration);
          }
        }
        ripple.position.copy(hero.position);ripple.position.y+=.32;
        const wave=smooth(t,approachDuration+.3,approachDuration+1);
        ripple.visible=wave>0;ripple.scale.setScalar(.18+1.2*wave);
        rippleMaterial.opacity=.5*Math.sin(Math.PI*wave);
        if(warningConfirmed&&t>=approachDuration+1){
          state='peel';t=0;ripple.visible=false;clone.root.visible=true;
        }
      }else if(state==='peel'){
        pose.reach=1;
        const k=smooth(t,0,1.5);
        clone.root.position.copy(hero.position).addScaledVector(forward,1.05*k).addScaledVector(side,.38*k);
        clone.root.rotation.y=hero.rotation.y;gray.opacity=.64*k;
        clone.pose(poseTime+t,dt,{motion:k>.05?'walk':'idle',groundSpeed:.72*k});
        cloud.visible=true;cloud.position.copy(clone.root.position);cloud.position.y+=.78;
        cloud.scale.setScalar(.34);cloud.rotation.y=time;cloud.children[0].material.opacity=.5*Math.sin(k*Math.PI);
        if(t>=1.5){
          cloud.visible=false;cloud.scale.setScalar(1);cloud.children[0].material.opacity=.9;
          state='automatic';experiment.start(1,clone.root.position,true);
        }
      }else if(state==='elder'){
        pose.reach=1-smooth(t,0,.68);

        if(t<1.55)return;
        elder.root.visible=shaft.visible=false;state='idle';return 'gift';
      }else if(state==='hover'||state==='capture'){
        hero.position.y=(twin?original.y+.85:3)+.075*Math.sin(time*1.7);
        pose.glide=.26;pose.raise=state==='capture'?1:.32;
        cloud.position.copy(hero.position);cloud.position.y+=.4;
        cloud.rotation.y=time*.75;
        if(state==='capture'){
          traveler.hand.getWorldPosition(hand);
          const k=smooth(t,0,1.35);
          rock.position.lerpVectors(original,hand,k);
          rock.scale.setScalar(1-.94*k);
          dir.subVectors(hand,rock.position);
          beam.position.copy(rock.position).addScaledVector(dir,.5);
          beam.scale.y=Math.max(.001,dir.length());
          beam.quaternion.setFromUnitVectors(up,dir.normalize());
          if(t>=1.35&&!meteor){
            meteor=true;beam.visible=rock.visible=false;
            sparks.burst(hand,42);
            const point=hand.clone().project(camera),bag=inventory.bag.getBoundingClientRect();
            const star=document.createElement('i');star.className='lootMeteor';
            document.body.append(star);
            const x=(point.x+1)*innerWidth/2,y=(1-point.y)*innerHeight/2;
            star.style.left=x+'px';star.style.top=y+'px';
            scope.animateTransient(star,[{transform:'scale(1.4)'},{transform:'translate('+(bag.left+bag.width/2-x)+'px,'+(bag.top+bag.height/2-y)+'px) scale(.4)'}],{duration:700,easing:'ease-in'});
          }
          if(t>=2.1){
            inventory.gain(loot);cloud.visible=false;state='idle';
            guide.textContent=twin?'双生光晶已收集 · 飞向右塔':'红宝石已封印 · 飞向 2 号光门';return 'resume';
          }
        }
      }
    }
  };
}
