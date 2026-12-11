import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeCurvedRoof } from './buildingExterior';
import { paintedMaterial, paintedRandom, type PaintedSurface } from './stylizedTextures';
import type { CityPlan } from './cityPlanner';

export function buildCityStreets(scene: T.Scene, plan: CityPlan) {
  const root=new T.Group(); root.name='光域门户镇 · 街道与台地'; scene.add(root);
  const mats=new Map<string,T.MeshStandardMaterial>();
  const random=paintedRandom(7392);
  const staticPieces=new Set<T.Mesh>();
  const obstructions:{x:number;z:number;r:number}[]=[];
  function material(color:string, surface:PaintedSurface='stone', glow=0) {
    const key=surface+color+glow;
    if(!mats.has(key))mats.set(key,paintedMaterial(surface,{color,emissive:color,emissiveIntensity:glow,
      bumpScale:surface==='timber'?.019:.026}));
    return mats.get(key)!;
  }
  function mesh(parent:T.Group,g:T.BufferGeometry,color:string,x:number,y:number,z:number,
      _palette?:T.Group,glow=0,_layer?:number,surface:PaintedSurface='stone') {
    const piece=new T.Mesh(g,material(color,surface,glow));
    piece.position.set(x,y,z);piece.castShadow=piece.receiveShadow=true;parent.add(piece);staticPieces.add(piece);
    return piece;
  }
  function block(parent:T.Group,color:string,x:number,y:number,z:number,w:number,h:number,d:number,surface:PaintedSurface='timber'){
    return mesh(parent,new T.BoxGeometry(w,h,d),color,x,y,z,undefined,0,0,surface);
  }
  function cylinder(parent:T.Group,color:string,x:number,y:number,z:number,r:number,r2:number,h:number,n=8){
    return mesh(parent,new T.CylinderGeometry(r,r2,h,n),color,x,y,z);
  }
  function at(x:number,z:number,y=plan.ground(x,z)){
    const g=new T.Group();g.position.set(x,y,z);root.add(g);return g;
  }
  function rod(parent:T.Group,a:T.Vector3,b:T.Vector3,r:number,color:string,surface:PaintedSurface='timber'){
    const delta=b.clone().sub(a), mid=a.clone().lerp(b,.5);
    const m=mesh(parent,new T.CylinderGeometry(r,r,delta.length(),6),color,mid.x,mid.y,mid.z,undefined,0,0,surface);
    m.quaternion.setFromUnitVectors(T.Object3D.DEFAULT_UP,delta.normalize());return m;
  }
  const paving=['#e2d4b5','#cfc5ad','#d5c7b4','#ebe0c4','#c9c6b0'];
  function tile(points:T.Vector3[],color:string,surface:PaintedSurface,drape=false) {
    const g=new T.BufferGeometry();
    const subdivisions=drape?4:1;
    const positions:number[]=[],uv:number[]=[],indices:number[]=[];
    const sample=new T.Vector3();
    const normal=points[1].clone().sub(points[0]).cross(points[3].clone().sub(points[0]));
    for(let j=0;j<=subdivisions;j++)for(let i=0;i<=subdivisions;i++){
      const u=i/subdivisions,v=j/subdivisions;
      sample.copy(points[0]).lerp(points[1],u).lerp(points[3].clone().lerp(points[2],u),v);
      if(drape)sample.y=plan.ground(sample.x,sample.z)+.075;
      positions.push(sample.x,sample.y,sample.z);uv.push(u,v);
      if(i===subdivisions||j===subdivisions)continue;
      const a=j*(subdivisions+1)+i,b=a+1,c=a+subdivisions+1,d=c+1;
      indices.push(...(normal.y>0?[a,b,c,b,d,c]:[a,c,b,b,c,d]));
    }
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(indices);g.computeVertexNormals();
    mesh(root,g,color,0,0,0,undefined,0,0,surface).castShadow=false;
  }
  plan.roads.forEach(route=>{
    const {samples,width}=route;
    const columns=route.kind==='stair'?3:4;
    for(let i=1;i<samples.length;i++){
      const a=samples[i-1],b=samples[i],t=(a.at+b.at)/2;
      const bridge=route===plan.bridge.road&&t>=plan.bridge.from&&t<=plan.bridge.to;
      if(route===plan.entry&&Math.hypot((a.x-plan.market.x)/1.29,(a.z-plan.market.z)/1.12)<6.4)continue;
      if(route===plan.lower&&a.at<.16)continue;
      const point=(p:typeof a,right:number,forward:number,lift:number)=>{
        const x=p.x+right*p.tz+forward*p.tx,z=p.z-right*p.tx+forward*p.tz;
        return new T.Vector3(x,bridge?p.y+lift:plan.ground(x,z)+lift,z);
      };
      for(let col=0;col<(bridge?1:columns);col++){
        const span=width/(bridge?1:columns), from=-width/2+col*span+.035,to=from+span-.069;
        tile([point(a,from,.017,.063),point(b,from,-.017,.063),point(b,to,-.017,.063),point(a,to,.017,.063)],
          bridge?(i%2?'#ab754e':'#c69864'):paving[(i*3+col)%paving.length],bridge?'timber':'marble',!bridge);
      }
      if(bridge) {
        const z0=point(a,-width/2,0,.01),z1=point(b,-width/2,0,.01);
        const v0=point(a,width/2,0,.01),v1=point(b,width/2,0,.01);
        rod(root,z0,z1,.08,'#80553c');rod(root,v0,v1,.08,'#80553c');
        z0.y+=.76;z1.y+=.76;v0.y+=.76;v1.y+=.76;
        rod(root,z0,z1,.047,'#bd9666');rod(root,v0,v1,.047,'#bd9666');
        if(i%3===0)for(const beam of [z0,v0]){
          const bottom=plan.vertexHeight(Math.round(beam.x),Math.round(beam.z))-.14;
          block(root,'#865f49',beam.x,(beam.y+bottom)/2,beam.z,.17,beam.y-bottom+.22,.18);
        }
      } else if(route.kind==='stair'&&i%3===0){
        const tread=point(a,0,0,.065);
        const m=block(root,'#b8aa92',tread.x,tread.y,tread.z,width-.06,.11,.145,'marble');
        m.rotation.y=Math.atan2(a.tx,a.tz);m.castShadow=false;
      }
    }
  });
  function approach(a:T.Vector3,b:T.Vector3,width=1.62){
    const distance=a.distanceTo(b), n=Math.max(2,Math.ceil(distance/.53));
    const along=b.clone().sub(a).normalize();
    for(let i=0;i<n;i++){
      const sample=(u:number,v:number)=>{
        const p=a.clone().lerp(b,u);p.x+=along.z*v;p.z-=along.x*v;p.y=plan.ground(p.x,p.z)+.065;return p;
      };
      tile([sample((i+.035)/n,-width/2),sample((i+.965)/n,-width/2),
        sample((i+.965)/n,width/2),sample((i+.035)/n,width/2)],paving[i%5],'marble',true);
    }
  }
  plan.lots.forEach(lot=>{
    const [street,,entrance]=plan.connector(lot);
    const a=street.clone().lerp(entrance,.56);
    approach(a,entrance,1.68);
  });
  approach(plan.districtPoint(plan.ridge,.17),plan.gate.clone().add(new T.Vector3(0,0,2.55)),2.1);

  const homes:Record<string,[string,string,string]> = {
    bakery:['#edc695','#9a5249','#c37a58'],clock:['#d9caae','#587487','#7292a2'],
    balcony:['#e6d5ad','#75658d','#9886a9'],florist:['#ece0bb','#63816e','#7a9a7d'],
    tea:['#ddc396','#95724b','#b58b60'],cottage:['#e8d1b0','#76737c','#9992a0'],
    weaver:['#e7c4ad','#926357','#be8877'],apothecary:['#d5d5ae','#5c786b','#88a083']
  };
  for(const lot of plan.lots){
    const palette=homes[lot.id];if(!palette)continue;
    const [plaster,roof,tileColor]=palette,[w,d,h]=lot.size;
    const house=at(...lot.center,lot.elevation);house.name=lot.id;house.rotation.y=lot.facing;
    const timber='#6a4938', foundation='#c0aa93';
    // A masonry plinth reaches the terrain even where a plot sits across a contour.
    block(house,foundation,0,-.27,0,w+.13,.63,d+.13,'stone');
    block(house,plaster,0,h*.5,0,w,h,d,'plaster');
    for(const x of [-1,1])for(const z of [-1,1])block(house,timber,x*(w/2-.04),h/2,z*(d/2-.015),.23,h+.067,.25);
    for(const z of [-1,1]){
      block(house,timber,0,h-.17,z*d/2,w+.11,.18,.18);
      block(house,timber,0,h*.44,z*d/2,w+.04,.12,.14);
    }
    for(const side of [-1,1]){
      const x=side*w*.31;
      for(const y of (h>3.8?[1.38,h-.96]:[1.5])){
        block(house,timber,x,y,d/2+.105,.83,.90,.15);
        mesh(house,new T.BoxGeometry(.64,.68,.027),'#f7c981',x,y,d/2+.19,undefined,.55,0,'glaze');
        block(house,timber,x,y,d/2+.218,.07,.70,.043);
        block(house,timber,x,y-.47,d/2+.18,1.0,.12,.29);
      }
      block(house,timber,side*w*.38,h*.69,d/2+.126,.98,.109,.10).rotation.z=side*.55;
    }
    block(house,timber,0,.85,d/2+.12,1.01,1.65,.21);
    block(house,'#967151',0,.86,d/2+.24,.82,1.5,.055);
    mesh(house,new T.OctahedronGeometry(.073),'#ffcf7d',.27,.91,d/2+.32,undefined,.23,0,'brass');
    const crown=new T.Group();house.add(crown);
    makeCurvedRoof(crown,w/2,d/2,h,{color:roof,tile:tileColor,rise:lot.id==='clock'?1.65:.82+random()*.37,tip:.18+random()*.22},{mesh});
    if(lot.id==='balcony'){
      block(house,'#a3704a',0,2.4,d/2+.39,w*.73,.17,.79);
      for(let i=0;i<8;i++)block(house,'#845642',w*(-.325+i*.093),2.76,d/2+.72,.074,.68,.076);
      block(house,'#987050',0,3.11,d/2+.72,w*.74,.14,.13);
    }
    if(lot.id==='clock'){
      const dial=cylinder(house,'#f7e3b7',0,h-.85,d/2+.19,.50,.50,.093,20);dial.rotation.x=Math.PI/2;
      block(house,'#785039',0,h-.68,d/2+.259,.065,.37,.055);
      block(house,'#785039',.12,h-.88,d/2+.266,.29,.059,.059).rotation.z=.29;
      for(let i=0;i<12;i++){const a=i*Math.PI/6;mesh(house,new T.OctahedronGeometry(.043),'#916344',
        .4*Math.sin(a),h-.85+.4*Math.cos(a),d/2+.257);}
    }
    if(lot.id==='bakery'||lot.id==='tea'){
      block(house,'#a97f65',w*.27,h+.28,-d*.28,.62,1.40,.61,'stone');
      block(house,'#d4ae89',w*.27,h+1,-d*.28,.77,.16,.74,'stone');
    }
  }

  function lamp(x:number,z:number){
    const p=at(x,z);
    block(p,'#74513e',0,1.1,0,.118,2.2,.13);
    block(p,'#9b6d47',.27,2.12,0,.61,.12,.15);
    mesh(p,new T.CylinderGeometry(.15,.19,.29,6),'#ffd48a',.49,1.90,0,undefined,.95,0,'glaze');
    cylinder(p,'#ad7e4e',.49,2.08,0,.07,.19,.13,6);
    cylinder(p,'#ad7e4e',.49,1.73,0,.15,.08,.08,6);
  }
  for(const route of [plan.lower,plan.main,plan.ridge,plan.entry]){
    for(let i=3;i<route.samples.length;i+=10){
      const p=plan.districtPoint(route,route.samples[i].at,(route.width/2+.54)*(i%4===1?1:-1));
      if(!plan.occupied(p.x,p.z,.49))lamp(p.x,p.z);
    }
  }
  for(const route of [plan.lower,plan.upper]){
    for(let i=5;i<route.samples.length-5;i+=2){
      const a=route.samples[i-2],b=route.samples[i];
      if(route===plan.upper&&b.at>plan.bridge.from-.045&&a.at<plan.bridge.to+.05)continue;
      for(const side of [-1,1]){
        const offset=side*(route.width/2+.29);
        const p=plan.districtPoint(route,a.at,offset),q=plan.districtPoint(route,b.at,offset);
        if(plan.occupied(p.x,p.z,.4)||plan.occupied(q.x,q.z,.4))continue;
        const base=Math.min(p.y,q.y)-.25, d=p.distanceTo(q), h=Math.max(p.y,q.y)-base+.36;
        const m=block(root,'#bba892',(p.x+q.x)/2,base+h/2,(p.z+q.z)/2,.30,h,d-.023,'stone');
        m.rotation.y=Math.atan2(q.x-p.x,q.z-p.z);
      }
    }
  }

  // Low masonry scarp walls follow the slope where the workshop shelf meets the market.
  // Skip street openings so retaining work never lands across a playable connection.
  for(const tier of [plan.terraces[1],plan.terraces[2]]){
    const height=tier.y;
    for(let x=tier.x-tier.w+1.8;x<tier.x+tier.w-1.8;x+=1.86){
      let front=tier.z+tier.d-1.5;
      const limit=front+5.3;
      while(front<limit&&plan.ground(x,front)>height-.34)front+=.31;
      if(front>=limit||plan.onRoad(x,front,1.7)||plan.occupied(x,front,.51))continue;
      const base=plan.ground(x,front+.52)-.37;
      const top=height+.15, rise=top-base;
      if(rise<.52||rise>3.8)continue;
      block(root,'#a8977b',x,base+rise/2,front,1.91,rise,.57,'stone');
      block(root,'#cdb999',x,top-.045,front+.018,1.93,.14,.69,'marble');
      if((Math.floor((x-tier.x)/1.86)&3)===0)
        block(root,'#baa487',x,base+rise/2,front+.30,.30,rise+.089,.33,'stone');
    }
  }

  // The road-side rails and the summit lookout leave the door approaches open.
  for(const lot of plan.lots.filter(l=>l.id==='balcony'||l.id==='weaver'||l.id==='florist')){
    const p=lot.entrance.clone(),turn=lot.facing;
    const x=p.x-Math.cos(turn)*(lot.size[0]/2+.76),z=p.z+Math.sin(turn)*(lot.size[0]/2+.76);
    if(plan.onRoad(x,z,.42)||plan.occupied(x,z,.22))continue;
    const fence=at(x,z);fence.rotation.y=turn;
    for(const i of [-1,0,1])block(fence,'#8b6349',0,.43,i*.83,.122,.86,.132);
    for(const y of [.36,.67])block(fence,'#a37450',0,y,0,.11,.09,1.78);
  }

  const market=plan.market;
  const stalls=[
    {x:market.x-7.2,z:market.z+3.3,color:'#a96d88',id:'crystal',yaw:1.0},
    {x:market.x+6.65,z:market.z+3.85,color:'#c08452',id:'fruit',yaw:-1.0},
    {x:market.x-6.4,z:market.z-4.6,color:'#779d91',id:'windmill',yaw:2.15}
  ];
  const rotors:T.Group[]=[];
  for(const stall of stalls){
    const p=at(stall.x,stall.z);p.rotation.y=stall.yaw;p.name=stall.id+' market stall';
    obstructions.push({x:stall.x,z:stall.z,r:1.45});
    for(const x of [-1.36,1.36])for(const z of [-.61,.61])block(p,'#895e43',x,1.22,z,.14,2.44,.14);
    block(p,'#bc8b56',0,.86,.22,2.74,.15,1.07);
    block(p,'#8e6444',0,.46,.26,2.54,.70,.68);
    for(let i=0;i<11;i++){
      const stripe=i%2?stall.color:'#f3dcb2';
      block(p,stripe,(i-5)*.277,2.46,0,.279,.066,1.82,'cloth').rotation.x=.16;
      const hem=mesh(p,new T.CylinderGeometry(.136,.136,.047,12,1,false,0,Math.PI),stripe,
        (i-5)*.277,2.30,.89,undefined,0,0,'cloth');
      hem.rotation.set(Math.PI/2,0,Math.PI/2);
    }
    for(let i=0;i<7;i++){
      const x=(i-3)*.315,z=-.13+(i%2)*.35;
      if(stall.id==='crystal') mesh(p,new T.OctahedronGeometry(i%2?.15:.2),i%2?'#f2bb8f':'#b6c8fb',
        x,1.20,z,undefined,.64,0,'glaze');
      if(stall.id==='fruit'){
        cylinder(p,'#b98655',x,1.00,z,.15,.11,.108,7);
        mesh(p,new T.IcosahedronGeometry(.112,0),i%3?'#edab5d':'#b37685',x,1.10,z,undefined,.05,0,'glaze');
      }
      if(stall.id==='windmill'&&i%2===0){
        block(p,'#b78a58',x,1.25,z,.044,.59,.05);
        const rotor=new T.Group();rotor.position.set(x,1.53,z+.033);p.add(rotor);rotors.push(rotor);
        for(let j=0;j<4;j++){
          const leaf=block(rotor,i%4?'#e19669':'#9db1cb',0,0,0,.165,.33,.041,'cloth');
          const a=j*Math.PI/2;leaf.rotation.z=a;leaf.position.set(-Math.sin(a)*.166,Math.cos(a)*.166,0);
          staticPieces.delete(leaf);
        }
      }
    }
  }

  for(const lot of plan.lots.filter((_,i)=>i%2===0)){
    const turn=lot.facing, x=lot.entrance.x+Math.cos(turn)*(lot.size[0]/2+.67);
    const z=lot.entrance.z-Math.sin(turn)*(lot.size[0]/2+.67);
    if(plan.onRoad(x,z,.74)||plan.occupied(x,z,.24))continue;
    const p=at(x,z);p.rotation.y=turn;
    block(p,'#b7a18a',0,.19,0,1.48,.39,.65,'stone');
    for(let i=0;i<9;i++){
      const x=(i-4)*.153,z=(random()-.5)*.48,y=.44+random()*.28;
      mesh(p,new T.IcosahedronGeometry(.11,0),i%3?'#bc6681':'#e9af6b',x,y,z,undefined,.05,0,'glaze');
      block(p,'#789063',x,.45,z,.051,.23,.063,'timber');
    }
    obstructions.push({x,z,r:.54});
  }
  for(const side of [-1,1]){
    const x=market.x+side*7.3,z=market.z-.68,p=at(x,z);
    p.rotation.y=side*.61;
    block(p,'#b28457',0,.37,0,1.8,.15,.469);
    block(p,'#9b6b48',0,.73,-.195,1.8,.35,.113);
    for(const sign of [-1,1])block(p,'#7b5541',sign*.68,.18,0,.15,.36,.41);
    obstructions.push({x,z,r:.67});
  }

  function arch(p:T.Group,r:number,apex:number,color:string) {
    const outer=r+.27;
    const shape=new T.Shape();
    for(let i=0;i<=26;i++){
      const angle=i*Math.PI/26;
      const x=outer*Math.cos(angle),y=apex-r+outer*Math.sin(angle);
      if(i===0)shape.moveTo(x,y);else shape.lineTo(x,y);
    }
    for(let i=26;i>=0;i--){
      const angle=i*Math.PI/26;shape.lineTo(r*Math.cos(angle),apex-r+r*Math.sin(angle));
    }
    shape.closePath();
    mesh(p,new T.ExtrudeGeometry(shape,{depth:.37,bevelEnabled:true,bevelThickness:.025,bevelSize:.037,bevelSegments:1}),
      color,0,0,-.185);
    for(const side of [-1,1]){
      block(p,color,side*(r+.135),(apex-r)*.5,0,.32,apex-r,.43,'stone');
      block(p,'#c7ad8d',side*(r+.135),.12,0,.57,.24,.59,'stone');
    }
  }
  const archPoint=plan.districtPoint(plan.lower,.42);
  const entryArch=at(archPoint.x,archPoint.z);
  const tangent=plan.lower.curve.getTangentAt(.42);
  entryArch.rotation.y=Math.atan2(tangent.x,tangent.z);
  arch(entryArch,plan.lower.width/2+.38,4.63,'#b8aa91');
  for(const side of [-1,1]){
    const path=new T.CatmullRomCurve3(Array.from({length:9},(_,i)=>{
      const angle=(side===1?i:16-i)*Math.PI/18;
      return new T.Vector3(2.77*Math.cos(angle),2.07+2.75*Math.sin(angle),.28);
    }));
    mesh(entryArch,new T.TubeGeometry(path,30,.029,6),'#60804a',0,0,0,undefined,0,0,'timber');
    for(let i=0;i<20;i++){
      const p=path.getPoint(i/20);
      const leaf=mesh(entryArch,new T.IcosahedronGeometry(.154,0),i%4===0?'#e0a491':'#8a9b5d',p.x,p.y,p.z+.041);
      leaf.scale.set(i%2?1.3:.75,.7,.27);
    }
  }
  const gate=at(plan.gate.x,plan.gate.z,plan.gate.y);
  gate.name='光域星门传送祭坛';
  const gold='#d6ac69';
  for(let i=0;i<3;i++)cylinder(gate,i%2?'#e7d5ac':'#c3b298',0,.1+i*.17,0,2.32-i*.29,2.42-i*.29,.19,12);
  const portal=new T.Group();portal.position.y=.44;gate.add(portal);
  arch(portal,1.32,3.75,'#d5c4a3');
  const rim=mesh(portal,new T.TorusGeometry(1.21,.068,9,64),gold,0,2.02,.22,undefined,.48,0,'brass');
  const lens=new T.Mesh(new T.CircleGeometry(1.175,64),new T.MeshBasicMaterial({
    color:'#9fcde4',transparent:true,opacity:.25,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending}));
  lens.position.copy(rim.position).add(new T.Vector3(0,0,.014));portal.add(lens);
  const star=mesh(portal,new T.OctahedronGeometry(.43),'#fff0b0',0,2.05,.25,undefined,.9,0,'brass');
  staticPieces.delete(star);
  for(const x of [-1.84,1.84]){
    cylinder(gate,'#d9c7a3',x,.88,.12,.17,.31,1.38,6);
    mesh(gate,new T.OctahedronGeometry(.21),'#b0cfeb',x,1.69,.12,undefined,.72,0,'glaze');
  }
  block(gate,'#beaa8d',0,-.2,0,4.1,.45,3.19,'stone');

  const strands:T.Group[][]=[];
  for(const route of [plan.entry,plan.main,plan.ridge]){
    for(const t of (route===plan.main?[.19,.49,.80]:route===plan.entry?[.105]:[.45])){
      const ropeClearance=route===plan.main?5.5:4.3;
      function anchor(side:number){
        const p=plan.districtPoint(route,t,side*(route.width/2+1.14));
        const lot=plan.lots.find(lot=>lot.size[2]>=3.45&&lot.entrance.distanceToSquared(p)<2.12**2);
        if(lot){
          return lot.entrance.clone().add(new T.Vector3(Math.sin(lot.facing)*.19,
            lot.size[2]-.13,Math.cos(lot.facing)*.19));
        }
        block(root,'#916546',p.x,p.y+ropeClearance/2,p.z,.13,ropeClearance,.14);
        obstructions.push({x:p.x,z:p.z,r:.11});
        p.y+=ropeClearance;
        return p;
      }
      const a=anchor(1),b=anchor(-1);
      const middle=a.clone().lerp(b,.5);middle.y-=.65;
      const curve=new T.CatmullRomCurve3([a,middle,b]);
      const wire=mesh(root,new T.TubeGeometry(curve,24,.017,4),'#79563b',0,0,0);
      wire.castShadow=false;
      const flags=Array.from({length:10},(_,i)=>{
        const p=curve.getPoint((i+.6)/10.4),g=at(p.x,p.z,p.y);
        g.rotation.y=Math.atan2(b.x-a.x,b.z-a.z)-Math.PI/2;
        const flag=new T.Shape();flag.moveTo(-.182,0);flag.lineTo(0,-.405);flag.lineTo(.182,0);flag.closePath();
        const f=mesh(g,new T.ShapeGeometry(flag),['#ca786d','#799eb3','#d6b163','#927da9'][i%4],0,0,0,undefined,.05,0,'cloth');
        (f.material as T.Material).side=T.DoubleSide;staticPieces.delete(f);
        const emblem=mesh(g,new T.CircleGeometry(.052,4),'#f3dfa1',0,-.126,.008,undefined,.3,0,'glaze');
        staticPieces.delete(emblem);
        if(i%3===0){
          const lantern=mesh(g,new T.OctahedronGeometry(.092),'#ffd387',.23,-.13,0,undefined,1.1,0,'glaze');
          staticPieces.delete(lantern);
        }
        return g;
      });
      strands.push(flags);
    }
  }

  const batches=new Map<T.Material,{parts:T.BufferGeometry[];cast:boolean}>();
  root.updateMatrixWorld(true);
  for(const m of staticPieces){
    const material=m.material as T.Material;
    const geometry=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone();
    geometry.applyMatrix4(m.matrixWorld);
    if(!batches.has(material))batches.set(material,{parts:[],cast:false});
    const batch=batches.get(material)!;batch.parts.push(geometry);batch.cast||=m.castShadow;
    m.removeFromParent();m.geometry.dispose();
  }
  for(const [material,{parts,cast}] of batches){
    const g=mergeGeometries(parts);
    if(!g)throw Error('Unable to batch town street material');
    const m=new T.Mesh(g,material);m.castShadow=cast;m.receiveShadow=true;root.add(m);
    parts.forEach(p=>p.dispose());
  }
  return {obstructions,stalls,
    update(time:number){
      rotors.forEach((rotor,i)=>{rotor.rotation.z=-time*(1.6+i*.07);});
      strands.forEach((flags,i)=>flags.forEach((flag,j)=>{
        flag.rotation.x=.38*Math.sin(time*2.1+j*.67+i*.64);
        flag.rotation.z=.105*Math.sin(time*1.82-j*.64+i);
      }));
      star.rotation.y=time*.75;
      star.position.y=2.05+.098*Math.sin(time*1.7);
      lens.material.opacity=.25+.048*Math.sin(time*1.8);
    }
  };
}

