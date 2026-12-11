import * as T from 'three';

function glyph(text, ink, height, scope){
  const canvas=document.createElement('canvas');
  canvas.width=256;canvas.height=160;
  const ctx=canvas.getContext('2d');
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 102px Georgia, serif';
  ctx.shadowColor=ink;ctx.shadowBlur=12;ctx.strokeStyle='#162f49';ctx.lineWidth=8;
  ctx.strokeText(text,128,83);ctx.fillStyle=ink;ctx.fillText(text,128,83);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  const material=new T.SpriteMaterial({map,transparent:true,depthWrite:false,toneMapped:false});
  scope.own(map);scope.own(material);
  const sprite=new T.Sprite(material);sprite.scale.set(height*1.6,height,1);return sprite;
}

export function makeResonanceAxis(scene,mark,{mesh,glow,stoneShape,stone,scope},center,radius){
  const z=-16,unit=1.75,span=unit*radius,railZ=z+.85;
  const root=new T.Group();root.name='ResonanceAxis';scene.add(root);
  const rock=stone.clone();rock.color.set('#55747b');
  const overlay={polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2};
  const gold=glow('#ffd377',1.85);
  const crystal=new T.Group();crystal.name='ResonanceSapphire';root.add(crystal);
  const outline=[new T.Vector2(0,-1.13),new T.Vector2(.83,-.07),new T.Vector2(.82,.29),new T.Vector2(.48,.78),new T.Vector2(0,.87)];
  const facets=new T.LatheGeometry(outline,8).toNonIndexed();
  facets.computeVertexNormals();
  const faceColors=new Float32Array(facets.attributes.position.count*3);
  const blues=['#177de3','#53c9ff','#3759d5','#60e2ff'];
  for(let i=0;i<faceColors.length/3;i++){
    new T.Color(blues[(Math.floor(i/3)*3+Math.floor(i/18))%4]).toArray(faceColors,i*3);
  }
  facets.setAttribute('color',new T.BufferAttribute(faceColors,3));
  mesh(crystal,facets,new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.23,metalness:.28,emissive:'#186ce0',emissiveIntensity:.65}));
  const edges=new T.LineSegments(new T.EdgesGeometry(facets,16),new T.LineBasicMaterial({color:'#80edff',transparent:true,opacity:.67}));
  crystal.add(edges);crystal.position.set(0,2,z);
  const auraCanvas=document.createElement('canvas');auraCanvas.width=auraCanvas.height=128;
  const paint=auraCanvas.getContext('2d'),fade=paint.createRadialGradient(64,64,0,64,64,64);
  fade.addColorStop(0,'#6defffad');fade.addColorStop(.40,'#399aff52');fade.addColorStop(1,'#1675ff00');
  paint.fillStyle=fade;paint.fillRect(0,0,128,128);
  const auraMap=new T.CanvasTexture(auraCanvas),auraMat=new T.SpriteMaterial({map:auraMap,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  scope.own(auraMap);scope.own(auraMat);
  const aura=new T.Sprite(auraMat);aura.scale.setScalar(4.2);crystal.add(aura);
  const beam=mesh(root,new T.CylinderGeometry(.055,.13,1,8),glow('#9cecff',3));
  beam.visible=false;
  const direction=new T.Vector3(),origin=new T.Vector3();
  function shoot(pos,k){
    beam.visible=k>0&&k<1;
    if(!beam.visible)return;
    origin.copy(crystal.position);direction.copy(pos);direction.y+=.65;direction.sub(origin);
    binding.position.copy(origin).addScaledVector(direction,k);
    beam.position.lerpVectors(origin,binding.position,.5);
    beam.scale.y=direction.length()*k;beam.quaternion.setFromUnitVectors(T.Object3D.DEFAULT_UP,direction.normalize());
    binding.material.rotation=(1-k)*Math.PI;
    ribbons.visible=k>.83;
  }
  const halo=mesh(root,new T.TorusGeometry(1.12,.019,6,72),gold,0,1.58,z);halo.rotation.x=1.24;
  const magic=new T.Group();root.add(magic);
  const four=glyph('4','#ffe295',1.95,scope);four.position.set(0,4,z);magic.add(four);
  const binding=glyph('X','#abedff',1.75,scope);binding.name='CatBinding';magic.add(binding);
  const ribbons=new T.Group();root.add(ribbons);
  for(const side of [-1,1]){
    mesh(ribbons,new T.TorusGeometry(.77,.027,6,48),glow('#68cdff',2)).rotation.set(.4,side*.76,side*.5);
  }
  const bars=[-1.25,span+1.1].map(x=>mesh(magic,new T.CylinderGeometry(.052,.052,1.67,10),gold,x,4,z));
  const minus=glyph('−','#fff0b2',1.45,scope),limit=glyph('≤ 5','#ffe295',1.55,scope);
  magic.add(minus,limit);minus.position.set(span*.50,4,z);limit.position.set(span+2.82,4,z);
  const track=new T.Group();root.add(track);
  const segments=[],tips=[],outside=new T.Group();track.add(outside);
  const labelAt=n=>new T.Vector3((n-center)*unit,.7,railZ+.74);
  for(let n=center-radius-1;n<=center+radius+1;n++){
    const x=(n-center)*unit;
    const slab=mesh(root,stoneShape(unit*.86,2.9,.6,.09),rock,x,-.562,z);
    slab.castShadow=true;
    mark(String(n),labelAt(n),'tick',Math.abs(n-center)===radius?'#ffe398':'#e4ffff');
    if(n===center)continue;
    const side=Math.sign(n-center),step=Math.abs(n-center),outer=step>radius;
    const mat=glow(outer?'#90aeb2':'#77cee8',1.05),parent=outer?outside:track;
    Object.assign(mat,overlay);
    const line=mesh(parent,new T.BoxGeometry(unit,.08,.12),mat,x-side*unit/2,.22,railZ);
    const tick=mesh(parent,new T.CylinderGeometry(.052,.075,.39,8),mat,x,.36,railZ);
    const gem=mesh(parent,new T.OctahedronGeometry(step===radius?.18:.095),mat,x,.62,railZ);
    if(!outer)segments.push({line,tick,gem,mat,x,side,step,lit:false,heat:0});
    if(step===radius)tips.push(gem);
  }
  const ring=mesh(root,new T.TorusGeometry(span,.032,6,100),glow('#d7c587',1.2),0,.12,z);
  ring.rotation.x=Math.PI/2;
  Object.assign(ring.material,overlay);
  const fragments=new T.Group();magic.add(fragments);fragments.visible=false;
  const shardShape=new T.OctahedronGeometry(.09),shardInk=glow('#92e5ff',2.4);
  for(let i=0;i<14;i++)mesh(fragments,shardShape,shardInk);
  function shatter(from,t){
    fragments.visible=t>=0&&t<.78;
    if(!fragments.visible)return;
    fragments.position.copy(from);
    fragments.children.forEach((shard,i)=>{
      const h=(i%7-3)*.16,side=i<7?1:-1;
      shard.position.set(side*h*(1+2.8*t),h*(1+2*t)+t*(.9+(i%3)*.2)-2.6*t*t,(i%3-1)*t);
      shard.rotation.z=side*(.7+t*4);shard.scale.setScalar(1-t/.78);
    });
  }
  const ends=[glyph('-1','#ffe492',1.65,scope),glyph('9','#ffe492',1.65,scope)];
  magic.add(...ends);
  let restored=false,flash=0;
  function reveal(k){
    track.visible=k>0;
    for(const s of segments){
      const fraction=T.MathUtils.clamp(k*radius-s.step+1,0,1);
      s.line.scale.x=Math.max(.001,fraction);s.line.visible=fraction>0;
      s.line.position.x=s.x-s.side*unit*(1-fraction*.5);
      s.tick.visible=s.gem.visible=fraction>.96;
    }
  }
  function light(side,step){
    const s=segments.find(s=>s.side===side&&s.step===step);
    if(s){s.lit=true;s.heat=1;}
  }
  function bind(pos,facingX=pos.x,y=pos.y+1.6){
    ribbons.position.copy(pos);ribbons.position.y+=.55;
    binding.position.set(facingX,y,pos.z+.12);
  }
  function setRestored(value){
    restored=value;crystal.visible=halo.visible=!value;ring.visible=outside.visible=value;
    if(value)for(const s of segments)s.lit=true;
  }
  function equation(visible){
    for(const o of [...bars,minus,limit])o.visible=visible;
  }
  function captive(visible){
    binding.visible=ribbons.visible=visible;beam.visible=false;
    binding.material.rotation=0;binding.material.color.set('#ffffff');ribbons.scale.setScalar(1);
  }
  function surge(t){
    binding.material.rotation=.36*Math.sin(t*29);
    binding.material.color.set('#ffaaec');
    ribbons.scale.setScalar(1+.22*Math.abs(Math.sin(t*21)));
  }
  function endpoints(from,k){
    ends.forEach((o,i)=>{
      o.visible=k>=0&&k<1;
      if(!o.visible)return;
      o.position.lerpVectors(from,labelAt(center+(i?radius:-radius)),k);
      o.position.y+=1.7*4*k*(1-k);
    });
  }
  function animate(time){
    crystal.rotation.y=time*.64;crystal.position.y=2+.14*Math.sin(time*2);
    crystal.scale.setScalar(1.28+flash*.38);aura.material.opacity=.78+.18*Math.sin(time*2.4);halo.rotation.z=time*.6;
    ribbons.rotation.y=time*1.4;
    for(const s of segments){
      s.mat.color.set(s.lit?'#ffda83':'#77cee8').multiplyScalar((s.lit?1.9:1.05)+s.heat*2.6);
    }
    tips.forEach(t=>t.rotation.y=time);
  }
  function update(dt){flash=Math.max(0,flash-dt*1.25);for(const s of segments)s.heat=Math.max(0,s.heat-dt*2.2);}
  reveal(0);setRestored(false);equation(false);captive(false);ends.forEach(o=>o.visible=false);
  return {z,unit,span,railZ,bars,binding,reveal,light,bind,shoot,equation,captive,surge,shatter,endpoints,setRestored,animate,update,
    get restored(){return restored;},flash(){flash=1;},showSymbols(show){magic.visible=show;},
    supports(x,depth){return Math.abs(x)<=span+unit*1.49&&Math.abs(depth-z)<1.31;}
  };
}
