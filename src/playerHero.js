import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {bindFlightCape} from './utils/flightCape.js';
import {makeBlacksmithFlightCape} from './utils/blacksmithFlightCape.js';
import {makeSkyCape} from './art/skyCape.js';
import {makeGlidePose} from './art/glidePose.js';
import {makeCrouchPose} from './art/crouchPose.js';
// 调试：?art=fly 强制滑翔姿态，?art=flare 强制降落姿态（截图检查用）
const artFlag=typeof location!=='undefined'?new URLSearchParams(location.search).get('art'):null;
import {capeThemes,defaultCapeTheme} from './utils/capeThemes.js';

const clipNames={
  idle:['待机','idle'], walk:['行走','walk'], run:['跑步','run'],
  jump:['跳跃','jump'], fall:['跳下','jump_down'], dive:['俯冲','dive'],
  cast:['施法','cast_a_spell'], cheer:['欢呼','cheer','clap'], heart:['比心','heart_pose'],
  greet01:['问候_01','greet_01'], greet04:['问候_04','greet_04']
};
const playback={
  jump:{once:true,speed:3.2},fall:{once:true,speed:2.2},cast:{once:true,speed:1.9}
};

// Add a compatible skinned model here to expose it in the wardrobe.
const outfits={
  blacksmith:{label:'光锻铁匠',file:'npc_blacksmith.glb'},
  classic:{label:'经典白裙',file:'player_hero.glb'},
  sky:{label:'云野青袍',file:'player_sky.glb'}
};
const blacksmithFallbacks={
  run:['walk',1.55],
  jump:['idle',1],
  fall:['idle',1],
  dive:['idle',1],
  cast:['greet_01',1.35]
};

export const PLAYER_HEIGHT = 1.64;

// 角色归一化到 PLAYER_HEIGHT 后，原速动画支撑脚向后扫过地面的速度。
const gaitSpeed={
  classic:{walk:.87,run:2.5},
  sky:{walk:.87,run:2.5},
  blacksmith:{walk:.41,run:.41} // 奔跑复用行走动画。
};

// 每个循环里的左右脚触地相位。铁匠的跑步也使用行走片段。
const walkContacts=[.10,.36,.60,.86];
const runContacts=[.17,.43,.67,.93];

