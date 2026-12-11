import {morning} from './morningIsland.js';
import {line,dialogueChanged} from './morningDialogue.js';
import {worldShaderMaterial} from './utils/WorldShaderMaterial.js';
import {snowEcology} from './snowEcology.js';
import {makeTraveler} from './traveler.js';
import {fireTongue} from './fireTongue.js';
import {makePhotonDialogue,photonWords} from './photonWords.js';
import * as T from 'three';
import {sound} from './audio.js';
import {makeStormRuby} from './stormRuby.js';
import {mesh} from './scenery.js';

const smooth=T.MathUtils.smoothstep;

export function makeIceRescue(scene,traveler,inventory,sparks,oracle,guide,onRelease,scope){
  const hero=traveler.root,weather=new T.Group(),props=new T.Group();
  scene.add(weather,props);
  const grass=scene.getObjectByName('IslandGrass');
  // 雪层沿圆岛边缘下沉到石面，草地仍沿原地台采样。
  const snowGeometry=new T.RingGeometry(0,1,128,24).rotateX(-Math.PI/2);
  const snowVertices=snowGeometry.attributes.position;
  for(let i=0;i<snowVertices.count;i++){
    const x=snowVertices.getX(i),z=snowVertices.getZ(i);
    snowVertices.setXYZ(i,x*8.43,.052-.11*smooth(Math.hypot(x,z),.91,1),z*9.43);
  }
  snowGeometry.computeVertexNormals();
  const snow=mesh(weather,snowGeometry,new T.MeshStandardMaterial({color:0xdce6f4,roughness:.93}),0,0,4);
  snow.name='MorningIslandSnow';
  scope.own(snowGeometry);scope.own(snow.material);
  snow.receiveShadow=true;
  const ecology=snowEcology(snow,grass);
  const seeds=Float32Array.from({length:1450*3},()=>Math.random());
  const flakes=new T.BufferGeometry();
  flakes.setAttribute('position',new T.BufferAttribute(seeds,3));
  const snowMat=worldShaderMaterial({transparent:true,depthWrite:false,uniforms:{time:{value:0},strength:{value:1},pixel:{value:1}},
    vertexShader:`uniform float time,strength,pixel;varying float alpha,angle;
      void main(){
        vec3 span=vec3(34.,22.,34.);
        vec3 fall=vec3(time*.69,-time*(1.35+position.z*1.25),time*.24);
        fall.x+=sin(time*.82+position.z*53.)*.7;
        vec3 p=mod(position*span+fall-cameraPosition+.5*span,span)-.5*span;
        vec4 mv=viewMatrix*vec4(cameraPosition+p,1.);
        float depth=max(1.,-mv.z);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp((75.+180.*position.y)*pixel/depth,3.*pixel,27.*pixel);
        angle=position.x*6.283+time*(position.z-.5);
        alpha=strength*smoothstep(1.7,4.,depth)*(1.-smoothstep(.38,.5,length(p.xz)/34.))*(.53+.36*position.x);
      }`,
    fragmentShader:`varying float alpha,angle;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;float r=length(p);
        float a=mod(atan(p.y,p.x)+angle+3.142,1.0472)-.5236;
        vec2 arm=vec2(cos(a),sin(a))*r;
        float stem=1.-smoothstep(.038,.13,abs(arm.y));
        float twig=1.-smoothstep(.035,.10,abs(abs(arm.y)-(arm.x-.33)*.75));
        float shape=max(stem,twig*(1.-smoothstep(.52,.76,r)));
        gl_FragColor=vec4(.89,.95,1.,alpha*(.17+shape*.83)*(1.-smoothstep(.73,.98,r)));
      }`});
  const snowfall=new T.Points(flakes,snowMat);snowfall.name='MorningSnowfall';snowfall.frustumCulled=false;weather.add(snowfall);
  const ice=new T.Group();ice.position.copy(morning.ice);props.add(ice);
  const block=new T.DodecahedronGeometry(1.35);
  const shell=mesh(ice,block,new T.MeshPhysicalMaterial({
    color:0x72c9ed,emissive:0x233d65,emissiveIntensity:.24,
    transparent:true,opacity:.39,roughness:.55,flatShading:true,depthWrite:false
  }));
  shell.scale.set(1.24,.95,1);
  const seams=new T.LineSegments(new T.EdgesGeometry(block),new T.LineBasicMaterial({color:0xc6f0ff,transparent:true,opacity:.72,depthWrite:false}));
  shell.add(seams);
  const iceLight=new T.PointLight(0xc2ecff,1.55,5.4);
  iceLight.position.set(.75,.45,1.2);ice.add(iceLight);
  const mistGeo=new T.BufferGeometry();
  mistGeo.setAttribute('position',new T.BufferAttribute(seeds.slice(0,96*3),3));
  const vapor=worldShaderMaterial({transparent:true,depthWrite:false,uniforms:{time:snowMat.uniforms.time,heat:{value:0}},
    vertexShader:`uniform float time,heat;void main(){
      float age=fract(position.x+time*(.23+heat*.28)),a=position.y*6.283+age;
      float radius=1.+age*.6;
      vec3 p=vec3(cos(a)*radius, .25-age*(1.-heat)*1.2+age*heat*1.7, sin(a)*radius);
      vec4 view=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*view;
      gl_PointSize=clamp((55.+age*80.)/max(1.,-view.z),2.,26.);}`,
    fragmentShader:`void main(){gl_FragColor=vec4(.78,.93,1.,.17*(1.-smoothstep(0.,.5,length(gl_PointCoord-.5))));}`});
  const mist=new T.Points(mistGeo,vapor);mist.frustumCulled=false;ice.add(mist);
  const ancestor=makeTraveler(props),elder=ancestor.root;
  elder.position.copy(morning.elder);elder.rotation.y=-2.76;
  elder.traverse(o=>{if(o.isMesh){o.castShadow=false;o.material.transparent=true;o.material.depthWrite=false;o.material.opacity=.5;}});
  const shortScale=.72;
  const wood=new T.MeshStandardMaterial({color:0x835538,roughness:.8});
  const sticks=[0,1].map(i=>{
    const g=new T.Group();ancestor.hand.add(g);g.visible=i===0;
    mesh(g,new T.CylinderGeometry(.052,.038,.85,12),wood,0,.33,0);
    mesh(g,new T.CylinderGeometry(.075,.06,.16,12),new T.MeshStandardMaterial({color:0x51423a}),0,.67,0);
    g.scale.y=i?1:2;return g;
  });
  const flames=sticks.map(()=>{const f=fireTongue();props.add(f);f.visible=false;return f;});
  const gem=makeStormRuby(.145);props.add(gem);gem.visible=false;
  const warmth=sticks.map(()=>{const light=new T.PointLight(0xff8c3b,0,6.5);scene.add(light);return light;});
  let planted=false,holdUntil=0;
  const heldNodes=new Set();
  const now=()=>performance.now()/1000;
  function updateFire(heat,time,camera){
    flames.forEach((f,i)=>{
      f.position.set(0,.73,0);sticks[i].localToWorld(f.position);
      f.visible=heat>0;f.quaternion.copy(camera.quaternion);f.scale.setScalar(heat*(1+.06*Math.sin(time*13+i)));
      f.material.uniforms.time.value=time+i*4;
      warmth[i].position.copy(f.position);
      warmth[i].intensity=heat*(sticks[i].visible?2.8:0)*(1+.075*Math.sin(time*12+i));
    });
  }
  function keepPlantedTorches(){
    sticks.forEach((g,i)=>{scene.add(g);g.visible=true;g.scale.set(1,shortScale,1);
      const sign=i?1:-1;g.position.set(ice.position.x+sign*.42,.04,ice.position.z+.26+i*.09);g.rotation.set(0,0,sign*.58);});
    flames.forEach(f=>scene.add(f));planted=true;ecology.ignite();
  }
  const label=document.createElement('button');label.className='ice-talk';photonWords(label,'按 T 交谈');document.body.append(label);
  const dialog=document.createElement('dialog');dialog.className='ice-offer';
  dialog.innerHTML='<p></p><button></button> <button></button>';document.body.append(dialog);
  const [yes,no]=dialog.querySelectorAll('button');
  function drawOffer(){
    photonWords(dialog.firstChild,line('torchOffer'));photonWords(yes,line('torchYes'));photonWords(no,line('torchNo'));
  }
  scope.listen(window,dialogueChanged,()=>{if(dialog.open)drawOffer();});
  const thought=document.createElement('div');thought.className='ice-thought';thought.hidden=true;document.body.append(thought);
  const thoughtDialogue=makePhotonDialogue(thought,scope);
  scope.add(()=>{label.remove();dialog.remove();thought.remove();});
  function words(text){
    if(text)thoughtDialogue.show(text,()=>{});
    else thoughtDialogue.hide();
  }
  const from=new T.Vector3(),under=new T.Vector3(morning.ice.x-.9,0,morning.ice.z+.83),target=new T.Vector3(),projected=new T.Vector3(),previousHero=new T.Vector3();
  const approachEnd=elder.position.clone().add(new T.Vector3(.95,0,1.05));
  const cat={rescuePosition:ice.position.clone().add(new T.Vector3(0,-.34,0)),wag:0,facing:.28};
  let state='frozen',age=0,auto=false,cooldown=0,stage=0;
  function close(){if(dialog.open)dialog.close();}
  function talk(){
    if(state!=='frozen'||hero.position.distanceTo(elder.position)>2.4)return;
    state='offer';age=0;label.hidden=true;drawOffer();dialog.showModal();
  }
  function accept(){
    if(state!=='offer')return;
    close();inventory.buyTorch();state='melting';age=0;stage=0;from.copy(hero.position);
    props.attach(sticks[0]);sticks[0].userData.handoff=sticks[0].position.clone();guide.textContent='';words(()=>line('torchBargain'));
  }
  const decline=()=>{close();state='frozen';auto=false;};
  label.onclick=talk;yes.onclick=accept;no.onclick=decline;dialog.oncancel=decline;
  function release(announce){
    close();state=announce?'mission':'freed';props.visible=false;label.hidden=true;
    keepPlantedTorches();gem.visible=false;words('');
    if(announce)oracle.say(()=>line('iceMission'),()=>{state='freed';onRelease();});
    else onRelease();
  }
  return {
    get snowProgress(){return ecology.progress;},
    get locked(){return state!=='freed';},
    get busy(){return ['approach','offer','melting','mission'].includes(state);},
    get cat(){return ['freed','mission'].includes(state)?null:cat;},
    talk,skip(){release(false);},
    preview(){state='approach';auto=true;age=0;from.copy(hero.position);},
    fastMelt(){ecology.finish();},
    get shot(){
      if(state!=='melting')return state;
      if(age<5.9)return 'handoff';
      if(age<12.5)return 'carry';
      if(age<17.3)return 'ignite';
      return 'release';
    },
    weather(time,pixel){
      const strength=1-(scene.userData.sunlight ?? 0);
      snowfall.visible=strength>.002;
      snowMat.uniforms.time.value=time;
      snowMat.uniforms.strength.value=strength;
      snowMat.uniforms.pixel.value=pixel;
    },
    update(dt,time,camera,pose){
      ecology.tick();
      if(planted)updateFire(1,time,camera);
      if(state==='freed'||state==='mission')return;
      const paused=thoughtDialogue.open||now()<holdUntil;
      const previous=age;
      previousHero.copy(hero.position);
      if(!paused)age+=dt;
      if(state==='melting')for(const moment of [9.6,13.7,20.2,22.25]){
        if(previous<moment && age>=moment && !heldNodes.has(moment)){age=moment;heldNodes.add(moment);holdUntil=now()+2;break;}
      }
      cooldown=Math.max(0,cooldown-dt);
      if(elder.visible)ancestor.pose(time,dt,{reach:.55});
      shell.rotation.y=.16+.06*Math.sin(time*.65);
      projected.copy(elder.position);projected.y+=2.14;projected.project(camera);
      label.hidden=state!=='frozen'||Math.abs(projected.x)>1||Math.abs(projected.y)>1||projected.z>1;
      label.style.left=(projected.x+1)*50+'%';label.style.top=(1-projected.y)*50+'%';
      if(state==='offer'||state==='melting'){
        projected.copy(state==='offer'?elder.position:hero.position);projected.y+=1.95;projected.project(camera);
        const host=state==='offer'?dialog:thought;
        host.style.left=T.MathUtils.clamp(50+50*projected.x,32,68)+'%';
        host.style.top=T.MathUtils.clamp(50-50*projected.y,15,70)+'%';
      }
      if(state==='frozen'){
        if(!cooldown && hero.position.y>.45 && Math.hypot(hero.position.x-ice.position.x,hero.position.z-ice.position.z)<1.5){
          sound('iceTap');cooldown=3;oracle.caption(()=>line('iceHint'),2800);
        }
        guide.textContent=hero.position.distanceTo(elder.position)<2.4?'按 T 或点击先祖交谈':'小猫被冰封了 · 去左边的石碑寻找先祖';
      }else if(state==='approach'){
        hero.position.lerpVectors(from,approachEnd,smooth(age,0,2));
        hero.rotation.y=1.1;pose.stride=.8;
        if(age>=2){state='frozen';talk();}
      }else if(state==='offer'){if(auto&&age>3.5)accept();}
      else if(state==='melting'){
        const walk=smooth(age,10,12.5),split=smooth(age,8.5,9.6),plant=smooth(age,12.5,13.7);
        hero.position.lerpVectors(from,under,walk);
        const faceIce=Math.atan2(from.x-ice.position.x,from.z-ice.position.z);
        hero.rotation.y=T.MathUtils.lerp(Math.atan2(from.x-elder.position.x,from.z-elder.position.z),faceIce,smooth(age,5.9,6.9));
        hero.rotation.y*=1-plant;
        pose.stride=walk>0&&walk<1?.72:0;
        pose.reach=.7*(1-smooth(age,1,1.6))+.7*plant;
        const vanish=smooth(age,.85,1.6);
        elder.traverse(o=>{if(o.isMesh)o.material.opacity=.5*(1-vanish);});
        elder.visible=vanish<1;
        if(stage===0&&age>=.85){stage++;sparks.burst(elder.position.clone().add(new T.Vector3(0,1.1,0)),48);words('');}
        if(stage===1&&age>=3.6){stage++;words(()=>line('stickPrice'));}
        if(stage===2&&age>=6.8){stage++;words(()=>line('splitStick'));}
        if(stage===3&&age>=8.5){
          stage++;words('');sound('wing');props.add(sticks[1]);sticks[1].visible=true;
          sparks.burst(traveler.hand.getWorldPosition(target),28);
        }
        if(age<12.5){
          traveler.hand.getWorldPosition(target);target.y-=.11;
          sticks[0].position.lerpVectors(sticks[0].userData.handoff,target,smooth(age,0,.65));
          sticks[0].rotation.set(-.14,hero.rotation.y,-.12-.19*split,'YXZ');
          sticks[0].scale.y=T.MathUtils.lerp(2,shortScale,split);
          if(sticks[1].visible){
            if(traveler.leftHand)traveler.leftHand.getWorldPosition(target);
            else target.set(-.28,.96,-.08).applyQuaternion(hero.quaternion).add(hero.position);
            target.y-=.11;
            sticks[1].position.copy(sticks[0].position);sticks[1].position.y+=.53;
            sticks[1].position.lerp(target,split);
            sticks[1].rotation.set(-.14,hero.rotation.y,-.12+.53*split,'YXZ');
            sticks[1].scale.y=shortScale;
          }
        }else{
          sticks.forEach((g,i)=>{
            // 折出的第二根火把已经挂在 props 下，也要记录插入前的姿态。
            if(!g.userData.start){
              if(g.parent!==props)props.attach(g);
              g.userData.start=g.position.clone();
              g.userData.turn=g.quaternion.clone();
            }
            const sign=i?1:-1;
            g.position.lerpVectors(g.userData.start,target.set(ice.position.x+sign*.42,.04,ice.position.z+.26+i*.09),plant);
            rotation.setFromAxisAngle(axis,sign*.58);g.quaternion.slerpQuaternions(g.userData.turn,rotation,plant);
          });
        }
        gem.visible=age>=13.7&&age<16.4;
        if(gem.visible){
          if(gem.parent!==props)props.attach(gem);traveler.hand.getWorldPosition(gem.position);
          gem.position.lerp(target.set(ice.position.x,.04+.73*shortScale*Math.cos(.58),ice.position.z+.3),smooth(age,13.8,15.1));gem.rotation.y=time*3;
        }
        const heat=smooth(age,15.25,18.6);
        updateFire(heat,time,camera);
        if(heat>0)ecology.ignite();
        if(heat>0 && age<20 && Math.floor(age*10)!==Math.floor(previous*10))sparks.burst(flames[0].position,3,ember,.65,1);
        if(stage===4&&heat>0){stage++;sound('heart');}
        const melt=smooth(age,17.3,20.2),drop=smooth(age,20.2,21.15),hop=T.MathUtils.clamp((age-21.15)/.55,0,2);
        vapor.uniforms.heat.value=heat;ice.scale.setScalar(1-melt);ice.visible=melt<1;
        cat.rescuePosition.set(ice.position.x+.78*drop,(ice.position.y-.34)*(1-drop)+.27*Math.abs(Math.sin(Math.PI*hop)),ice.position.z+.7*drop);
        cat.wag=drop*Math.sin(age*8);
        if(stage===5&&drop>=1){stage++;sound('catBell');}
        if(age>=23.8)release(true);
      }
      const displacement=hero.position.distanceTo(previousHero);
      if(displacement>0&&dt>0){
        pose.groundSpeed=displacement/dt;
        pose.motion='walk';
      }
    }
  };
}
const rotation=new T.Quaternion(),axis=new T.Vector3(0,0,1),ember=new T.Color('#ffc074');
