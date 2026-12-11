import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

// 先祖站在数轴的 4 号刻度。待机与挥手都使用模型自己的骨骼动画。
export function dressRainKeeper(spirit,fallback,scope){
  let mixer,idle,wave,welcoming=false,previous;
  const colors={'Tunic':'#557375','Cape Outer':'#38746c','Cape Border':'#82bb9c','Trim':'#e1bd7b','Luminous Inlay':'#b3eee0'};
  new GLTFLoader().loadAsync(import.meta.env.BASE_URL+'models/npc_mage.glb').then(({scene:model,animations})=>{
    const assets=new Set();
    model.traverse(o=>{
      if(!o.isMesh)return;
      o.castShadow=o.receiveShadow=true;assets.add(o.geometry);
      if(o.skeleton)assets.add(o.skeleton);
      for(const m of [o.material].flat()){
        assets.add(m);
        if(colors[m.name])m.color.set(colors[m.name]);
        if(m.name==='Luminous Inlay'){m.emissive.set('#89dfcb');m.emissiveIntensity=.65;}
      }
    });
    if(!scope.active){for(const asset of assets)asset.dispose();return;}
    for(const asset of assets)scope.own(asset);
    const box=new T.Box3().setFromObject(model,true),height=box.max.y-box.min.y;
    const scale=3.45/height;model.scale.multiplyScalar(scale);model.position.y-=box.min.y*scale;
    model.name='RainKeeper';spirit.add(model);fallback.visible=false;
    mixer=new T.AnimationMixer(model);
    idle=mixer.clipAction(T.AnimationClip.findByName(animations,'Idle')).play();
    wave=mixer.clipAction(T.AnimationClip.findByName(animations,'Wave'));
    scope.add(()=>{mixer.stopAllAction();mixer.uncacheRoot(model);});
  }).catch(error=>console.warn('雨林先祖模型加载失败',error));
  return (time,arrived)=>{
    if(!mixer)return;
    if(welcoming!==arrived){
      welcoming=arrived;
      const next=arrived?wave:idle,old=arrived?idle:wave;
      next.reset().play();old.crossFadeTo(next,.45,false);
    }
    mixer.update(Math.min(.07,Math.max(0,time-(previous??time))));previous=time;
  };
}