export function makePlayerHero(scene,sparks,scope,{outfit='blacksmith',cape:initialCape,shadowMaterial}={}){
  const root=new T.Group();
  root.name=shadowMaterial?'PlayerShadow':'PlayerHero';
  scene.add(root);
  const body=new T.Group(),hand=new T.Group();
  body.rotation.y=Math.PI; // The model faces +Z, gameplay forward is -Z.
  hand.position.set(.28,.96,-.08);
  root.add(body,hand);
  let mixer, model, cape, glidePose, crouchPose, wrist, leftWrist, hips, active, requested='idle';
  // 滑翔姿态的平滑状态：weight 总权重，dive 俯冲混合，flare 降落混合，pitch 身体俯仰
  const glide={weight:0,dive:0,flare:0,pitch:0,bank:0,yaw:0};
  root.userData.glide=glide;
  if(artFlag&&!shadowMaterial)window.__hero={root,body,glide};
  if(artFlag&&!shadowMaterial)import('./art/clipCheck.js').then(m=>m.installClipCheck(()=>model));
  const pivot=new T.Vector3(), pivotRot=new T.Vector3();
  const qx=new T.Quaternion(), qz=new T.Quaternion(), qy=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),Math.PI);
  const axisX=new T.Vector3(1,0,0), axisZ=new T.Vector3(0,0,1);
  let actions=new Map(), resources=new Set(), outfitId, request=0;
  const outfitListeners=new Set();
  let capeTheme=initialCape&&Object.hasOwn(capeThemes,initialCape)?initialCape:defaultCapeTheme;
  function setCapeTheme(id){
    if(!Object.hasOwn(capeThemes,id))return false;
    capeTheme=id;
    cape?.setTheme(capeThemes[id]);
    return true;
  }
  const sample=new T.Vector3(), hipCenter=new T.Vector3();
  let hipPose;
  function play(name,restart=false){
    const next=actions.get(name)??actions.get('idle');
    if(!next||next===active&&!restart)return;
    next.reset().setEffectiveWeight(1).play();
    if(active&&active!==next)next.crossFadeFrom(active,.16,false);
    active=next;
    root.userData.animation=next.getClip().name;
  }
  function own(asset,resources){
    asset.traverse(node=>{
      if(!node.isMesh)return;
      resources.add(node.geometry);
      if(node.isSkinnedMesh)resources.add(node.skeleton);
      for(const material of [node.material].flat()){
        resources.add(material);
        for(const value of Object.values(material))if(value?.isTexture)resources.add(value);
      }
    });
  }
  function release(){
    mixer?.stopAllAction();
    if(model)mixer?.uncacheRoot(model);
    model?.removeFromParent();
    resources.forEach(resource=>resource.dispose());
  }

  async function setOutfit(id){
    if(!Object.hasOwn(outfits,id))return false;
    const token=++request;
    if(id===outfitId)return true;
    const owned=new Set();
    try{
      const gltf=await new GLTFLoader().loadAsync(import.meta.env.BASE_URL+'models/'+outfits[id].file);
      const nextModel=gltf.scene;
      own(nextModel,owned);
      if(!scope.active||request!==token){
        owned.forEach(resource=>resource.dispose());
        return false;
      }
      nextModel.updateMatrixWorld(true);
      const bounds=new T.Box3().setFromObject(nextModel,true);
      const height=bounds.getSize(sample).y;
      if(!(height>0))throw Error('时装模型高度无效');
      const scale=PLAYER_HEIGHT/height;
      const joints=new Map();
      nextModel.traverse(node=>{
        if(node.isMesh)node.castShadow=node.receiveShadow=true;
        if(node.isBone)joints.set(node.name.toLowerCase().replace(/^mixamorig:?/,'').replace(/[^a-z0-9]/g,''),node);
      });
      if(!joints.has('hips'))throw Error('時裝模型缺少髖部骨骼');
      const nextCape=id==='blacksmith'
        ?makeBlacksmithFlightCape(nextModel,joints,sparks,owned)
        :id==='sky'?makeSkyCape({scene,model:nextModel,joints,sparks,poseArms:false}):bindFlightCape(nextModel,sparks);
      const nextGlide=id==='sky'?makeGlidePose(nextModel,joints):null;
      if(nextCape.dispose)owned.add(nextCape);
      nextCape.setTheme(capeThemes[capeTheme]);
      const nextMixer=new T.AnimationMixer(nextModel),nextActions=new Map();
      for(const [name,aliases] of Object.entries(clipNames)){
        const native=gltf.animations.find(clip=>aliases.includes(clip.name.toLowerCase()));
        const fallback=id==='blacksmith'?blacksmithFallbacks[name]:undefined;
        const clip=native??(fallback&&gltf.animations.find(clip=>clip.name===fallback[0])?.clone());
        if(!clip)continue;
        const action=nextMixer.clipAction(clip);
        if(playback[name]?.once){action.setLoop(T.LoopOnce,1);action.clampWhenFinished=true;}
        action.timeScale=native?(playback[name]?.speed??1):fallback[1];
        nextActions.set(name,action);
      }
      if(!nextActions.has('idle'))throw Error('时装模型缺少待机动画');
      release();
      // 飞行披风会改写 body 的四元数，换装时恢复共用的站立朝向。
      body.position.set(0,0,0);body.rotation.set(0,Math.PI,0);
      outfitId=id;model=nextModel;cape=nextCape;glidePose=nextGlide;mixer=nextMixer;actions=nextActions;resources=owned;active=undefined;
      wrist=joints.get('righthand');leftWrist=joints.get('lefthand');
      crouchPose=makeCrouchPose(model,joints);
      hips=joints.get('hips');
      hipCenter.copy(hips.position);hipPose=hips.position.clone();
      model.scale.multiplyScalar(scale);
      model.position.y-=bounds.min.y*scale;
      body.add(model);
      play(requested);
      mixer.update(0);
      if(shadowMaterial){
        nextModel.traverse(node=>{
          if(node.isMesh){
            node.material=Array.isArray(node.material)?node.material.map(()=>shadowMaterial):shadowMaterial;
            node.castShadow=node.receiveShadow=false;
          }
        });
        if(nextCape.mesh){
          // 青袍斗篷的顶点使用世界坐标。挂在灰影下只为继承显隐。
          nextCape.mesh.matrixWorldAutoUpdate=false;
          nextCape.mesh.material=shadowMaterial;
          nextCape.mesh.castShadow=nextCape.mesh.receiveShadow=false;
          root.add(nextCape.mesh);
        }
      }
      outfitListeners.forEach(listener=>listener(id));
      return true;
    }catch(error){
      owned.forEach(resource=>resource.dispose());
      if(scope.active&&token===request)console.error('主角时装加载失败',error);
      return false;
    }
  }
  const ready=setOutfit(Object.hasOwn(outfits,outfit)?outfit:'blacksmith');
  scope.add(()=>{release();root.removeFromParent();});

  return {
    root,hand,ready,setOutfit,setCapeTheme,
    get leftHand(){return leftWrist;},
    onOutfitChange(listener){
      outfitListeners.add(listener);
      if(outfitId)listener(outfitId);
      return ()=>outfitListeners.delete(listener);
    },
    outfits:Object.entries(outfits).map(([id,outfit])=>[id,outfit.label]),
    get outfitId(){return outfitId;},
    get capeTheme(){return capeTheme;},
    duration(name){const action=actions.get(name);return action?action.getClip().duration/action.timeScale:0;},
    restartMotion(name){if(active===actions.get(name))play(name,true);},
    pose(time,dt,{motion='idle',groundSpeed,capeFlying=false,diving=false,lean=0,flip=0,tumble=0,flare=0,land=0,crouch=0}={}){
    requested=motion;
    if(!shadowMaterial&&(artFlag==='fly'||artFlag==='flare')){capeFlying=true;flare=artFlag==='flare'?1:0;motion='dive';root.position.y=Math.max(root.position.y,1.1);}
    if(!mixer)return;
    play(glidePose&&capeFlying&&!flip&&!tumble&&(motion==='dive'||motion==='fall'||motion==='jump')?'idle':motion); // 云野青袍滑翔/降落以待机为底，四肢由 glidePose 接管
    for(const gait of ['walk','run']){
      const action=actions.get(gait);
      if(!action)continue;
      const defaultRate=outfitId==='blacksmith'?(blacksmithFallbacks[gait]?.[1]??1):1;
      action.timeScale=groundSpeed===undefined?defaultRate:Math.max(.1,groundSpeed/gaitSpeed[outfitId][gait]);
    }
    crouchPose?.restore();
    if(hips)hips.position.copy(hipPose);
    const gait=motion==='walk'||motion==='run'?actions.get(motion):null;
    const previousPhase=gait?gait.time/gait.getClip().duration:0;
    mixer.update(dt);
    if(hips){
      hipPose.copy(hips.position);
      // World locomotion stays with gameplay physics. Keep the clip's body
      // bounce, while removing horizontal travel and long vertical root motion.
      hips.position.x=hipCenter.x;
      hips.position.z=hipCenter.z;
      hips.position.y=hipCenter.y+T.MathUtils.clamp(hipPose.y-hipCenter.y,-.105,.10);
    }
    const base=lean+tumble+flip;
    if(glidePose){
      const on=capeFlying&&!flip&&!tumble;
      glide.weight=T.MathUtils.damp(glide.weight,on?1:0,on?4.2:7,dt);
      glide.dive=T.MathUtils.damp(glide.dive,diving?1:0,3.5,dt);
      if(on)glide.flare=T.MathUtils.damp(glide.flare,flare,5,dt);else if(glide.weight<.05)glide.flare=0; // 着地后保持降落姿态淡出
      // 转向时向内侧倾斜（压坡度），像鸟一样划弧
      const yawNow=root.rotation.y, turn=Math.atan2(Math.sin(yawNow-glide.yaw),Math.cos(yawNow-glide.yaw))/Math.max(dt,1e-4);
      glide.yaw=yawNow;
      const bankGoal=T.MathUtils.clamp(turn*.16,-.6,.6)*glide.weight*(1-glide.flare);
      glide.bank=T.MathUtils.damp(glide.bank,bankGoal,4,dt);
      // 滑翔俯身约 70°，俯冲更平，降落时身体立起
      const flyPitch=T.MathUtils.lerp(T.MathUtils.lerp(-1.22,-1.48,glide.dive),-.22,glide.flare)+Math.sin(time*1.3)*.035;
      glide.pitch=T.MathUtils.damp(glide.pitch,T.MathUtils.lerp(base,flyPitch,glide.weight),flip?40:6,dt);
      // 绕胯部而不是脚底旋转，身体在原地放平
      qx.setFromAxisAngle(axisX,glide.pitch);qz.setFromAxisAngle(axisZ,glide.bank);
      qz.multiply(qx);
      body.quaternion.copy(qz).multiply(qy);
      pivot.set(0,.88*glide.weight,0);
      body.position.copy(pivot).sub(pivotRot.copy(pivot).applyQuaternion(qz));
      body.position.y-=land*land*.07; // 着地时轻微下蹲缓冲
      model.updateMatrixWorld(true);
      glidePose.apply(time,glide.weight,glide.dive,glide.flare);
    }else{
      body.rotation.x=T.MathUtils.damp(body.rotation.x,base,flip?40:8,dt);
    }
    crouchPose?.apply(crouch);
    if(wrist){wrist.getWorldPosition(sample);hand.position.copy(root.worldToLocal(sample));}
    cape.update(time,dt,capeFlying,diving);
    if(gait&&active===gait){
      const phase=gait.time/gait.getClip().duration;
      const contacts=motion==='run'&&outfitId!=='blacksmith'?runContacts:walkContacts;
      return contacts.some(contact=>phase<previousPhase
        ?contact>previousPhase||contact<=phase
        :contact>previousPhase&&contact<=phase);
    }
  }};
}
