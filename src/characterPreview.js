import * as T from 'three';
import {outfitCharacterUrl,createOutfitCharacter} from './utils/characterOutfitBuilder';
import './characterPreview.css';

export function makeCharacterPreview(characters) {
  const surface=document.createElement('div');
  surface.className='character-preview-gestures';
  surface.hidden=true;
  const panel=document.createElement('aside');
  panel.className='character-preview';
  panel.hidden=true;
  panel.setAttribute('aria-labelledby','character-preview-title');
  panel.innerHTML='<h2 id="character-preview-title">GLB 角色动画预览</h2>'+
    '<div class="character-preview-controls"><select aria-label="预览角色"></select>'+
    '<div role="group" aria-label="骨骼动画"></div><button type="button">关闭</button></div>'+
    '<label class="character-preview-angle">观察角度<input type="range" min="-180" max="180" value="0"></label>'+
    '<p class="character-preview-hint"><span>拖动旋转 · 滚轮缩放</span><span>单指旋转 · 双指捏合缩放</span></p>'+
    '<output aria-live="polite"></output>';
  document.body.append(surface,panel);
  const select=panel.querySelector('select');
  const group=panel.querySelector('[role="group"]');
  const closeButton=panel.querySelector('button');
  const status=panel.querySelector('output');
  const angle=panel.querySelector('input');
  const stage=new T.Scene();
  stage.background=new T.Color('#243246');
  const camera=new T.PerspectiveCamera(36,1,.05,40);
  const viewport=new T.Vector2();
  const target=new T.Vector3();
  const bounds=new T.Box3();
  const center=new T.Vector3(0,.9,0);
  const size=new T.Vector3(1.3,1.8,1);
  const platform=new T.Mesh(
    new T.CylinderGeometry(.92,1.02,.14,64),
    new T.MeshStandardMaterial({color:'#738599',roughness:.82})
  );
  platform.position.y=-.071;
  stage.add(platform,new T.HemisphereLight('#fff0d6','#a6b4cf',2.1));
  const key=new T.DirectionalLight('#fff2dd',2.4);
  key.position.set(3,6,4);
  const rim=new T.DirectionalLight('#a8caff',1.75);
  rim.position.set(-3,3,-4);
  stage.add(key,rim);
  let model, rotation=0, zoom=1;
  const pointers=new Map();

  function rotate(degrees){
    rotation=T.MathUtils.euclideanModulo(degrees+180,360)-180;
    angle.value=String(Math.round(rotation));
    if(model)model.root.rotation.y=T.MathUtils.degToRad(rotation);
  }

  function zoomBy(factor){
    zoom=T.MathUtils.clamp(zoom*factor,.72,2.5);
  }

  angle.oninput=()=>rotate(Number(angle.value));

  surface.onpointerdown=event=>{
    if(event.button!==0||pointers.size>=2)return;
    pointers.set(event.pointerId,new T.Vector2(event.clientX,event.clientY));
    surface.setPointerCapture(event.pointerId);
  };
  surface.onpointermove=event=>{
    const point=pointers.get(event.pointerId);
    if(!point)return;
    if(pointers.size===1){
      rotate(rotation+(event.clientX-point.x)*.55);
      point.set(event.clientX,event.clientY);
    }else{
      const other=[...pointers.values()].find(candidate=>candidate!==point);
      const previous=point.distanceTo(other);
      point.set(event.clientX,event.clientY);
      if(previous>0)zoomBy(point.distanceTo(other)/previous);
    }
  };
  function endPointer(event){
    pointers.delete(event.pointerId);
  }
  surface.onpointerup=surface.onpointercancel=surface.onlostpointercapture=endPointer;
  surface.addEventListener('wheel',event=>{
    event.preventDefault();
    const unit=event.deltaMode===1?16:event.deltaMode===2?surface.clientHeight:1;
    zoomBy(Math.exp(-event.deltaY*unit*.0016));
  },{passive:false});
  for(const [id,character] of Object.entries(characters)){
    select.add(new Option(character.name,id));
  }
  function showClips(instance){
    group.replaceChildren(...instance.clips.map((name,id)=>{
      const button=document.createElement('button');
      button.type='button';
      button.textContent=name||'动作 '+(id+1);
      button.setAttribute('aria-pressed',String(id===instance.activeClip));
      button.onclick=()=>{
        instance.playClip(id);
        for(const control of group.children)control.setAttribute('aria-pressed',String(control===button));
      };
      return button;
    }));
  }

  function load(){
    model?.dispose();
    const outfit=characters[select.value];
    const filename=outfitCharacterUrl(outfit).split('/').pop();
    group.replaceChildren();
    const instance=createOutfitCharacter(outfit,{position:[0,0]});
    model=instance;
    stage.add(instance.root);
    rotate(rotation);
    status.textContent='正在加载 '+filename;
    instance.ready.then(ready=>{
      if(model!==instance)return;
      status.textContent=ready?'已加载 · '+filename:'模型暂不可用';
      if(!ready)return;
      showClips(instance);
      bounds.setFromObject(instance.root,true);
      if(!bounds.isEmpty()){
        bounds.getSize(size);
        center.set(0,(bounds.max.y+Math.min(0,bounds.min.y))*.5,0);
      }
    });
  }
  function close(restoreFocus=true){
    if(panel.hidden)return;
    panel.hidden=true;
    surface.hidden=true;
    for(const id of pointers.keys()){
      if(surface.hasPointerCapture(id))surface.releasePointerCapture(id);
    }
    pointers.clear();
    document.body.classList.remove('character-preview-open');
    model?.dispose();
    model=undefined;
    if(restoreFocus)document.querySelector('#director summary')?.focus();
  }
  select.onchange=load;
  closeButton.onclick=close;
  function onKeydown(event){
    if(event.key==='Escape'&&!panel.hidden){
      event.preventDefault();
      close();
    }
  }
  window.addEventListener('keydown',onKeydown);

  return {
    get open(){return !panel.hidden;},
    show(){
      if(panel.hidden){
        panel.hidden=false;
        document.body.classList.add('character-preview-open');
        surface.hidden=false;
        rotate(0);
        zoom=1;
        load();
      }
      select.focus();
    },
    close,
    update(dt){model?.update(dt);},
    render(renderer){
      if(panel.hidden)return false;
      const {x:width,y:height}=renderer.getSize(viewport);
      const usableHeight=Math.max(1,panel.getBoundingClientRect().top);
      const vertical=usableHeight/height;
      const aspect=width/height;
      const halfFov=Math.tan(T.MathUtils.degToRad(camera.fov*.5));
      const framesize=Math.max((size.y+.47)/vertical, (Math.hypot(size.x,size.z)+.48)/aspect);
      const distance=(framesize/(2*halfFov)+.35)/zoom;
      target.copy(center);
      target.y+=size.y*.17*T.MathUtils.clamp((zoom-1)/1.5,0,1);
      camera.setViewOffset(width,height,0,(height-usableHeight)*.5,width,height);
      camera.position.set(.19*distance,target.y+.13*distance,.97*distance);
      camera.lookAt(target);
      renderer.render(stage,camera);
      return true;
    },
    dispose(){
      close(false);
      window.removeEventListener('keydown',onKeydown);
      panel.remove();
      surface.remove();
      platform.geometry.dispose();
      platform.material.dispose();
    }
  };
}
