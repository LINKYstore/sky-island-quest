import * as T from 'three';
import {morning} from './morningIsland.js';
import {rightRiseStart,towersReady} from './pierRise.js';

const up=new T.Vector3(0,1,0);
const clamp=T.MathUtils.clamp;

// 切换机位时直接取景，同一机位内平滑跟拍。
export function makeMorningCamera(camera,scenery){
  const aim=new T.Vector3(),eye=new T.Vector3(),focus=new T.Vector3();
  const subject=new T.Vector3(),other=new T.Vector3(),delta=new T.Vector3(),side=new T.Vector3(),vertical=new T.Vector3();
  const desired=new T.Vector3(),candidate=new T.Vector3(),direction=new T.Vector3(),contact=new T.Vector3(),ray=new T.Ray();
  const obstacles=[];
  function box(x,y,z,rx,ry,rz){
    return new T.Box3(new T.Vector3(x-rx,y-ry,z-rz),new T.Vector3(x+rx,y+ry,z+rz));
  }
  for(const tree of morning.trees){
    const oak=tree.kind==='oak',r=(oak?2.35:1.55)*tree.scale;
    obstacles.push(box(tree.x,r,tree.z,r,r+.28,r));
  }
  for(const altar of scenery.altarGroups){
    obstacles.push(box(altar.position.x,.86,altar.position.z,.66,.97,.61));
  }
  let last='',ruinsAdded=false;
  function clearSight(from,to){
    direction.subVectors(to,from);
    const distance=direction.length();
    ray.set(from,direction.normalize());
    return obstacles.every(bounds=>{
      if(bounds.containsPoint(from))return !bounds.containsPoint(to);
      const hit=ray.intersectBox(bounds,contact);
      return !hit || hit.distanceToSquared(from)>(distance+.26)**2;
    });
  }
  function safeEye(from,to){
    if(clearSight(from,to))return;
    delta.subVectors(to,from);
    for(const lift of [1.9,4.2,7.5]){
      for(const angle of [0,-.55,.55,-1.15,1.15]){
        candidate.copy(delta).applyAxisAngle(up,angle).add(from);candidate.y+=lift;
        if(clearSight(from,candidate)){to.copy(candidate);return;}
      }
    }
    to.copy(from);to.y+=Math.max(4.5,delta.length());
  }
  // 用两个世界坐标取景，横竖屏都给头顶和两侧留出余量。
  function pair(a,b,offsetX,offsetY,offsetZ,pad=1){
    aim.lerpVectors(a,b,.5);
    direction.set(offsetX,offsetY,offsetZ).normalize();
    side.crossVectors(up,direction).normalize();
    vertical.crossVectors(direction,side);
    delta.subVectors(a,aim);
    const tan=Math.tan(T.MathUtils.degToRad(camera.fov*.5));
    const distance=Math.max(Math.hypot(offsetX,offsetY,offsetZ),
      Math.abs(delta.dot(direction))+Math.max((Math.abs(delta.dot(side))+pad)/(tan*camera.aspect*.83),
        (Math.abs(delta.dot(vertical))+pad)/(tan*.76)));
    eye.copy(aim).addScaledVector(direction,distance);
  }
  function orbit(x,y,z,distance,yaw,height){
    aim.set(x,y,z);
    eye.set(Math.sin(yaw)*distance,height,Math.cos(yaw)*distance).add(aim);
  }
  return function frame({dt,hero,cat,yaw,elevation,phase,flightTime,selected,rescue,discovery,story,puzzle,freeFlight,wardrobe,photo,wardrobeYaw,photoYawOffset,gate}){
    if(!ruinsAdded && scenery.morningRuins){
      scenery.morningRuins.updateWorldMatrix(true,true);
      scenery.morningRuins.traverse(o=>{
        if(o.isMesh)obstacles.push(new T.Box3().setFromObject(o,true).expandByScalar(.32));
      });
      ruinsAdded=true;
    }
    const portrait=camera.aspect<1, angle=yaw-.12;
    const p=hero.position;
    let shot;
    if(freeFlight){
      shot='free';
      orbit(p.x,p.y+.9,p.z,portrait?7.2:5.8,-yaw,2+elevation*2.3);
    }else if(photo.open||wardrobe.open){
      shot=photo.open?'photo':'wardrobe';
      const facing=photo.open?yaw-photoYawOffset:wardrobeYaw;
      orbit(p.x,p.y+.95,p.z,photo.open?3.8:3.05,facing+Math.PI,.58);
    }else if(story.experiment.active){
      shot='shadow';
      const ghost=story.experiment.subject;
      aim.copy(ghost);aim.y+=story.experiment.frozen?.2:.65;
      eye.copy(aim);eye.x+=3.7;eye.y+=2.75;eye.z+=5.8;
    }else if(story.hovering){
      shot='crystal';
      subject.copy(p);subject.y+=.4;
      other.copy(cat.position);other.y+=.2;
      pair(subject,other,-4.35,1.25,3.85,1.35);
    }else if(selected===0&&['flight','victory','result'].includes(phase)){
      shot=phase!=='flight'?'arrival':flightTime<1.85?'launch':'crossing';
      subject.copy(p);subject.y+=.85;
      other.copy(cat.position);other.y+=.35;
      if(shot==='arrival')pair(subject,other,-2.15,1.65,4.6,1.15);
      else pair(subject,other,shot==='launch'?4.2:1.65,shot==='launch'?3.9:2.55,portrait?8.5:7.3,1.1);
    }else if(phase==='flight'){
      shot='flight';aim.copy(p);aim.y+=.8;
      eye.copy(aim);eye.x+=1.65;eye.y+=2.55;eye.z+=portrait?9.3:7.6;
    }else if(phase==='oracle'){
      shot='gate';
      subject.copy(p);subject.y+=.85;
      pair(subject,gate,-3.1,3.1,7.8);
    }else if(phase==='pierRise'){
      const t=scenery.piers.elapsed;
      if(t<towersReady){
        const idx=Number(t>=rightRiseStart);
        shot=idx?'right-pier':'left-pier';
        aim.set(idx?7:-7,Math.max(-12,scenery.piers.top(idx)-.6),morning.bridgeZ);
        eye.copy(aim);eye.x+=idx?-2.75:2.75;eye.y+=2.55;eye.z+=portrait?12:10.4;
      }else{
        shot='shoulder';
        aim.copy(p);aim.y+=1.32;
        eye.copy(aim);eye.x+=2.95;eye.y+=1.45;eye.z-=3.9;
      }
    }else if(discovery.busy){
      shot='discovery';
      subject.copy(p);subject.y+=.95;
      other.copy(discovery.cue.rescuePosition);other.y+=.35;
      // 从主角侧前方观看膝盖和小猫，机位随互动开始时的朝向确定。
      delta.set(3.85,1.45,-1.55).applyQuaternion(hero.quaternion);
      pair(subject,other,delta.x,delta.y,delta.z,.85);
    }else if(rescue.locked){
      shot=rescue.shot;
      subject.copy(p);subject.y+=1;
      if(shot==='frozen'){
        // 从中央通道看到左侧先祖与冰封的小猫。
        aim.set(p.x*.60,1.44+p.y*.64,p.z-2.65);
        const d=portrait?Math.max(8.5,5/camera.aspect):8.6;
        eye.set(Math.sin(angle)*d,2.95+elevation*2.25,Math.cos(angle)*d).add(aim);
      }else if(['approach','offer','handoff'].includes(shot)){
        other.copy(morning.elder);other.y+=1;
        pair(subject,other,2.1,1.65,5.2,1.18);
      }else if(shot==='carry'){
        // 折棍前就架好侧面机位，持续跟到双手持火把走向冰块。
        aim.copy(p);aim.y+=1.04;
        eye.copy(aim);eye.x+=4.8;eye.y+=1.9;eye.z+=.85;
      }else if(shot==='ignite'){
        other.copy(morning.ice);other.y=.45;
        pair(subject,other,-2.75,1.24,3.25,.64);
      }else{
        other.copy(rescue.cat?.rescuePosition ?? morning.ice);
        if(!rescue.cat)other.y=.55;
        pair(subject,other,3.95,2.1,4.2,1);
      }
    }else if(discovery.calling || puzzle.solved&&!puzzle.busy){
      shot='island';
      orbit(p.x*.73,1.6+p.y,p.z-2.3,portrait?Math.max(11,6/camera.aspect):9.55,angle,3.4+elevation*2.2);
    }else{
      shot=puzzle.solved?'clearing':'board';
      if(puzzle.dragging && last===shot)return;
      const d=Math.max(21.6,11.15/camera.aspect,p.z-morning.boardZ+9.6);
      orbit(clamp(p.x*.18,-1.65,1.65),5.25+(elevation-.43)*5+p.y*.32,morning.boardZ,
        d,angle,.85+elevation*1.9);
    }
    safeEye(aim,eye);
    const cut=last!==shot||dt>=1||story.experiment.frozen;
    desired.copy(camera.position).lerp(eye,cut?1:1-Math.exp(-6*dt));
    focus.lerp(aim,cut?1:1-Math.exp(-7*dt));
    safeEye(focus,desired);
    camera.position.copy(desired);camera.lookAt(focus);camera.updateMatrixWorld();
    last=shot;
  };
}
