import * as T from 'three';
import {pierRumble} from './audio.js';

export const twinFilmRate=.65;
export const riseSeconds=5;
export const rightRiseStart=riseSeconds+1.1;
export const towersReady=rightRiseStart+riseSeconds;
const riseDepth=22;

export function pierRune(value){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d');
  ctx.strokeStyle='#e4ceaa';ctx.lineWidth=2;ctx.beginPath();ctx.arc(64,64,48,0,2*Math.PI);ctx.stroke();
  ctx.fillStyle='#fff0cb';ctx.font='300 54px "Segoe UI",sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(value,64,63);
  const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
  const rune=new T.Sprite(new T.SpriteMaterial({map:texture,transparent:true,depthWrite:false}));
  rune.scale.setScalar(1.55);return rune;
}

export function makePierRise(scene,structure,towers,z){
  structure.visible=false;
  const shared=structure.children.filter(node=>!towers.includes(node));
  const origin=new T.Vector3();
  const count=384,pos=new Float32Array(count*3),colors=new Float32Array(count*3);
  const gold=new T.Color('#ffe4a1').multiplyScalar(1.65),blue=new T.Color('#afdfff').multiplyScalar(1.5);
  for(let i=0;i<count;i++)(i%3?gold:blue).toArray(colors,3*i);
  const geometry=new T.BufferGeometry();
  const vertices=new T.BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position',vertices);geometry.setAttribute('color',new T.BufferAttribute(colors,3));
  const stream=new T.Points(geometry,new T.PointsMaterial({vertexColors:true,size:.075,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  stream.visible=false;stream.frustumCulled=false;scene.add(stream);
  const ringGeometry=new T.RingGeometry(.94,1,80);
  const rings=[-7,7].map(x=>{
    const ring=new T.Mesh(ringGeometry,new T.MeshBasicMaterial({color:gold,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending}));
    ring.position.set(x,3.97,z);ring.rotation.x=-Math.PI/2;ring.visible=false;scene.add(ring);return ring;
  });
  let elapsed=0, running=false, settled=false, shake=0, anchors=null;
  const lit=towers.map(tower=>tower.getObjectByName('PierRune'));
  return {
    top(index){return towers[index].position.y+4;},
    get settled(){return settled;},
    get elapsed(){return elapsed;},
    get shake(){return shake;},
    unlock(instant=false, sources){
      if(running||settled)return;
      structure.visible=true;
      if(instant){settled=true;return;}
      anchors=sources;
      running=true;
      shared.forEach(node=>node.visible=false);
      towers.forEach((tower,i)=>{tower.position.y=-riseDepth;tower.visible=i===0;lit[i].material.opacity=.15;});
      pierRumble(riseSeconds/twinFilmRate);
    },
    tick(dt){
      if(!running)return;
      const last=elapsed;
      elapsed+=dt;
      if(last<rightRiseStart && elapsed>=rightRiseStart)pierRumble(riseSeconds/twinFilmRate);
      const side=elapsed<rightRiseStart?0:1;
      towers.forEach((tower,i)=>{
        const age=elapsed-i*rightRiseStart;
        tower.visible=age>=0;
        tower.position.y=-riseDepth*(1-T.MathUtils.smoothstep(age,0,riseSeconds));
        lit[i].material.opacity=age>=riseSeconds?1:.15;
        const wave=T.MathUtils.clamp((age-riseSeconds)/.45,0,1);
        const ring=rings[i];ring.visible=wave>0&&wave<1;
        ring.scale.setScalar(.75+4.1*wave);ring.material.opacity=.85*(1-wave);
      });
      stream.visible=elapsed<riseSeconds || (elapsed>=rightRiseStart && elapsed<towersReady);
      if(stream.visible){
        anchors[side].getWorldPosition(origin);
        const endX=side?7:-7,endY=towers[side].position.y+lit[side].position.y;
        stream.material.color.copy(side?blue:gold);
        for(let i=0;i<count;i++){
          const u=(i/count+elapsed*1.65)%1, angle=i*2.4+elapsed*8, r=.18*Math.sin(Math.PI*u);
          vertices.setXYZ(i,T.MathUtils.lerp(origin.x,endX,u)+r*Math.cos(angle),
            T.MathUtils.lerp(origin.y,endY,u)+Math.sin(Math.PI*u)*2+r*Math.sin(angle),T.MathUtils.lerp(origin.z,z,u));
        }
        vertices.needsUpdate=true;
      }
      shake=stream.visible?.036*Math.sin(elapsed*16)+.014*Math.sin(elapsed*29):0;
      if(elapsed>=towersReady)shared.forEach(node=>node.visible=true);
      if(elapsed>=towersReady+2.9){settled=true;running=false;}
    }
  };
}
