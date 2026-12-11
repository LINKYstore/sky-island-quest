import {makeMorningCamera} from './morningCamera.js';
import {line,dialogueChanged} from './morningDialogue.js';
import {makePlayerHero} from './playerHero.js';
import {mountPhotoMode} from './photoMode.js';
import {actionKeys,mountHeroActions,mountWardrobe} from './heroControls.js';
import {mountTouchTools} from './touchTools.js';
import {canUseFlight,makeSkills,wingDiscovery} from './playerSkills.js';
import {makeIceRescue} from './iceRescue.js';
import './iceRescue.css';
import {twinFilmRate,rightRiseStart,towersReady} from './pierRise.js';
import {mountDirector} from './director.js';
import {createProgressStore} from './progressStore.js';
import {mountProgress} from './finale.js';
import {createSceneScope, disposeBridgeScene} from './sceneScope.js';
import {makeAltarReveal} from './altarReveal.js';
import {mountMusic} from './music.js';
import { makeOracle } from './oracle.js';
import { makeCat } from './cat.js';
import {makeInventory} from './inventory.js';
import {makeRubyStory} from './rubyStory.js';
import { mountPuzzle } from './photons.js';
import {mountCastleQuest} from './castleQuest.js';
import { chapters } from './chapters.js';
import { errors, maskArtwork } from './vault.js';
import { feedback } from './mirror.js';
import {forestNodes,mountForestRescue} from './forestRescue.js';
import {mountMirrorAtlas} from './parity/mirrorAtlas.js';
import {makeStarLight} from './starLight.js';
import { mountLevels } from './twins.js';
import { twinArtwork } from './twinMath.js';
import { twinTasks } from './twinLesson.js';
import { createScroll } from './scroll.js';
import * as T from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { glow, mesh, makeScenery, makeRoutes, makeRandom, start, tickZ } from './scenery.js';
import { makeSparks } from './traveler.js';
import { sound, stepSound, toggleAudio } from './audio.js';
import { mountLevelArt } from './art/level1Art.js';
import { LEVEL_ART } from './art/constants.js';
import { mountLevel1Vfx } from './art/level1Vfx.js';

