import * as T from 'three';
import { sound, stepSound } from './audio.js';
import { PLAYER_HEIGHT } from './playerHero.js';

// The single textured mesh faces +Z. Its tail curls behind the body toward +X.
function prepareMesh(mesh) {
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.material = mesh.material.clone();
  mesh.material.roughness = .62;
  const geometry = mesh.geometry = mesh.geometry.clone();
  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  const size = box.getSize(new T.Vector3());
  const positions = geometry.attributes.position;
  const bend = new Float32Array(positions.count * 3);
  for (let i = 0; i < positions.count; i++) {
    const across = (positions.getX(i) - box.min.x) / size.x;
    const depth = (positions.getZ(i) - box.min.z) / size.z;
    const weight = T.MathUtils.smoothstep(across, .54, .98) *
      (1 - T.MathUtils.smoothstep(depth, .32, .53));
    bend[i * 3 + 2] = size.y * .16 * weight;
    bend[i * 3 + 1] = size.y * .025 * weight;
  }
  geometry.morphTargetsRelative = true;
  geometry.morphAttributes.position = [new T.BufferAttribute(bend, 3)];
  mesh.updateMorphTargets();
}

export function makeCat(scene, hero, camera, canvas, altars, scope, canInteract) {
  const root = new T.Group(), body = new T.Group();
  root.name = 'CompanionCat';
  root.add(body);
  const wingMount=new T.Group();
  wingMount.name='CatWingMount';
  body.add(wingMount);
  root.visible = false;
  scene.add(root);
  const meshes = [];
  // 主角模型异步加载，创建小猫时用换装共用的目标高度。
  const height = PLAYER_HEIGHT * .45;
  import('./catLoader.js').then(({ loadCat }) => {
    if (!scope.active) return;
    scope.add(loadCat(model => {
      if (!scope.active) return;
      const bounds = new T.Box3().setFromObject(model);
      const scale = height / (bounds.max.y - bounds.min.y);
      const center = bounds.getCenter(new T.Vector3());
      model.position.set(-center.x, -bounds.min.y, -center.z).multiplyScalar(scale);
      model.scale.setScalar(scale);
      model.traverse(node => { if (node.isMesh) { prepareMesh(node); meshes.push(node); } });
      body.add(model);
      // The cat faces +Z. Fit the mount to the back of the neck, using only
      // the upper torso so the sideways-curled tail cannot bias its centre.
      const neck=new T.Box3(),vertex=new T.Vector3();
      model.updateWorldMatrix(true,true);
      const toBody=body.matrixWorld.clone().invert();
      for(const mesh of meshes){
        const matrix=new T.Matrix4().multiplyMatrices(toBody,mesh.matrixWorld);
        const positions=mesh.geometry.attributes.position;
        for(let i=0;i<positions.count;i++){
          vertex.fromBufferAttribute(positions,i).applyMatrix4(matrix);
          if(vertex.y>height*.60 && vertex.y<height*.66)neck.expandByPoint(vertex);
        }
      }
      if(neck.isEmpty())wingMount.position.set(0,height*.63,-(bounds.max.z-bounds.min.z)*scale*.45);
      else wingMount.position.set((neck.min.x+neck.max.x)*.5,height*.63,neck.min.z+.018);
      wingMount.rotation.x=-.24;
    }));
  }).catch(error => console.error('小猫加载失败', error));

  const aura = new T.Group();
  const gold = new T.MeshBasicMaterial({color:0xffdf86, transparent:true, opacity:.68, depthWrite:false, blending:T.AdditiveBlending});
  const ring = new T.Mesh(new T.TorusGeometry(height*.59, .012, 5, 48), gold);
  ring.rotation.x = Math.PI / 2;
  aura.add(ring);
  const dust = new T.OctahedronGeometry(.026);
  for(let i=0;i<9;i++){
    const angle = i*2*Math.PI/9;
    const star = new T.Mesh(dust,gold);
    star.position.set(height*.63*Math.cos(angle), .08*Math.sin(angle*3), height*.63*Math.sin(angle));
    aura.add(star);
  }
  root.add(aura);
  const shape = new T.Shape();
  shape.moveTo(0,-.1);
  shape.bezierCurveTo(-.24,.045,-.11,.21,0,.095);
  shape.bezierCurveTo(.11,.21,.24,.045,0,-.1);
  const heart = new T.Mesh(new T.ShapeGeometry(shape),new T.MeshBasicMaterial({color:0xff72af,side:T.DoubleSide,transparent:true,depthWrite:false}));
  scene.add(heart);
  heart.visible = false;
  const ray = new T.Raycaster(), pointer = new T.Vector2(), goal = new T.Vector3();
  let affection = 2, beat = 0, wag = 0, speed = 0, initialized = false;
  scope.listen(canvas,'pointerdown',event=>{
    if(event.button!==0 || !root.visible || !canInteract()) return;
    const rect = canvas.getBoundingClientRect();
    pointer.set((event.clientX-rect.left)/rect.width*2-1,1-(event.clientY-rect.top)/rect.height*2);
    ray.setFromCamera(pointer,camera);
    if(!ray.intersectObjects(meshes,false).length) return;
    event.stopImmediatePropagation();
    affection=0;
    sound('catBell');
  },true);

  const wander = new T.Vector3(), previous = new T.Vector3(), screen = new T.Vector3();
  const stones = altars.map(({x,z})=>({x,z,r:1.05}));
  const actor = {x:0,z:0,r:.85};
  const obstacles = [...stones,actor];
  let idle=0, roaming=false, hint=false, resting=false, timer=0, tinyHeart=2;
  function chooseTarget(){
    hint=stones.length>0 && Math.random()<.6;
    resting=false;
    timer=2+Math.random()*1.5;
    if(hint){
      wander.set(stones[0].x+(Math.random()-.5)*.45,0,stones[0].z+1.25);
    }else{
      for(let i=0;i<20;i++){
        const angle=Math.random()*2*Math.PI, r=6*Math.sqrt(Math.random());
        wander.set(r*Math.cos(angle),0,4+r*Math.sin(angle));
        if(obstacles.every(o=>Math.hypot(wander.x-o.x,wander.z-o.z)>o.r+.2))break;
      }
    }
  }
  function avoid(target, limit){
    for(const o of obstacles){
      const dx=target.x-o.x,dz=target.z-o.z,d=Math.hypot(dx,dz);
      if(d<o.r){
        target.x=o.x+(d?dx/d:1)*o.r;
        target.z=o.z+(d?dz/d:0)*o.r;
      }
    }
    if(limit){
      const r=Math.hypot(target.x/7.35,(target.z-4)/8.3);
      if(r>1){target.x/=r;target.z=4+(target.z-4)/r;}
    }
  }
  let shoulderBells=0,staging=false,bridgeFlight=false;
  const catFrom=new T.Vector3();
  return function update(dt, flying, mayExplore, active, returning=false, cue=null) {
    if(bridgeFlight && cue?.bridgeTime===undefined){
      bridgeFlight=false;body.rotation.set(0,0,0);
    }
    if(cue===false){
      root.visible=heart.visible=false;initialized=false;staging=false;return;
    }
    root.visible=meshes.length>0;
    if(cue?.bridgeTime!==undefined){
      if(!bridgeFlight){catFrom.copy(root.position);bridgeFlight=true;idle=0;roaming=resting=staging=false;}
      const {bridgeTime,landing}=cue;
      const join=T.MathUtils.smoothstep(bridgeTime,0,.65);
      wag+=dt*6;
      // 起飞时从小猫当前的落点追上主角；在桥上保持侧后方的位置，落地时收拢。
      goal.set(-1.45+2.12*landing,.46*(1-landing),.22+.32*landing+.82*Math.sin(Math.PI*landing)).add(hero.position);
      goal.lerpVectors(catFrom,goal,join);
      if(!initialized)root.position.copy(goal);
      else root.position.lerp(goal,1-Math.exp(-16*dt));
      initialized=true;
      const yaw=hero.rotation.y+Math.PI-root.rotation.y;
      root.rotation.y+=Math.atan2(Math.sin(yaw),Math.cos(yaw))*(1-Math.exp(-8*dt));
      const lift=join*(1-landing);
      body.position.y=.085*Math.sin(wag)*lift;
      body.rotation.set(.30*lift,0,.055*Math.sin(wag*.7)*lift);
      for(const mesh of meshes)mesh.morphTargetInfluences[0]=Math.sin(wag);
      heart.visible=false;aura.visible=lift>.3;
      aura.position.y=body.position.y+.07;aura.rotation.y+=dt*1.7;
      return;
    }
    if(cue?.shoulder!==undefined){
      const t=cue.shoulder;
      if(!staging){catFrom.copy(root.position);staging=true;shoulderBells=0;}
      goal.set(.47,1.33,.08).applyAxisAngle(T.Object3D.DEFAULT_UP,hero.rotation.y).add(hero.position);
      const leap=T.MathUtils.smoothstep(t,0,.63);
      root.position.lerpVectors(catFrom,goal,leap);
      root.position.y+=.68*Math.sin(Math.PI*leap);
      const hops=T.MathUtils.clamp((t-.63)/.47,0,2);
      root.position.y+=.12*Math.abs(Math.sin(Math.PI*hops));
      if(Math.floor(hops)>shoulderBells){shoulderBells++;stepSound(true,0,0);}
      const down=T.MathUtils.smoothstep(t,1.8,2.55);
      goal.set(.85,0,.55).applyAxisAngle(T.Object3D.DEFAULT_UP,hero.rotation.y).add(hero.position);
      root.position.lerp(goal,down);root.position.y+=.4*Math.sin(Math.PI*down);
      body.position.y=0;body.rotation.z=.05*Math.sin(t*7);
      for(const mesh of meshes)mesh.morphTargetInfluences[0]=Math.sin(t*8);
      aura.visible=heart.visible=false;return;
    }
    if(cue?.rescuePosition){
      root.position.copy(cue.rescuePosition);root.rotation.y=cue.facing??Math.PI;
      body.rotation.set(0,0,0);body.position.y=0;heart.visible=aura.visible=false;
      for(const mesh of meshes)mesh.morphTargetInfluences[0]=cue.wag||0;
      initialized=true;return;
    }
    if(cue?.isVector3){
      root.position.copy(cue);body.position.y=0;body.rotation.z=-.22;
      aura.visible=heart.visible=false;return;
    }
    if(cue!=null){
      if(!staging)catFrom.copy(root.position);
      staging=true;
      const approach=T.MathUtils.smoothstep(cue,0,1.85),jump=T.MathUtils.smoothstep(cue,1.85,2.62);
      const stone=altars[1];
      root.position.set(T.MathUtils.lerp(catFrom.x,stone.x,approach),
        1.69*jump+.74*Math.sin(jump*Math.PI),
        T.MathUtils.lerp(catFrom.z,stone.z+1.16,approach)-1.16*jump);
      root.rotation.y=cue<1.85?Math.atan2(stone.x-catFrom.x,stone.z+1.16-catFrom.z):Math.PI;
      body.position.y=cue<1.85?.14*Math.abs(Math.sin(cue*11)):0;
      for(const mesh of meshes)mesh.morphTargetInfluences[0]=Math.sin(cue*6);
      aura.visible=jump>.96;aura.rotation.y+=dt*1.7;
      aura.position.y=.03;heart.visible=false;
      return;
    }
    staging=false;
    const onIsland=Math.hypot(hero.position.x/8.05,(hero.position.z-4)/9.05)<1;
    actor.x=hero.position.x;actor.z=hero.position.z;
    idle=mayExplore && onIsland && !active && !flying ? idle+dt : 0;
    previous.copy(root.position);
    if(idle>1.2){
      if(!roaming)chooseTarget();
      roaming=true;
      timer-=dt;
      const distance=root.position.distanceTo(wander);
      if(hint && !resting && distance<.22){
        resting=true;timer=3+Math.random();tinyHeart=0;
      }
      if(timer<=0 && (!hint || resting || timer < -4))chooseTarget();
      goal.copy(wander);
    }else{
      roaming=resting=false;
      goal.set(.90,0,.98).applyAxisAngle(T.Object3D.DEFAULT_UP,hero.rotation.y).add(hero.position);
    }
    const ground=!flying && Math.abs(hero.position.y)<.2;
    if(ground)avoid(goal,onIsland);
    if(!initialized || (!roaming && root.position.distanceTo(goal)>16)){
      root.position.copy(goal);initialized=true;previous.copy(goal);
    }
    // Steer along an obstacle's tangent before projecting the final short step.
    if(ground){
      const dx=goal.x-root.position.x,dz=goal.z-root.position.z,len=Math.hypot(dx,dz);
      for(const o of obstacles){
        const ox=o.x-root.position.x,oz=o.z-root.position.z;
        const along=(ox*dx+oz*dz)/(len||1),cross=(ox*dz-oz*dx)/(len||1);
        if(along>0 && along<Math.min(len,1.65) && Math.abs(cross)<o.r){
          const side=cross>=0?1:-1;
          goal.x-=side*dz/len*(o.r+.25);goal.z+=side*dx/len*(o.r+.25);
          break;
        }
      }
    }
    const gap=root.position.distanceTo(goal);
    root.position.lerp(goal,Math.min(1-Math.exp(-(roaming?4:6)*dt),(returning?32:roaming?3.5:9)*dt/(gap||1)));
    if(ground)avoid(root.position,onIsland);
    const vx=root.position.x-previous.x,vz=root.position.z-previous.z;
    const motion=Math.hypot(vx,vz);
    speed=T.MathUtils.damp(speed,Math.min(1,motion/Math.max(.001,dt)/3),10,dt);
    if(motion>.003 || roaming){
      const gaze=resting?Math.atan2(stones[0].x-root.position.x,stones[0].z-root.position.z):
        motion>.003?Math.atan2(vx,vz):hero.rotation.y+Math.sin(wag*.56)*.65;
      const angle=gaze-root.rotation.y;
      root.rotation.y+=Math.atan2(Math.sin(angle),Math.cos(angle))*(1-Math.exp(-9*dt));
    }
    const lastHop=Math.floor(beat/Math.PI);
    beat+=dt*(4+speed*8);
    if(root.visible && ground && speed>.12 && Math.floor(beat/Math.PI)>lastHop){
      screen.copy(root.position).project(camera);
      stepSound(true,screen.x,root.position.distanceTo(hero.position));
    }
    wag+=dt*(resting?7:2+speed*4);
    tinyHeart+=dt;
    affection+=dt;
    const jump=Math.sin(Math.PI*Math.min(1,affection/.56))*.38;
    body.position.y=jump+(flying?.045*(1+Math.sin(beat*.5)):.1*speed*Math.abs(Math.sin(beat)));
    body.rotation.z=.055*speed*Math.sin(beat);
    for(const mesh of meshes) mesh.morphTargetInfluences[0]=Math.sin(wag);
    aura.visible=flying;
    aura.rotation.y+=dt*1.7;
    aura.position.y=body.position.y+.08;
    const age=Math.min(affection,tinyHeart);
    heart.visible=root.visible && age<1;
    if(heart.visible){
      heart.position.copy(root.position);
      heart.position.y+=height+body.position.y+.12+age*.45;
      heart.quaternion.copy(camera.quaternion);
      heart.scale.setScalar(tinyHeart<affection?.58:1);
      heart.material.opacity=Math.min(1,(1-age)*4);
    }
  };
}