const $=id=>document.getElementById(id);
const canvas=$('world');
const clamp=T.MathUtils.clamp;
const mix=T.MathUtils.lerp;
const smooth=(a,b,t)=>T.MathUtils.smoothstep(t,a,b);
export function mountLevel(renderer, {levelId: level, previewMode: previewNode, onComplete}, bridge) {
  const scope = createSceneScope();
  const progressStore = createProgressStore(previewNode);
  const chapter = chapters[level];
  const vault = level===5, mirror = level===4, forest = level===3, twins = level===2;
  const config = {level, chapter, vault, mirror, forest, twins};
  const routes = makeRoutes(config);
  const random = makeRandom();
  const scene=new T.Scene();
  scene.fog=new T.FogExp2(chapter?chapter.fog:vault?0x101444:mirror?0x947aab:twins?0xe8baca:0xe7c6ac,.014);
  const camera=new T.PerspectiveCamera(52,1,.1,600);
  const progress = mountProgress(scope, progressStore, level, onComplete);
  scope.add(() => { if (level === 1) disposeBridgeScene(scene, scope); });
  try {
    initialize();
    return {unmount() {
      if (!scope.active) return;
      renderer.setAnimationLoop(null);
      scope.dispose();
      renderer.renderLists.dispose();
    }};
  } catch (error) {
    renderer.setAnimationLoop(null);
    scope.dispose();
    throw error;
  }

  function initialize() {
    mountLevels(config, scope);
    progress.sync();
    if (level === 1) {
      scope.add(() => {
        const game = canvas.parentElement;
        game.inert = false;
        game.classList.remove('stoneBridge');
        document.body.classList.remove('faultFrozen');
        $('markers').replaceChildren();
        $('action').hidden = true;
        $('flash').style.opacity = '';
        $('stick').firstElementChild.style.transform = '';
        canvas.style.cursor = '';
        if ($('result').open) $('result').close();
      });
    }
    if(level<=2)canvas.parentElement.classList.add('stoneBridge');
    const coarse=matchMedia('(pointer: coarse)').matches;
    renderer.setPixelRatio(Math.min(devicePixelRatio,coarse?1:1.4));
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=T.PCFShadowMap;
    renderer.toneMapping=T.ACESFilmicToneMapping;
    renderer.toneMappingExposure=1.03;
    const light=new T.DirectionalLight(vault?0xa8afff:0xffe0ac,2.25);
    light.position.set(-16,24,-23);
    light.target.position.set(0,0,-9);
    light.castShadow=true;
    light.shadow.mapSize.set(1536,1536);
    Object.assign(light.shadow.camera,{left:-20,right:20,top:23,bottom:-22,near:1,far:72});
    light.shadow.bias=-.0005;
    light.shadow.normalBias=.02;
    scene.add(new T.HemisphereLight(0xc9e8ff,0x9a7655,1.66),light,light.target);
    const composer=new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene,camera));
    const bloom=new UnrealBloomPass(new T.Vector2(),.34,.63,1.06);
    composer.addPass(bloom);
    const output = new OutputPass();
    composer.addPass(output);
    scope.add(() => { output.dispose(); bloom.dispose(); composer.dispose(); light.shadow.dispose(); });
    const art=LEVEL_ART[level]?mountLevelArt({level,scene,renderer,composer,camera,light,bloom,scope}):null;
    const tickGate=new T.Vector3(0,1.6,-7-(2+3)*4);
    const markers=[];
    function addMarker(title,point,kind,color,route) {
      const isChoice=forest&&kind==='altar';
      const el=document.createElement(isChoice?'button':'div');
      if(isChoice){el.type='button';el.setAttribute('aria-label',title);}
      el.className='marker '+kind;
      if(color) el.style.setProperty('--ink',color);
      if(route){
        const name=document.createElement('small');
        name.textContent=route.name;
        el.append(name);
      }
      el.append(title);
      if(route){
        const line=document.createElement('b');
        line.className=route.style;
        el.append(line);
      }
      $('markers').append(el);
      markers.push({el,point,kind,altarIndex:route?routes.indexOf(route):-1,wrongAltar:!!route && route!==routes[0]});
    }
    const oracle=makeOracle(scene,level,tickZ(2),scope);
    let gateUnlocked=false;
    const inventory=makeInventory(level,progressStore,scope);
    const scenery=makeScenery(scene,addMarker,config,routes,random,bridge?.build,scope);
    const morningFrame=twins?makeMorningCamera(camera,scenery):null;
    const altarReveal=makeAltarReveal(scene,routes,markers,level>2);
    const puzzle=canvas.parentElement.classList.contains("stoneBridge")?mountPuzzle(scene,camera,canvas,routes[0],bloom,renderer,()=>{
      altarReveal.start();scenery.bridge?.reconnect();
    },twins,(instant,factors)=>{
      scenery.piers.unlock(instant,factors);
      if(!instant){cast();phase='pierRise';flightTime=0;action.hidden=true;keys.clear();}
    },progressStore,scope,twins?twinTasks:bridge.tasks):null;
    const sparks=makeSparks(scene,random);
    const vfx=art?mountLevel1Vfx({scene,sparks,scope,gateOrigin:level===1?tickGate:null,grade:art.grade}):null;
    const traveler=makePlayerHero(scene,sparks,scope,art?{outfit:'sky',cape:LEVEL_ART[level].cape??(twins?'ocean':'sky')}:undefined);
    const starLight=makeStarLight(scene,traveler,scope);
    if(LEVEL_ART[level]?.landmark){
      scenery.artReady?.then(()=>{if(scope.active)art.rescan();});
      scope.add(traveler.onOutfitChange(()=>art.rescan()));
    }
    const hero=traveler.root;

    let freeFlight=null,woodland=null;
    const updateCat=makeCat(scene,hero,camera,canvas,routes,scope,()=>!freeFlight&&(!forest||woodland?.rescued)&&(!scenery.castleIsland||(scenery.castleIsland.opened&&!scenery.castleIsland.opening&&hero.position.distanceTo(cat.position)<3.1)));
    const cat=scene.getObjectByName('CompanionCat');
    if(scenery.castleIsland)cat.scale.setScalar(1.3);
    const keys=new Set();
    const movementKeys=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'];
    const flightKeys=new Set([...movementKeys,'Space','ShiftLeft','ShiftRight']);
    const flightVelocity=new T.Vector3(),flightTarget=new T.Vector3();
    const joystick=new T.Vector2();
    const velocity=new T.Vector2();
    const desired=new T.Vector2();
    const cameraGoal=new T.Vector3();
    const aim=new T.Vector3();
    const aimGoal=new T.Vector3();
    const projected=new T.Vector3();
    const red=new T.Color('#ff5459').multiplyScalar(2.1);
    const action=$('action');
    let width, height, lensOffset=0;
    let phase='explore', selected=-1, near=-1, flightTime=0, flag=0;
    let castTime=0, celebrated=false, photoYawOffset=0;
    let flightMode='ground', takeoffTime=0, emote='', emoteTime=0, wardrobeYaw=0;
    let capeFlying=false;
    const cast=()=>{castTime=1.45;};
    function castStarLight(){
      cast();emote='cast';emoteTime=castTime;
      traveler.restartMotion('cast');starLight.cast();
    }
    let yaw=level===9?0:.12, elevation=.43, vy=0, land=0, inAir=false, queuedJump=false, touchJump=false;
    let drag=null, stickPointer=null, pulse=0, trailTime=0;
    const departure=new T.Vector3();
    const droppedWing=mesh(scene,new T.OctahedronGeometry(.13),glow('#fff0bc',3.8));
    droppedWing.visible=false;
    const guide=$('guide');
    const result=$('result');
    mountMusic(scope);
    const skills=makeSkills(scene,hero,forest?[]:scenery.altarGroups,sparks,(text,ms)=>oracle?.caption(text,ms),
      ()=>!freeFlight&&(!woodland||woodland.canMove)&&phase==='explore'&&!trial?.busy&&!story?.engaged&&!rescue?.busy&&!discovery?.busy&&!inventory.open&&!puzzle?.dragging&&!puzzle?.busy&&!result.open&&!scroll?.dialog.open&&!photo.open&&!wardrobe.open,progressStore,scope,cast,level);
    const canFly=()=>canUseFlight(level,skills.wing);
    const discovery=twins?wingDiscovery(scene,traveler,cat,sparks,oracle,inventory,()=>!inAir&&canAct(),scope):null;
    const story=puzzle?makeRubyStory(scene,traveler,scenery,inventory,sparks,guide,camera,twins,twins?skills.acknowledge:null,routes,scope):null;
    const rescue=twins?makeIceRescue(scene,traveler,inventory,sparks,oracle,guide,()=>{
      document.body.classList.remove('frozen-opening');oracle.showPath(true);puzzle.show(true);puzzle.ignite();
    },scope):null;
    if(rescue){document.body.classList.add('frozen-opening');oracle.showPath(false);}
    let resumeFlight=0;


    const scroll=forest?null:createScroll(reset,chapter?chapter.art:vault?maskArtwork:twins?twinArtwork:bridge?.artwork,level,previewNode,progress.complete,scope);
    function stopCastleMotion(){
      keys.clear();velocity.set(0,0);joystick.set(0,0);queuedJump=touchJump=false;
      vy=0;inAir=false;flightMode='ground';takeoffTime=0;castTime=0;emote='';
    }
    const trial=scenery.castleIsland?mountCastleQuest({island:scenery.castleIsland,garden:scenery.castleGarden,hero,scope,progress,store:progressStore,guide,stopMotion:stopCastleMotion,
      returnToStart(){reset();yaw=0;elevation=.43;updateCamera(10);}}):null;
    const photo=mountPhotoMode(canvas,()=>!freeFlight&&(!woodland||woodland.canMove)&&phase==='explore'&&!wardrobe.open&&!inAir
      &&!skills.open&&!inventory.open&&!rescue?.busy&&!rescue?.locked&&!discovery?.busy&&!story?.engaged
      &&!puzzle?.busy&&!puzzle?.dragging&&!result.open&&!scroll?.dialog.open&&!trial?.busy,()=>{
      keys.clear();joystick.set(0,0);velocity.set(0,0);
      queuedJump=touchJump=false;
      photoYawOffset=yaw-hero.rotation.y;
    },scope);
    let mirrorAtlas, mirrorIntro=0;
    const atlasBusy=()=>mirrorAtlas?.open||mirrorIntro>0;
    const canAct=(duringForestScene=false)=>(duringForestScene||!woodland||woodland.canMove)&&!atlasBusy()&&!freeFlight&&phase==='explore'&&!photo.open&&!wardrobe.open
      &&!skills.open&&!inventory.open&&!story?.engaged&&!discovery?.busy&&!rescue?.busy&&!rescue?.locked
      &&!trial?.busy&&!puzzle?.busy&&!puzzle?.dragging&&!result.open&&!scroll?.dialog.open;
    const wardrobe=mountWardrobe(traveler,()=>canOpenWardrobe(),()=>{
      keys.clear();joystick.set(0,0);velocity.set(0,0);
      queuedJump=touchJump=false;emote='';castTime=0;wardrobeYaw=hero.rotation.y;
    },scope);
    function canOpenWardrobe(){
      return !inAir&&(wardrobe?.open||canAct());
    }
    const {draw:drawHeroActions,setCastPrompt,element:heroActions}=mountHeroActions(quickAction,scope);
    mountTouchTools([heroActions,wardrobe.element,photo.element],scope);
    const holdingGlide=()=>canFly()&&inAir&&vy<1&&(keys.has('Space')||touchJump);
    function quickAction(id){
      if(id==='cast'&&woodland?.awaitingSpell){woodland.collect();return;}
      if(!canAct())return;
      if(id==='flight'){
        if(!canFly())return;
        if(flightMode==='glide'||flightMode==='dive'||flightMode==='ground'&&holdingGlide()){flightMode='landing';return;}
        if(flightMode==='landing')return;
        flightMode='glide';emote='';
        if(!inAir){takeoffTime=.22;vy=5.1;inAir=true;land=0;sound('jump');sparks.burst(hero.position,14);}
        return;
      }
      if(id==='dive'){
        if(!canFly())return;
        if(flightMode==='glide'||flightMode==='dive'||flightMode==='ground'&&holdingGlide()){
          const alreadyDiving=flightMode==='dive'||flightMode==='ground'&&(down('ShiftLeft','ShiftRight')||joystick.lengthSq()>.72);
          flightMode=alreadyDiving?'glide':'dive';
        }
        return;
      }
      if(inAir)return;
      if(id==='jump'){queuedJump=true;emote='';return;}
      if(id==='cast'){castStarLight();return;}
      const duration=traveler.duration(id);
      if(!duration)return;
      castTime=0;emote=id;emoteTime=duration;
      traveler.restartMotion(id);
    }
    function resize(){
      width=canvas.clientWidth;
      height=canvas.clientHeight;
      camera.aspect=width/height;
      camera.fov=(camera.aspect<.85?66:57)+lensOffset;
      camera.updateProjectionMatrix();
      renderer.setSize(width,height,false);
      composer.setSize(width,height);
      art?.setSize(width,height);
    }
    function reset(){
      castTime=0;celebrated=false;flightMode='ground';takeoffTime=0;emote='';capeFlying=false;
      phase='explore';
      selected=-1;
      near=-1;
      hero.position.copy(start);
      hero.rotation.y=0;
      velocity.set(0,0);
      vy=0;
      land=0;
      pulse=0;
      droppedWing.visible=false;
      inAir=false;
      queuedJump=false;
      keys.clear();
      if(result.open)result.close();
      puzzle?.show(!rescue?.locked);
    }
    function canExperiment(){
      return !freeFlight && !wardrobe.open && !photo.open && !discovery?.calling && !discovery?.busy && phase==='explore' && puzzle?.solved && !puzzle.busy && story.shown && !story.engaged && !inventory.open;
    }
    function experiment(i){
      if(i<1 || !scenery.altarGroups[i]?.visible || !canExperiment())return;
      cast();phase='experiment';keys.clear();action.hidden=true;near=-1;
      queuedJump=touchJump=false;joystick.set(0,0);drag=null;
      puzzle.show(false);story.experiment.start(i);
      guide.textContent=routes[i].interval+' · 影分身试飞';
      $('game').inert=true;
    }
    if(puzzle){
      const ray=new T.Raycaster(),pointer=new T.Vector2();
      let press;
      scope.listen(canvas,'pointerdown',e=>{press=[e.clientX,e.clientY];});
      scope.listen(canvas,'pointerup',e=>{
        if(!press||!canExperiment()||e.button!==0||Math.hypot(e.clientX-press[0],e.clientY-press[1])>5)return;
        const rect=canvas.getBoundingClientRect();
        pointer.set(2*(e.clientX-rect.left)/rect.width-1,1-2*(e.clientY-rect.top)/rect.height);
        ray.setFromCamera(pointer,camera);
        const hit=ray.intersectObjects(scenery.altarGroups.filter(g=>g.visible),true)[0];
        if(hit){
          let object=hit.object;
          while(object&&!scenery.altarGroups.includes(object))object=object.parent;
          experiment(scenery.altarGroups.indexOf(object));
        }
      });
      markers.filter(m=>m.kind==='altar').forEach(({el},i)=>{
        if(i>0)scope.listen(el,'click',()=>experiment(i));
      });
    }
    function begin(){
      if(freeFlight||atlasBusy())return;
      if(woodland){woodland.select(near);return;}
      if(trial){if(canAct())trial.act();return;}
      if(discovery?.interact())return;
      if(rescue?.locked||discovery?.calling||discovery?.busy)return;
      if(twins&&near===0&&puzzle.solved&&!skills.wing){oracle.caption(()=>line('needWing'),4000);return;}
      if(phase!=='explore'||near<0||puzzle?.busy||puzzle?.dragging)return;
      if(near>0&&canExperiment()){experiment(near);return;}
      if(puzzle){
        puzzle.show(false);
        if(twins && !puzzle.solved){
          showResult(false,'先解开双生航线',()=>line('unsolved'));return;
        }
        if(!twins && (near===3||near===0&&!puzzle.solved)){
          action.hidden=true;
          const reversed=near===3;
          sound(reversed?'warning':'heart');
          showResult(false,reversed?'飞行方向反了':'方向猜对了',reversed?'2 − x ≥ 0 得到 2 ≥ x，安全范围向左延伸。超过 2，根号里就变成负数了。':'你猜对了方向！但只有亲自解开空中星光算式，才能给斗篷翅膀充能 +1 格哦！');
          return;
        }
        if(near===0&&!story.shown){puzzle.show(true);return;}
      }
      cast();
      selected=near;
      if(selected===0)gateUnlocked=true;
      departure.copy(hero.position);
      near=-1;
      action.hidden=true;
      phase=!puzzle && selected===0 && !altarReveal.revealed?'altarReveal':'flight';
      if(phase==='altarReveal'){altarReveal.start();oracle.praise();}
      flightTime=0;
      flag=0;
      guide.textContent=level===0||level===1?routes[selected].interval:routes[selected].interval+' · 点亮心火';
      sound('heart');
      sparks.burst(hero.position.clone().add(new T.Vector3(0,1,0)),60);
    }
    let resultMessage;
    function drawResultMessage(){
      $('result-text').textContent=typeof resultMessage==='function'?resultMessage():resultMessage;
    }
    if(twins)scope.listen(window,dialogueChanged,()=>{if(result.open)drawResultMessage();});
    function showResult(won,title,message){
      phase='result';
      celebrated=won;
      guide.textContent=won?'航线已点亮':'回到神坛，试试另一条航线';
      $('result-title').textContent=title;
      resultMessage=message;drawResultMessage();
      result.showModal();
    }
    scope.listen(window,'resize',resize);
    function toggleFreeFlight(){
      keys.clear();
      joystick.set(0,0);
      if(drag&&canvas.hasPointerCapture(drag.id))canvas.releasePointerCapture(drag.id);
      drag=null;touchJump=false;queuedJump=false;
      if(freeFlight){
        const saved=freeFlight;
        freeFlight=null;
        hero.position.copy(saved.position);
        hero.rotation.y=saved.heading;
        velocity.set(0,0);
        yaw=saved.yaw;elevation=saved.elevation;
        puzzle?.show(saved.puzzleVisible);
        document.body.classList.remove('free-flight');
      }else{
        freeFlight={position:hero.position.clone(),heading:hero.rotation.y,yaw,elevation,puzzleVisible:puzzle?.visible};
        flightVelocity.set(0,0,0);
        hero.position.y+=1.5;
        puzzle?.show(false);
        document.body.classList.add('free-flight');
      }
      scenery.axis?.showSymbols(!freeFlight);
      updateCamera(10);
    }
    scope.add(()=>document.body.classList.remove('free-flight'));
    scope.listen(window,'keydown',e=>{
      if(dialogueEditor?.open||atlasBusy())return;
      if(e.ctrlKey||e.altKey||e.metaKey)return;
      const idleExplore=phase==='explore'&&!photo.open&&!wardrobe.open
        &&!skills.open&&!inventory.open&&!story?.engaged&&!discovery?.busy&&!rescue?.busy
        &&!trial?.busy&&!puzzle?.busy&&!puzzle?.dragging&&!result.open&&!scroll?.dialog.open&&!oracle?.awaitingConfirmation;
      if(e.code==='Tab'&&!e.shiftKey&&!e.target.closest?.('.touch-tools')&&(freeFlight||canFly()&&idleExplore)){
        e.preventDefault();e.stopImmediatePropagation();
        if(!e.repeat)toggleFreeFlight();
      }else if(freeFlight){
        e.stopImmediatePropagation();
        if(flightKeys.has(e.code)){e.preventDefault();keys.add(e.code);}
      }
    },true);
    scope.listen(window,'keydown',e=>{
      if(atlasBusy())return;
      if(rescue?.locked && e.code==='KeyT' && !e.repeat && !inventory.open && phase==='explore'){rescue.talk();return;}
      if(wardrobe.open||photo.open||skills.open||discovery?.busy||rescue?.busy||phase==='pierRise'||inventory.open||story?.engaged||trial?.busy||result.open||scroll?.dialog.open)return;
      if(e.target instanceof HTMLElement&&e.target.matches('input,select,textarea,[contenteditable]'))return;
      if(e.code==='Space'&&e.target instanceof HTMLButtonElement&&e.target.closest('.hero-actions,.wardrobe-entry,.touch-tools'))return;
      if(!e.altKey&&!e.ctrlKey&&!e.metaKey&&actionKeys[e.code]){
        e.preventDefault();if(!e.repeat)quickAction(actionKeys[e.code]);return;
      }
      if(puzzle&&e.code==='Space'&&e.target.closest?.('.runes'))e.target.blur();
      if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();
      keys.add(e.code);
      if(!e.repeat&&e.code==='Space'){
        if(flightMode==='glide'||flightMode==='dive')quickAction('flight');
        else quickAction('jump');
      }
      if(!e.repeat&&e.code==='KeyE')begin();
    });
    scope.listen(window,'keyup',e=>keys.delete(e.code));
    scope.listen(window,'blur',()=>{
      keys.clear(); joystick.set(0,0); $('stick').firstElementChild.style.transform=''; stickPointer=null; touchJump=false; drag=null;
    });
    scope.listen(canvas,'pointerdown',e=>{
      if(atlasBusy()||phase==='pierRise'||trial?.busy||drag||story?.engaged||puzzle?.dragging)return;
      drag={id:e.pointerId,x:e.clientX,y:e.clientY};
      canvas.setPointerCapture(e.pointerId);
    });
    scope.listen(canvas,'pointermove',e=>{
      if(puzzle?.dragging||drag?.id!==e.pointerId)return;
      if(wardrobe.open){wardrobeYaw-=(e.clientX-drag.x)*.009;drag.x=e.clientX;return;}
      yaw=puzzle?yaw-(e.clientX-drag.x)*.006:clamp(yaw-(e.clientX-drag.x)*.005,-1.35,1.35);
      elevation=clamp(elevation+(e.clientY-drag.y)*.004,-.19,.57);
      drag.x=e.clientX;drag.y=e.clientY;
    });
    scope.listen(canvas,'lostpointercapture',()=>{drag=null;});
    const pad=$('stick');
    function movePad(e){
      if(e.pointerId!==stickPointer)return;
      const rect=pad.getBoundingClientRect();
      joystick.set((e.clientX-rect.left-rect.width*.5)/26,(e.clientY-rect.top-rect.height*.5)/26).clampLength(0,1);
      pad.firstElementChild.style.transform='translate('+joystick.x*23+'px,'+joystick.y*23+'px)';
    }
    scope.listen(pad,'pointerdown',e=>{if(stickPointer!==null)return; stickPointer=e.pointerId;pad.setPointerCapture(e.pointerId);movePad(e);});
    scope.listen(pad,'pointermove',movePad);
    scope.listen(pad,'lostpointercapture',()=>{
      stickPointer=null;joystick.set(0,0);pad.firstElementChild.style.transform='';
    });
    const jump=$('jump');
    const glideHint=document.querySelector('[data-glide-hint]');
    let displayedFlight;
    function drawFlightAccess(allowed){
      if(allowed===displayedFlight)return;
      displayedFlight=allowed;
      glideHint.hidden=!allowed;
      jump.setAttribute('aria-label',allowed?'跳跃，长按滑翔':'跳跃');
    }
    drawFlightAccess(canFly());
    scope.listen(jump,'pointerdown',e=>{jump.setPointerCapture(e.pointerId);touchJump=true;quickAction('jump');});
    scope.listen(jump,'lostpointercapture',()=>{touchJump=false;});
    scope.listen($('sound'),'click',toggleAudio);
    scope.listen(action,'click',begin);
    scope.listen($('retry'),'click',reset);
    scope.listen(result,'cancel',e=>{e.preventDefault();reset();});

    const down=(a,b)=>keys.has(a)||keys.has(b);
    function lookToward(angle,dt){
      const diff=angle-hero.rotation.y;
      hero.rotation.y+=Math.atan2(Math.sin(diff),Math.cos(diff))*(1-Math.exp(-13*dt));
    }
    function floorAt(x,z){
      const island=(x/8.05)**2+((z-4)/9.05)**2<=1;
      return island||scenery.axis?.supports(x,z)||scenery.castleIsland?.supports(x,z)||oracle?.supports(x,z)||scenery.bridge?.supports(x,z);
    }
    const previousGroundPosition=new T.Vector3();
    function explore(dt,pose) {
      const x=Number(down('KeyD','ArrowRight'))-Number(down('KeyA','ArrowLeft'))+joystick.x;
      const z=Number(down('KeyS','ArrowDown'))-Number(down('KeyW','ArrowUp'))+joystick.y;
      if(freeFlight){
        const rise=Number(keys.has('Space'))-Number(down('ShiftLeft','ShiftRight'));
        flightTarget.set(x,0,z).clampLength(0,1).applyAxisAngle(T.Object3D.DEFAULT_UP,-yaw).multiplyScalar(8);
        flightTarget.y=rise*4;
        flightVelocity.lerp(flightTarget,1-Math.exp(-7*dt));
        previousGroundPosition.copy(hero.position);
        hero.position.addScaledVector(flightVelocity,dt);
        hero.position.y=Math.max(hero.position.y,.65);
        const court=scenery.castleIsland;
        if(court){
          court.constrain(hero.position);
          court.solid.slide(hero.position,previousGroundPosition,0);
          hero.position.y=Math.max(hero.position.y,court.solid.height(hero.position.x,hero.position.z));
        }
        if(Math.hypot(flightVelocity.x,flightVelocity.z)>.28)lookToward(Math.atan2(-flightVelocity.x,-flightVelocity.z),dt);
        pose.glide=1;
        pose.lean=-.25;
        return;
      }
      const cruising=flightMode==='glide'||flightMode==='dive';
      const gliding=cruising||flightMode==='ground'&&holdingGlide();
      const sprint=down('ShiftLeft','ShiftRight')||joystick.lengthSq()>.72;
      const diving=flightMode==='dive'||!cruising&&gliding&&sprint;
      const moveSpeed=diving?9:gliding?6.5:sprint?5.05:inAir?3.4:1.7;
      const movementYaw=woodland?.rescued?yaw-.12:yaw;
      desired.set(x,z).clampLength(0,1).rotateAround(origin,-movementYaw).multiplyScalar(moveSpeed);
      if(diving&&desired.lengthSq()<.01)desired.set(-Math.sin(hero.rotation.y),-Math.cos(hero.rotation.y)).multiplyScalar(8);
      if(Math.hypot(x,z)>.10)emote='';
      const stopping=!inAir&&desired.lengthSq()===0;
      velocity.lerp(desired,1-Math.exp(-(inAir?5:stopping?24:13)*dt));
      if(stopping&&velocity.lengthSq()<.01)velocity.set(0,0);
      const pos=hero.position;
      previousGroundPosition.copy(pos);
      pos.x+=velocity.x*dt;
      pos.z+=velocity.y*dt;
      if(velocity.lengthSq()>.08)lookToward(Math.atan2(-velocity.x,-velocity.y),dt);
      if(queuedJump&&!inAir){
        vy=5.4;inAir=true;land=0;sound('jump');sparks.burst(pos,14);
      }
      queuedJump=false;
      const court=scenery.castleIsland;
      if(court){
        court.constrain(pos);
        court.solid.slide(pos,previousGroundPosition,inAir?0:.49);
      }
      const ground=floorAt(pos.x,pos.z);
      const floor=court?Math.max(court.floorY(pos.x,pos.z),court.solid.height(pos.x,pos.z)):0;
      if(court&&ground&&!inAir){
        if(pos.y>floor+.52)inAir=true;
        else pos.y=floor;
      }
      if(!ground||inAir){
        inAir=true;
        if(cruising){
          const altitude=pos.y;
          const rise=!diving&&altitude<8.4?Math.max(0,-z)*2.65:0;
          const fall=diving?-4.9:Math.min(0,-z)*1.9;
          vy=T.MathUtils.damp(vy,altitude>8.4?Math.min(fall,-.4):rise+fall,3.6,dt);
        }else if(flightMode==='landing'){
          const remaining=Math.max(0,pos.y);
          vy=T.MathUtils.damp(vy,-T.MathUtils.clamp(remaining*1.25,.42,3.4),6,dt);
        }else{
          vy-=dt*(diving?7.4:gliding?3.1:13.4);
          if(gliding)vy=Math.max(diving?-3.8:-1.16,vy);
        }
        const previousY=pos.y;
        pos.y+=vy*dt;
        if(ground&&pos.y<=floor&&previousY>=floor-(court ? .50 : 0)&&vy<0){
          vy=0;pos.y=floor;inAir=false;flightMode='ground';land=1;sparks.burst(pos,10);
        }
      }
      if(woodland?.enterPortal(previousGroundPosition,pos)){
        near=-1;action.hidden=true;return;
      }
      if(!forest && !rescue?.locked && !gateUnlocked && oracle?.touches(pos)){
        phase='oracle';flightTime=0;near=-1;action.hidden=true;keys.clear();
        departure.copy(pos);velocity.set(0,0);queuedJump=false;vy=0;
        puzzle?.show(false);oracle.reveal();
        return;
      }
      if(!twins&&scenery.rock?.visible&&Math.hypot(pos.x,(pos.z-tickZ(-1))*1.35)<.84&&pos.y<1.35&&pos.y>-.8){
        departure.copy(pos);
        collide();
        return;
      }
      if(pos.y<-7){
        reset();
        pulse=.6;
        return;
      }
      near=routes.findIndex((r,i)=>scenery.altarGroups[i]?.visible&&Math.hypot(pos.x-r.x,pos.z-r.z)<1.78&&pos.y<1.25);
      action.hidden=near<0 || !!rescue?.locked;
      const text=near<0?(puzzle?'':'走近一座先祖石碑，点亮心火'):(altarReveal.revealed?routes[near].name:routes[near].interval)+' · 点亮心火';
      if(woodland){
        action.hidden=near<0||!woodland.interactive();
        if(!action.hidden)action.textContent=woodland.hint(near)+' · E';
      }else if(!trial&&guide.textContent!==text)guide.textContent=text;
      pose.glide=gliding&&inAir?1:inAir?.26:0;
      pose.lean=gliding&&inAir?-(diving?.62:.28):0;
      pose.diving=diving&&inAir;
      // 降落姿态：主动降落时身体逐渐立起；滑翔贴近地面下降时也提前收翼
      const altitude=pos.y;
      pose.flare=!ground||!inAir?0:flightMode==='landing'?1-.6*T.MathUtils.smoothstep(altitude,.9,3.2):gliding&&vy<0?1-T.MathUtils.smoothstep(altitude,.5,1.6):0;
      pose.groundSpeed=inAir?0:Math.hypot(pos.x-previousGroundPosition.x,pos.z-previousGroundPosition.z)/Math.max(dt,1e-4);
      pose.stride=Math.min(1,pose.groundSpeed/5);
      pose.sprinting=sprint;
    }
    function collide(){
      puzzle?.show(false);
      phase='crash';
      near=-1;
      action.hidden=true;
      flightTime=0;
      departure.copy(hero.position);
      pulse=1;
      droppedWing.visible=true;
      guide.textContent='红石震荡 · 光翼坠落';
      sound('warning');
      sparks.burst(hero.position.clone().add(new T.Vector3(0,.85,0)),68,red,5,-2);
      sparks.burst(hero.position.clone().add(new T.Vector3(0,1.05,0)),12,undefined,2,-5);
    }
    function cinematic(dt,pose) {
      flightTime+=dt;
      const t=flightTime;
      const pos=hero.position;
      if(phase==='pierRise'){
        scenery.piers.tick(dt);
        const elapsed=scenery.piers.elapsed;
        puzzle.projectFactors(scenery.piers.settled?null:elapsed<rightRiseStart?0:elapsed<towersReady?1:2);
        if(scenery.piers.settled){phase='explore';puzzle.show(true);}
        return;
      }
      if(phase==='altarReveal'){
        if(t>=1.85){phase='flight';flightTime=0;}
        return;
      }
      if(phase==='oracle'){
        oracle.update(t);
        const retreat=smooth(0,.65,t),back=smooth(.53,3.15,t);
        pos.lerpVectors(departure,start,back);
        pos.z+=1.7*retreat*(1-back);
        pos.y+=.55*Math.sin(retreat*Math.PI)+2.4*Math.sin(back*Math.PI);
        pose.glide=.75*(1-back);
        if(t>=3.15&&!oracle.awaitingConfirmation)reset();
        return;
      }
      if(twins&&phase==='victory'){
        pos.y=mix(4.35,4.17,smooth(0,.65,t));
        if(t>=1.2){phase='result';scroll.open();}
        return;
      }
      if(chapter||vault||mirror||twins){
        pose.glide=1;
        const arrived=scenery.fly(t,selected,departure,hero,sparks);
        if(twins&&selected===0&&t>=3.9&&!inventory.has('prism')){
          resumeFlight=t;phase='hover';story.startHover();return;
        }
        if(!arrived)return;
        if(twins)puzzle.charge();
        if(selected===0){
          celebrated=true;
          phase=twins?'victory':'result';
          pulse=.55;
          sound('heart');
          sparks.burst(pos,130,undefined,6,-3);
          if(twins){flightTime=0;pose.glide=0;guide.textContent='';}
          else scroll.open();
        }else{
          sound('warning');
          hero.position.copy(start);
          if(chapter)showResult(false,"再看一眼机关",chapter.errors[selected-1]);
          else if(vault)showResult(false,...errors[selected]);
          else if(mirror)showResult(false,...feedback[selected]);
          else if(selected===1)showResult(false,'双塔之间',()=>line('outsideResult'));
          else showResult(false,'找准双生零点',()=>line('reversedResult'));
        }
        return;
      }
      if(phase==='crash'){
        pos.copy(departure);
        pos.z+=.75*smooth(0,.6,t);
        pos.y-=1.5*smooth(.34,1.62,t);
        pose.tumble=-1.85*smooth(0,1.45,t);
        pose.glide=.35;
        droppedWing.position.set(departure.x+1.5*t,departure.y+1.15+1.9*t-2.3*t*t,departure.z+.45+t*.4);
        droppedWing.rotation.set(t*5,t*7,t*3);
        droppedWing.scale.set(.68,1.45,.68).multiplyScalar(1-.57*smooth(.5,1.7,t));
        if(t>1.7){
          droppedWing.visible=false;
          hero.position.copy(start);
          showResult(false,'红石禁区','哎呀，−1 处有红石陷阱（分母不能为 0），得选带 ∪ 跳跃符号的航线绕开它！');
        }
        return;
      }
      if(phase==='victory'){
        pos.z=tickZ(2)-smooth(0,.84,t)*.33;
        pos.y=.48*(1-smooth(0,.84,t));
        if(t<1.62&&trailTime>.04){
          sparks.burst(new T.Vector3((Math.random()-.5)*8,4+Math.random()*3,tickZ(2)+(Math.random()-.5)*7),9,undefined,2.1,-5);
          trailTime=0;
        }
        if(t>1.95){phase='result';scroll.open();}
        return;
      }
      if(phase==='rebound'){
        const k=Math.min(1,t/1.18);
        pos.set(0,.38+1.45*Math.sin(k*Math.PI),tickZ(2)+.55+4.2*(1-(1-k)**3));
        pose.tumble=-1.1*Math.sin(k*Math.PI);
        if(k===1){
          hero.position.copy(start);
          showResult(false,'2 能取到，要用 ]','差点就满分啦！因为根号里面 2 − x ≥ 0 带有等号 =，说明 x = 2 是可以稳稳踩上去的实心落脚石（包含 2），必须用中括号 ] 把它收进安全范围，不能用不包含边界的小括号 ) 哦！');
        }
        return;
      }
      const entry=tickZ(-3);
      const launchTime=1.35;
      if(t<launchTime){
        const k=smooth(0,launchTime,t);
        pos.set(mix(departure.x,0,k),mix(departure.y,.38,k)+Math.sin(k*Math.PI)*1.31,mix(departure.z,entry,k));
      } else {
        const stop=selected===1?tickZ(-1)+.07:tickZ(2)+(selected===2 ? .55 : 0);
        const progress=clamp((t-launchTime)/(selected===1?1.65:4.25),0,1);
        const z=mix(entry,stop,progress);
        const crossing=1-smooth(tickZ(-1)-3.7,tickZ(-1)+3.6,z);
        if(selected===0&&z<=tickZ(-1)&&!inventory.has('ruby')){
          resumeFlight=launchTime+4.25*(tickZ(-1)-entry)/(stop-entry);
          phase='hover';
          story.startHover();
          return;
        }
        const flipProgress=selected===0?smooth(tickZ(-1)-z,0,4.6):selected!==1?smooth(0,1,crossing):0;
        const hop=selected!==1?Math.sin(crossing*Math.PI)**2*2.57:0;
        pose.flip=flipProgress>0&&flipProgress<1?flipProgress*Math.PI*2:0;
        pos.set(0,.38+hop,z);
        if(hop>2.08&&!flag){
          flag=1;sound('wing');sparks.burst(pos.clone().add(new T.Vector3(0,1,0)),55,undefined,4);
        }
        if(progress===1){
          if(selected===1){collide();return;}
          if(selected===2){
            phase='rebound';
            flightTime=0;
            pulse=.75;
            sound('warning');
            guide.textContent='小括号 ) 把 2 变成了空气墙边界，漏掉了落脚石';
            sparks.burst(pos.clone().add(new T.Vector3(0,1,0)),90,undefined,5);
            return;
          }
          celebrated=true;phase='victory';flightTime=0;pulse=.62;puzzle.charge();story.enterGate();guide.textContent='光域已开启';
          sparks.burst(pos.clone().add(new T.Vector3(0,2,0)),155,undefined,7,-3);
          return;
        }
      }
      lookToward(0,dt);
      pose.glide=1;
    }
    function updateCamera(dt){
      if(morningFrame){
        morningFrame({dt,hero,cat,yaw,elevation,phase,flightTime,selected,rescue,discovery,story,puzzle,freeFlight,
          wardrobe,photo,wardrobeYaw,photoYawOffset,gate:oracle.threshold});
        return;
      }
      const pos=hero.position;
      const portrait=camera.aspect<1;
      if(freeFlight){
        cameraGoal.set(0,2.1+elevation*3,portrait?7.4:6.2).applyAxisAngle(T.Object3D.DEFAULT_UP,-yaw).add(pos);
        aimGoal.set(0,.85,-1.35).applyAxisAngle(T.Object3D.DEFAULT_UP,-yaw).add(pos);
        applyCamera(dt,5);
        return;
      }
      const flying=phase==='rebound'||phase==='flight'||phase==='crash'||phase==='victory';
      if(LEVEL_ART[level]?.landmark && selected===0 && (flying || scroll?.dialog.open)){
        const halfWidth=mirror?5.7:vault?7.2:8;
        const distance=Math.max(11,halfWidth/(Math.tan(T.MathUtils.degToRad(camera.fov*.5))*camera.aspect));
        const approach=smooth(0,2.4,flightTime);
        aimGoal.set(pos.x*.32,mix(pos.y+1.1,mirror?4.8:3.2,approach),mix(pos.z-3,-16,approach));
        cameraGoal.set(aimGoal.x+.65,aimGoal.y+distance*.28,aimGoal.z+distance*1.12);
      }else if(chapter && selected===0 && (flying || scroll?.dialog.open)){
        cameraGoal.set(pos.x*.5,5.4,pos.z+9);
        aimGoal.set(0,3.6,-15);
      }else if(flying){
        const side=phase==='flight'&&selected===0?2.25:.95;
        cameraGoal.set(pos.x+side,pos.y+2.25,pos.z+5.85);
        aimGoal.set(pos.x*.4,pos.y+1.03,pos.z-3.35);
      } else if(!trial){
        const distance=puzzle?(portrait?16:11):portrait?12.8:10.0;
        const angle=puzzle||LEVEL_ART[level]?.landmark?yaw-.12:yaw+.36;
        cameraGoal.set(pos.x+Math.sin(angle)*distance,pos.y+2.65+elevation*distance,pos.z+Math.cos(angle)*distance);
        aimGoal.set(pos.x-Math.sin(yaw)*4.3,pos.y+1.48+elevation*2.1,pos.z-Math.cos(yaw)*5.7);
      }
      if(trial){
        const towardDoor=smooth(0,14,-pos.z);
        const celebrating=trial.stage==='opening'||trial.stage==='ready'&&!towardDoor;
        const orbit=(portrait?14.8:10.6)-towardDoor*(portrait?2.5:2.0);
        const angle=yaw;
        cameraGoal.set(pos.x+Math.sin(angle)*orbit+.65*towardDoor,3.65+elevation*4+pos.y*.75,pos.z+Math.cos(angle)*orbit);
        aimGoal.set(pos.x-Math.sin(angle)*5,3.65+pos.y*.62+(elevation-.43)*6+(celebrating?1.0:0),pos.z-8);
        if(trial.stage==='opening'){
          const view=portrait?23:15;
          cameraGoal.set(1.1,6.2,view);aimGoal.set(0,5.4,-19);
        }
        if(trial.viewingGarden){
          const distance=portrait?25:19.5;
          cameraGoal.set(pos.x+Math.sin(angle)*distance,9.1+pos.y,pos.z+Math.cos(angle)*distance);
          aimGoal.set(pos.x*.55,4.65,-20);
        }
        if(trial.stage==='arrival'||trial.stage==='ending'){
          cameraGoal.set(pos.x+2.65,3.05,pos.z+(portrait?7.1:6.0));
          aimGoal.set(pos.x,2.65,pos.z-.8);
        }
      }
      if(puzzle&&!flying&&(phase==='explore'||phase==='pierRise')){
        const angle=yaw-.12;
        const distance=(portrait?Math.max(17,7/camera.aspect):11);
        const orbit=distance+Math.max(0,pos.z+2);
        const focusZ=Math.min(-2,pos.z);
        cameraGoal.set(pos.x+Math.sin(angle)*orbit,pos.y+2.65+elevation*11,focusZ+Math.cos(angle)*orbit);
        const puzzleHeight=3.9;
        aimGoal.set(pos.x,puzzleHeight+(elevation-.43)*9+pos.y,focusZ);
        if(puzzle.dragging)return;
      }
      if(phase==='altarReveal'){
        cameraGoal.set(0,5.4,portrait?17:12);aimGoal.set(0,1.3,0);
      }
      woodland?.cameraGoals(cameraGoal,aimGoal,camera,yaw-.12,elevation-.43);
      if(wardrobe.open){
        aimGoal.copy(pos);aimGoal.y+=.91;
        cameraGoal.set(0,1.13,portrait?-2.8:-2.35).applyAxisAngle(T.Object3D.DEFAULT_UP,wardrobeYaw).add(pos);
      }else if(photo.open){
        const distance=portrait?4.4:3.6;
        aimGoal.copy(pos);aimGoal.y+=.88;
        cameraGoal.set(0,1.23,-distance).applyAxisAngle(T.Object3D.DEFAULT_UP,yaw-photoYawOffset).add(pos);
      }
      story?.cameraGoals(cameraGoal,aimGoal);
      if(mirrorIntro>0){
        const push=smooth(0,.95,mirrorIntro)*(1-smooth(2.2,3.55,mirrorIntro));
        const distance=portrait?21:15;
        cameraGoal.lerp(mirrorRevealEye.set(.1,5.9,-7+distance),push);
        aimGoal.lerp(mirrorRevealAim.set(0,3.65,-10.5),push);
      }
      if(story?.reactionCut){camera.position.copy(cameraGoal);aim.copy(aimGoal);}
      applyCamera(dt,flying?3.7:4.5);
    }
    function applyCamera(dt,rate){
      camera.position.lerp(cameraGoal,1-Math.exp(-rate*dt));
      aim.lerp(aimGoal,1-Math.exp(-5.4*dt));
      camera.lookAt(aim);
      camera.updateMatrixWorld();
    }
    function updateMarkers(){
      for(const {el,point,kind,altarIndex,wrongAltar} of markers){
        projected.copy(point).project(camera);
        const visible=projected.z>0&&projected.z<1&&Math.abs(projected.x)<1.065&&Math.abs(projected.y)<1.065&&(kind!=='altar'||phase==='explore'||phase==='altarReveal');
        el.hidden=(woodland&&(kind==='tick'&&!woodland.ticks||kind==='altar'&&!woodland.labels))||(twins&&(rescue.busy||discovery.busy||phase==='pierRise'&&kind==='tick'))||(altarIndex>=0&&!scenery.altarGroups[altarIndex].visible)||story?.engaged||!visible||(puzzle&&phase==='explore'&&kind!=='altar');
        if(woodland&&kind==='altar')el.disabled=!woodland.interactive();
        if(puzzle && wrongAltar){
          const clickable=visible&&canExperiment();
          el.style.pointerEvents=clickable?'auto':'none';el.style.cursor=clickable?'pointer':'';
        }
        if(visible){
          el.style.left=((projected.x+1)*width*.5)+'px';
          el.style.top=((1-projected.y)*height*.5)+'px';
        }
      }
    }
    const origin=new T.Vector2();
    reset();
    if(forest)woodland=mountForestRescue({axis:scenery.axis,portal:scenery.forestPortal,scene,hero,cat,camera,altars:scenery.altarGroups,markers,inventory,store:progressStore,progress,sparks,scope,cast:castStarLight,setCastPrompt,canChoose:()=>canAct(true),inPreview:!!previewNode});
    resize();
    updateCamera(10);
    let last=performance.now();
    let time=0;
    const firstNodes=[
      ...(twins?[['ice','❄️ 0. 开场剧情 · 买火把一分为二救猫'],['piers','🏛 桥墩轮流升起特写']]:[]),
      ['storm','⚡ 1. 算式完成 · 天雷与圣光'],
      ['cat',twins?'2. 雪地发现隐形的翅膀':'🐱 2. 小猫跳碑 · 灰影剥离与营救'],
      ['fault1',twins?'⏸ 3. 错用闭端点':'⏸ 3. 忘记跳过 −1'],
      ['fault2',twins?'⏸ 4. 飞向两侧深渊':'⏸ 4. 错用小括号 )'],
      ['fault3',twins?'⏸ 5. 零点符号反了':'⏸ 5. 飞过 2 界限'],
      ['glove',twins?'◇ 6. 双生光镜收宝':'🧤 6. 悬停 · 金手套收宝'],
      ...(twins?[['twinFlight','7. 通关界碑 · 与小猫飞越彩虹桥']]:[])
    ];
    const nodes=woodland?forestNodes:trial?[...Array.from({length:5},(_,i)=>['trial'+i,'独立试炼 · 第 '+(i+1)+' 题']),['trialResult','五题全对 · 开启城堡结界']]:
      [...(puzzle?firstNodes:routes.map((r,i)=>['route'+i,r.name])),['oracle','🚪 光门结界 · 先祖神谕'],['scroll','星光心法拆解卷轴']];
    function runPreview(id){
      photo.close(false);wardrobe.close(false);
      if(id==='skills'){skills.grant();return;}
      if(id==='melt'){if(rescue?.locked&&!rescue.busy)rescue.skip();rescue?.fastMelt();return;}
      if(id==='coins'){inventory.bonus();return;}
      if(id==='item'){inventory.gain(twins?'mirror':'glove');return;}
      if(!nodes.some(([key])=>key===id))return;
      if(woodland){woodland.preview(id);updateCamera(10);return;}
      if(id==='ice'){rescue.preview();return;}
      if(rescue?.locked)rescue.skip();
      if(id==='piers'){puzzle.previewPiers();return;}
      if(twins)scenery.piers.unlock(true);
      if(id==='oracle'){
        hero.position.copy(oracle.threshold);hero.position.y=0;
        departure.copy(hero.position);phase='oracle';flightTime=0;puzzle?.show(false);oracle.reveal();updateCamera(10);return;
      }
      if(id==='scroll'){
        if(twins){
          puzzle.finish(true);puzzle.show(false);selected=0;
          scenery.fly(6,0,departure,hero,sparks);hero.position.y=4.17;flightTime=6;
        }
        scroll.open();phase='result';return;
      }
      if(trial){trial.preview(id==='trialResult'?'result':Number(id.slice(-1)));return;}
      if(!puzzle){near=Number(id.slice(-1));begin();return;}
      puzzle.finish(id!=='storm');
      if(id==='storm')return;
      puzzle.update(time,0);altarReveal.update(2);scenery.update(time,camera,-1,-1);
      scenery.update(time+2,camera,-1,-1);puzzle.show(false);
      if(id==='cat'&&twins){story.skipIntro();discovery.start();return;}
      if(id==='cat'){phase='demo';$('game').inert=true;story.startDemo();return;}
      story.skipIntro();
      if(id==='twinFlight'){
        skills.grant();inventory.gain('mirror');
        hero.position.set(routes[0].x,0,routes[0].z+.98);
        cat.position.copy(hero.position);cat.position.x-=1;
        updateCamera(10);return;
      }
      if(id==='glove'){
        inventory.gain(twins?'mirror':'glove');scenery.rock.visible=true;
        selected=0;phase='hover';gateUnlocked=true;
        resumeFlight=twins?3.9:1.35+4.25*(tickZ(-1)-tickZ(-3))/(tickZ(2)-tickZ(-3));
        story.startHover();updateCamera(10);return;
      }
      experiment(Number(id.slice(-1)));story.experiment.seekFault();
      story.experiment.update(0,time);updateCamera(10);updateMarkers();
      if(twins){
        rescue.weather(time,renderer.getPixelRatio());art.update(time,0,hero.position);
        // 直达定格画面时，异步载入的影分身和场景也要得到一次完整绘制。
        Promise.all([story.shadowReady,scenery.artReady]).then(()=>{
          if(!scope.active||!story.experiment.frozen)return;
          story.experiment.update(0,time);updateCamera(10);art.rescan();composer.render();
        });
      }
      composer.render();
    }
    const dialogueEditor=mountDirector(level||1,nodes,runPreview,offset=>{
      lensOffset=offset;resize();updateMarkers();composer.render();
    },previewNode,scope);
    const mirrorRevealEye=new T.Vector3(),mirrorRevealAim=new T.Vector3();
    if(mirror){
      mirrorAtlas=mountMirrorAtlas(scope,{
        canOpen:()=>canAct()&&!dialogueEditor?.open,
        onOpen(){
          keys.clear();joystick.set(0,0);velocity.set(0,0);
          queuedJump=touchJump=false;
          if(drag&&canvas.hasPointerCapture(drag.id))canvas.releasePointerCapture(drag.id);
          drag=null;
        },
        onBegin(){
          if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches)mirrorIntro=.001;
        }
      });
      if(!previewNode)mirrorAtlas.show(true);
    }
    if(previewNode)runPreview(previewNode);
    renderer.setAnimationLoop(now=>{
      if(dialogueEditor?.open||story?.experiment.frozen){last=now;return;}
      const cinematicRate=twins&&(rescue.busy||discovery?.busy||story?.engaged||phase!=='explore')?twinFilmRate:1;
      const dt=clamp((now-last)/1000,0,.065)*cinematicRate*(story?.experiment.active ? .5 : 1);
      last=now;time+=dt;trailTime+=dt;
      land=Math.max(0,land-dt*4.5);
      const pose={land};
      if(!freeFlight&&phase==='explore'&&puzzle?.solved&&!puzzle.busy&&!story.shown){
        if(twins){story.skipIntro();discovery.start();}else{phase='demo';$('game').inert=true;story.startDemo();}action.hidden=true;keys.clear();
        puzzle.show(false);
      }
      if(mirrorIntro>0){
        mirrorIntro+=dt;
        if(mirrorIntro>=3.55)mirrorIntro=0;
      }
      if(atlasBusy()){
        pose.stride=0;
      }else if(freeFlight){
        explore(dt,pose);
      }else if(story?.engaged){
        const event=story.update(dt,time,pose);
        if(event==='experimentDone'){
          $('game').inert=false;reset();
        }else if(event==='gift'){
          oracle.praise();
          $('game').inert=false;
          reset();guide.textContent=(twins?'双生光镜':'金手套')+'已入袋 · 走向金色圣光中的界碑';
          updateCamera(10);
        }else if(event==='resume'){
          phase='flight';flightTime=resumeFlight;
        }
      }else if(woodland&&!woodland.canMove){action.hidden=true;pose.stride=0;}
      else if(wardrobe.open||photo.open||skills.open||discovery?.busy||rescue?.busy||inventory.open||trial?.busy||puzzle?.busy||puzzle?.dragging){pose.stride=0;}else if(phase==='explore')explore(dt,pose);
      else if(phase!=='result')cinematic(dt,pose);
      if(woodland&&!freeFlight&&!photo.open&&!wardrobe.open&&!inventory.open&&!skills.open)woodland.update(dt);
      trial?.update(dt,time,pose,!freeFlight&&!wardrobe.open&&!photo.open&&!skills.open&&!inventory.open,!inAir);
      if(!freeFlight){
        rescue?.update(dt,time,camera,pose);
        discovery?.update(dt,camera,pose);skills.update(dt);
      }
      photo.update();wardrobe.update();
      const flightAvailable=canFly();
      drawFlightAccess(flightAvailable);
      drawHeroActions(canAct(),flightMode==='ground'&&pose.glide===1?(pose.diving?'dive':'glide'):flightMode,inAir,emote,flightAvailable);
      emoteTime=Math.max(0,emoteTime-dt);if(!emoteTime||inAir)emote='';
      castTime=Math.max(0,castTime-dt);
      takeoffTime=Math.max(0,takeoffTime-dt);
      const soaring=(pose.glide??0)>.65;
      const airborne=phase!=='result'&&phase!=='victory'&&(inAir||soaring||phase==='flight'||phase==='hover');
      const motion=freeFlight?'dive':pose.motion??(wardrobe.open?'idle':photo.open?photo.motion:celebrated?'cheer'
        :castTime>0&&(!airborne||castTime>1.06)?'cast'
        :takeoffTime>0&&inAir?'jump'
        :soaring||phase==='flight'||phase==='hover'?'dive'
        :inAir?vy>0?'jump':'fall'
        :emote||((pose.groundSpeed??(pose.stride??0)*5)>.10?pose.sprinting&&pose.stride>.61?'run':'walk':'idle'));
      if(!freeFlight)capeFlying=airborne&&(capeFlying||soaring||phase==='flight'||phase==='hover');
      const renderCape=!!freeFlight||capeFlying;
      const footContact=traveler.pose(story?.frozenPoseTime??time,dt,{...pose,motion,capeFlying:renderCape});
      starLight.update(dt,renderer.getPixelRatio());
      const walking=phase==='explore' && !inAir && pose.stride>.08;
      if(footContact&&pose.groundSpeed>.10){
        stepSound(false,projected.copy(hero.position).project(camera).x,0);
      }
      const moving=walking || joystick.lengthSq()>.001 || movementKeys.some(k=>keys.has(k));
      const enteringGate=selected===0&&(phase==='flight'||phase==='hover'||phase==='victory'||phase==='result');
      const catCue=twins&&enteringGate?{
        bridgeTime:phase==='flight'?flightTime:6,
        landing:phase==='result'?1:phase==='victory'?smooth(0,.85,flightTime):0,
      }:enteringGate?false
        :phase==='pierRise'&&scenery.piers.elapsed>=towersReady?{shoulder:scenery.piers.elapsed-towersReady}
        :rescue?.cat??discovery?.cue??story?.catCue;
      if(!freeFlight||trial)updateCat(dt,phase==='hover'||phase==='oracle'||pose.glide>.5,phase==='explore' && !inventory.open,inAir||moving,phase==='oracle',woodland?woodland.cue:scenery.castleIsland?.cat??catCue);
      if((pose.glide>.5||pose.stride>.5)&&trailTime>.026){
        sparks.trail(hero.position,pose.glide>.5);
        trailTime=0;
      }
      pulse=Math.max(0,pulse-dt*1.55);
      $('flash').style.opacity=String(pulse*.52);
      $('flash').style.background=phase==='crash'?'radial-gradient(ellipse,transparent,#ee3758)':'radial-gradient(ellipse,#ffda8a55,#ffe2a1)';
      scenery.updateGrass(time,hero,cat,light);
      scenery.updateTrees?.(time,hero.position,light,rescue?.snowProgress);
      updateCamera(dt);
      trial?.updateCaption(camera);
      puzzle?.update(time,dt);
      altarReveal.update(dt);
      scenery.update(time,camera,freeFlight?-1:near,story?.experiment.active?story.experiment.lit:story?.demoAltar?1:selected,hero);
      rescue?.weather(time,renderer.getPixelRatio());
      if(scenery.piers?.shake){
        camera.translateX(scenery.piers.shake);camera.translateY(.48*scenery.piers.shake);camera.updateMatrixWorld();
      }
      sparks.update(time,dt,renderer.getPixelRatio());
      art?.update(time,dt,hero.position);
      vfx?.update(time,dt,{hero,camera,flying:airborne&&(renderCape||(pose.glide??0)>.5)});
      updateMarkers();
      composer.render();photo.afterRender();
    });
  }
}
