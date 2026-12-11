import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {makeAtmosphere} from './atmosphere.js';
import {makeSky} from './sky.js';
import {sound,doorCreak} from './audio.js';
import {makeAltarPlaza} from './utils/townPlaza';
import {paintedMaterial} from './utils/stylizedTextures';
import {createBuilding,constrainBuildings} from './utils/buildingPipeline';
import townBlueprints from './townBuildings.json';
import {townGoods} from './inventory.js';
import {makeInteractionSystem} from './utils/interactionSystem';
import {createOutfitCharacter} from './utils/characterOutfitBuilder';
import townCharacters from './townCharacters.json';
import {makeCharacterPreview} from './characterPreview.js';
import {planHillsideTown} from './utils/cityPlanner';
import {buildCityStreets} from './utils/cityStreets';
import {makeWilderness,wildernessRoadDistance} from './wilderness.js';
import {makeStreamingWindGrass} from './components/StylizedWindGrass';
import {makeStylizedTrees} from './components/StylizedTrees';

const shopCatalog=[
  {id:'forge',staff:[.85,-2.37],owner:'炉心师傅',line:'这块星铁是在流星落地前接住的。听，锤第三下，它就会唱歌。',goods:['sword','shield'],character:'blacksmith'},
  {id:'magic',staff:[1.78,-3.02],owner:'星图抄写员',line:'昨晚水晶球自己亮了起来。我凑近一看，里面正下着一场倒着飞的流星雨。',goods:['fireworks','butterfly'],character:'mage'},
  {id:'inn',staff:[2.26,-2.57],owner:'云栖掌柜',line:'欢迎歇脚。东丘风车的委托贴在公告板上，云游制图师先祖正在中央广场散步。',character:'innkeeper'}
].map((shop,i)=>({...shop,...townBlueprints[i]}));
const {residents: residentOutfits, ...characters}=townCharacters;
const cartographerLine='我正在补绘地图。东边丘陵有一座发光风车，你能替我记下它的坐标吗？';
const tales=['镇东的云鲸会唱歌。听见第二声，再抬头看。','星铁落下来时是凉的，要用晨光把它叫醒。','那棵树上最晚睡的灯，是给夜航的旅人留的。','我给小猫缝了一条围巾，它却拿去给铃铛做了窝。','昨晚水晶球里多了一颗星，今天塔尖就高了一寸。','浮岛之间的风有名字。我正在学着一个个认出来。','旅店的面包要在第三声风铃响起时出炉。','有时广场的泉水会倒流，那是鲸鱼在云底打喷嚏。','我在远山寄了一封信，等下一场顺风，它就到了。'];
export function makeTown(scene,inventory){
  const city=planHillsideTown(shopCatalog);
  const ground=city.ground;
  const shops=shopCatalog.map(shop=>{
    const lot=city.lots.find(lot=>lot.id===shop.id);
    return {...shop,center:lot.center,facing:lot.facing,size:lot.size,elevation:lot.elevation};
  });
  const trees=makeStylizedTrees(scene,ground);
  const wilderness=makeWilderness(scene,trees,{vertex:city.vertexHeight,occupied:city.townBounds});
  const streets=buildCityStreets(scene,city);
  const spawn=city.districtPoint(city.entry,.23);

  const sky=makeSky(scene,{level:3,forest:true});let seed=79;
  const rand=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
  const atmosphere=makeAtmosphere(scene,3);
  const staticRoot=new T.Group();scene.add(staticRoot);
  const mats=new Map(),box=new T.BoxGeometry(1,1,1);
  function mat(c){if(!mats.has(c))mats.set(c,new T.MeshStandardMaterial({color:c,flatShading:true,roughness:.83}));return mats.get(c);}
  function part(parent,g,c,x,y,z,sx=1,sy=1,sz=1){
    const m=new T.Mesh(g,typeof c==='number'?mat(c):c);parent.add(m);m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.castShadow=m.receiveShadow=true;return m;
  }
  function block(p,c,x,y,z,w,h,d){return part(p,box,c,x,y,z,w,h,d);}
  function cyl(p,c,x,y,z,r1,r2,h,n=12){return part(p,new T.CylinderGeometry(r1,r2,h,n),c,x,y,z);}
  const wood=0x684333;
  const lamp=new T.MeshStandardMaterial({color:0xffdc94,emissive:0xffa64b,emissiveIntensity:1.15});
  const gem=new T.MeshStandardMaterial({color:0xbcb0ff,emissive:0x8165ff,emissiveIntensity:.9,metalness:.28,roughness:.26});
  const plaza=makeAltarPlaza(()=>false);
  plaza.root.position.copy(city.market);
  plaza.root.scale.set(city.marketScale[0],1,city.marketScale[1]);
  scene.add(plaza.root);
  const fountain=new T.Group();fountain.position.copy(city.market);staticRoot.add(fountain);
  const cloudStone=paintedMaterial('marble',{color:'#ded3b4'});
  const moldings=paintedMaterial('stone',{color:'#bdb18e'});
  const altarGold=paintedMaterial('brass',{color:'#e3b972',metalness:.28,emissive:'#be8846',emissiveIntensity:.15});
  // The spring sits on a tiered cloud-stone altar at the center of the compass.
  cyl(fountain,moldings,0,.102,0,1.78,1.89,.17,12);
  cyl(fountain,cloudStone,0,.253,0,1.57,1.73,.15,12);
  cyl(fountain,moldings,0,.405,0,1.52,1.46,.21,12);
  cyl(fountain,0x78bcb6,0,.511,0,1.34,1.34,.055,32);
  part(fountain,new T.TorusGeometry(1.43,.054,6,48),altarGold,0,.535,0).rotation.x=-Math.PI/2;
  cyl(fountain,cloudStone,0,.77,0,.24,.39,.48,8);
  cyl(fountain,altarGold,0,1.034,0,.32,.25,.077,8);
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    const medallion=part(fountain,new T.OctahedronGeometry(.092),altarGold,1.57*Math.sin(a),.399,1.57*Math.cos(a),.83,1,.81);
    medallion.rotation.y=a;
  }
  const spring=part(scene,new T.OctahedronGeometry(.48),gem,city.market.x,1.58,city.market.z);
  const rippleMaterial=new T.MeshBasicMaterial({color:'#c7f3e8',transparent:true,opacity:.45,depthWrite:false});
  const ripples=Array.from({length:3},()=> {
    const mesh=part(scene,new T.TorusGeometry(.63,.012,5,40),rippleMaterial.clone(),city.market.x,.55,city.market.z);
    mesh.rotation.x=-Math.PI/2;mesh.castShadow=false;return mesh;
  });
  const drops=Array.from({length:12},(_,i)=>part(scene,new T.OctahedronGeometry(.05),
    i%3===0?gem:lamp,city.market.x,.65,city.market.z,.68,1,.68));

  const buildings=shops.map((shop,i)=>{
    const building=createBuilding(shop,doorCreak);
    const [w,d]=shop.size;
    const plinth=block(staticRoot,moldings,shop.center[0],shop.elevation-.25,shop.center[1],w+.16,.48,d+.16);
    plinth.rotation.y=shop.facing;
    scene.add(building.root);
    const icon=new T.Group();scene.add(icon);
    const iconY=building.height+shop.roof.rise+.94;
    icon.position.copy(building.world(0,0,iconY));
    if(i===0){
      part(icon,new T.OctahedronGeometry(1),lamp,0,.16,0,.22,.8,.12);
      block(icon,0xe9c475,0,-.44,0,.65,.10,.15);
      block(icon,wood,0,-.59,0,.12,.30,.12);
    }else if(i===1){
      part(icon,new T.IcosahedronGeometry(.46,1),gem,0,0,0);
      part(icon,new T.TorusGeometry(.61,.031,8,32),lamp,0,0,0).rotation.x=.9;
    }else{
      part(icon,new T.TorusGeometry(.45,.071,8,32,5.1),lamp,0,0,0);
      part(icon,new T.OctahedronGeometry(.14),gem,.22,.13,0);
    }
    return Object.assign(building,{icon,iconY:icon.position.y});
  });
  const owners=buildings.map((building,i)=>building.world(...shops[i].staff));
  const chest=buildings[0].fixtures.get('apprentice');
  const chestId='town-forge-apprentice';
  chest.setOpen(inventory.hasWildChest(chestId));
  const chestItem=shops[0].furniture.find(item=>item.id==='apprentice');
  const townTrees=[
    {x:-10.2,z:11.1,scale:1.04,kind:'blossom'}, {x:8.5,z:12.5,scale:1.07,kind:'gold'},
    {x:-13.6,z:18.2,scale:1.03,kind:'oak'}, {x:13.4,z:16.9,scale:1.01,kind:'blossom'},
    {x:-28.9,z:-3.0,scale:1.11,kind:'gold'}, {x:21.6,z:1.6,scale:1.13,kind:'oak'},
    {x:-18.9,z:-31.5,scale:1.12,kind:'blossom'}, {x:10.5,z:-33.2,scale:1.20,kind:'gold'},
    {x:-15.8,z:-19.9,scale:.87,kind:'oak'}, {x:-27.4,z:-27.0,scale:1.22,kind:'oak'}
  ].filter(tree=>!city.occupied(tree.x,tree.z,1.4)&&!city.onRoad(tree.x,tree.z,1.4));
  for(let i=0;i<64;i++){
    const angle=rand()*Math.PI*2,r=21+rand()*27,scale=.61+rand()*.55;
    const x=r*Math.sin(angle),z=-4+r*Math.cos(angle);
    if(city.occupied(x,z,2)||city.onRoad(x,z,1.4)||Math.hypot(x-city.gate.x,z-city.gate.z)<4.4)continue;
    if(townTrees.some(tree=>Math.hypot(tree.x-x,tree.z-z)<3.1))continue;
    townTrees.push({x,z,scale,kind:i%4===0?'oak':i%5===0?'gold':'bush'});
  }
  trees.add(scene,townTrees);
  // Batch immobile architecture and landscaping by material to keep draw calls low.
  staticRoot.updateMatrixWorld(true);const batches=new Map();
  const streetMaterial=new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.82});
  const streetGeometry=new Set();
  const pavedMaterials=new Set(mats.values());
  staticRoot.traverse(o=>{
    if(!o.isMesh)return;
    const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
    streetGeometry.add(o.geometry);
    g.applyMatrix4(o.matrixWorld);
    const material=pavedMaterials.has(o.material)?streetMaterial:o.material;
    if(material===streetMaterial){
      const {r,g:green,b}=o.material.color;
      const color=new T.Float32BufferAttribute(g.attributes.position.count*3,3);
      for(let i=0;i<color.count;i++)color.setXYZ(i,r,green,b);
      g.setAttribute('color',color);
    }
    if(!batches.has(material))batches.set(material,[]);
    batches.get(material).push(g);
  });
  scene.remove(staticRoot);
  for(const [material,parts] of batches){const joined=mergeGeometries(parts);const m=new T.Mesh(joined,material);scene.add(m);m.receiveShadow=m.castShadow=true;parts.forEach(g=>g.dispose());}
  streetGeometry.delete(box);
  streetGeometry.forEach(geometry=>geometry.dispose());
  const updateGrass=makeStreamingWindGrass(scene,(x,z,random)=>{
    if(city.occupied(x,z,.59)||city.onRoad(x,z,.18))return 0;
    if(Math.hypot(x-city.gate.x,z-city.gate.z)<2.65)return 0;
    const mx=(x-city.market.x)/city.marketScale[0],mz=(z-city.market.z)/city.marketScale[1];
    const radius=Math.hypot(mx,mz);
    if(radius<6.62)return radius>1.9&&random<.36&&plaza.inSeam(mx,mz)?.22:0;
    if(radius<7.18)return random<.53?.4:0;
    if(wildernessRoadDistance(x,z)<1.76&&!city.townBounds(x,z))return 0;
    return random<.28?.62:1;
  },ground);
  function mountCharacter(outfit,position,name,yaw=0){
    const model=createOutfitCharacter(outfit,{position});
    model.root.position.y=ground(...position);
    model.root.name=name;
    model.root.rotation.y=yaw;
    scene.add(model.root);
    return model;
  }
  function residentPoint(i,t){
    if(i<7){
      const a=t*Math.PI*2,r=4.94+(i%3)*.39, north=Math.cos(a);
      return new T.Vector3(city.market.x+Math.sin(a)*r*1.22,0,city.market.z+north*r*(north<0?.67:1));
    }
    const route=i<13?city.main:i<15?city.lower:city.ridge;
    return city.districtPoint(route,t,(i%2?.68:-.68)+(i%3-1)*.31);
  }
  const residents=Array.from({length:17},(_,i)=>{
    const direction=i%2?1:-1, t=(i*.237+.18)%1;
    const p=residentPoint(i,t);
    const outfit=residentOutfits[i%residentOutfits.length];
    const model=mountCharacter(i<6?outfit:{...outfit,color:'#'+new T.Color(outfit.color)
      .offsetHSL((i-5)*.046,.02,(i%3-1)*.035).getHexString()},[p.x,p.z],'resident-'+i);
    return { ...model, t, direction, paceTime:i*1.37 };
  });
  const shopPace=shops.map((_,i)=>({time:i*2.1,offset:0,target:.56}));
  const models=shops.map((shop,i)=>{
    const model=mountCharacter(characters[shop.character],[owners[i].x,owners[i].z],shop.character,shop.facing);
    model.root.visible=false;
    return model;
  });
  const cartographer=mountCharacter(characters.cartographer,[city.market.x-3.8,city.market.z],'cartographer',Math.PI/2);
  const preview=makeCharacterPreview(characters);
  let stroll=0,strollPaused=false;
  const signX=51, signZ=7;
  const sign=new T.Group();scene.add(sign);
  sign.position.set(signX,ground(signX,signZ),signZ);
  cyl(sign,wood,0,1.1,0,.11,.18,2.2,7);
  block(sign,wood,0,1.36,.05,.95,.42,.16);
  block(sign,lamp,0,1.36,.145,.68,.09,.04);
  const rotor=new T.Group();sign.add(rotor);rotor.position.set(0,2.16,.13);
  for(let i=0;i<4;i++){
    const spoke=new T.Group();rotor.add(spoke);spoke.rotation.z=i*Math.PI/2;
    block(spoke,wood,0,.43,0,.08,.86,.08);
    block(spoke,lamp,.14,.60,.02,.22,.37,.07);
  }
  part(rotor,new T.OctahedronGeometry(.17),gem,0,0,.14);

  const entities=[
    ...shops.map((shop,i)=>({
      id:shop.id,type:shop.goods?'shop_trade':'npc_chat',position:owners[i].toArray(),radius:2.15, available:buildings[i].contains,
      title:shop.name+' · '+shop.owner,text:shop.line,promptHeight:shop.id==='magic'?2.4:2.05
    })),
    {id:chestId,type:'lore_sign',position:buildings[0].world(...chestItem.at).toArray(),
      radius:1.32,promptHeight:.94,title:'学徒宝箱',text:'',available:buildings[0].contains},
    ...shops[2].furniture.filter(item=>item.kind==='bed').map(item=>({
      id:item.id,type:'lore_sign',position:buildings[2].world(item.at[0],item.at[1]+.55).toArray(),
      radius:1.33,promptHeight:1.05,title:'小憩 · 恢复光能',text:'',available:buildings[2].contains
    })),
    {id:'cartographer',type:'quest_giver',position:cartographer.root.position.toArray(),
      radius:2.65,title:characters.cartographer.name,text:cartographerLine},
    ...residents.map((actor,i)=>({
      id:'resident-'+i,type:'npc_chat',position:actor.root.position.toArray(),
      title:'镇上居民',text:tales[(i+3)%tales.length],radius:1.95
    })),
    {id:'summit-gate',type:'lore_sign',position:city.gate.toArray(),radius:2.8,
      title:'光域星门传送祭坛',text:'云顶的星门与星港喷泉共鸣。',choices:[{label:'传送至星港集市',action:'market'}]},
    {id:'windmill',type:'lore_sign',position:sign.position.toArray(),radius:3,promptHeight:3.15,
      title:'东丘发光风车路标',text:'铭牌上刻着东丘坐标（东 51，北 −7）。风车为从云海回来的旅人标记镇子的方向。'}
  ];
  const actors=new Map([
    ...shops.map((shop,i)=>[shop.id,models[i].root]),
    ['cartographer',cartographer.root],
    ...residents.map((actor,i)=>['resident-'+i,actor.root])
  ]);
  let rested=false,wild=null,previousTime=0,inspection,heroPosition,cat;
  function shopPage(shop, message){
    return {
      title:shop.name+' · '+shop.owner,
      text:message??shop.line+' 可用星光金币 '+inventory.balance()+' 枚。',
      choices:shop.goods.map(id=>{
        const good=townGoods[id];
        const owned=!good.consumable&&inventory.quantity(id)>0;
        return {
          action:id,disabled:owned||inventory.balance()<good.price,
          label:good.name+' · '+(owned?'已装备':good.price+' 金币')
        };
      })
    };
  }
  function questPage(message){
    const title=characters.cartographer.name;
    switch(inventory.quest){
      case 'accepted':
        return {title,text:message??'沿广场向东穿过镇外的灯柱，登上丘陵。靠近发光风车路标并互动，抄下铭牌坐标。'};
      case 'found':
        return {title,text:'你记下了东丘风车的坐标。把记录交给先祖，领取 2 枚星光金币。',choices:[{label:'提交坐标 · +2 金币',action:'report'}]};
      case 'completed':
        return {title,text:message??'东丘风车已经绘进镇上的地图，你的名字也留在了地图的边角。'};
      default:
        return {title,text:[cartographerLine,'去东丘和发光风车路标互动，再回来提交坐标。报酬为 2 枚星光金币。'],
          choices:[{label:'接受风车委托',action:'accept'}]};
    }
  }
  const interactions=makeInteractionSystem(entities,actors,(id,action)=>{
    const shop=shops.find(shop=>shop.id===id);
    if(shop?.goods?.includes(action)){
      const good=townGoods[action];
      const bought=inventory.buy(action);
      return shopPage(shop,bought
        ? '已购入 '+good.name+'。'+good.lore+' 余额 '+inventory.balance()+' 枚。'
        : '这笔交易未完成。余额 '+inventory.balance()+' 枚。');
    }
    if(id==='summit-gate'&&action==='market'&&heroPosition){
      heroPosition.copy(spawn);cat?.position.copy(spawn);interactions.close();sound('wing');
      return;
    }
    if(id==='cartographer'&&action==='accept'){
      inventory.advanceQuest(undefined,'accepted');
      return questPage();
    }
    if(id==='cartographer'&&action==='report'){
      const awarded=inventory.advanceQuest('found','completed');
      return questPage(awarded?'坐标已录入。获得 2 枚星光金币！':undefined);
    }
  },entity=>{
    sound('heart');
    if(entity.type==='quest_giver')return questPage();
    if(entity.id===chestId){
      const awarded=inventory.claimWildChest(chestId);
      chest.setOpen(true);
      return {...entity,text:awarded?'木盒里有一枚给新学徒的星光金币。':'学徒宝箱已经打开，盒里还留着一点星光。'};
    }
    if(entity.id.startsWith('bed-')){
      rested=true;sound('wing');
      return {...entity,title:'云栖旅店',text:'你和小猫歇了一会儿，恢复了光能。下一次起跳会更轻盈。'};
    }
    if(entity.type==='shop_trade')return shopPage(shops.find(shop=>shop.id===entity.id));
    if(entity.id==='windmill'&&inventory.advanceQuest('accepted','found')){
      return {...entity,text:'你抄下了铭牌上的坐标（东 51，北 −7）。回广场交给云游制图师先祖。'};
    }
  });

  function interact(){
    if(preview.open||interactions.open||interactions.interact()||!wild)return;
    if(wild.kind==='chest'){
      const awarded=inventory.claimWildChest(wild.id);
      wild.opened=true;
      if(!awarded)interactions.show({title:wild.label,text:'宝箱里只剩下一点星光。'},wild.position);
    }else{
      sound('heart');interactions.show({title:wild.label,text:wild.line},wild.position);
    }
  }
  interactions.setFallback(interact);
  const cameraPoint=new T.Vector3(),ray=new T.Ray(),hit=new T.Vector3(),inverse=new T.Matrix4();
  return {
    spawn,updateGrass,updateTrees:trees.update,altarGroups:[],
    get overview(){return inspection==='overview';},
    nodes:[['overview','🏙 高空俯瞰全城'],['marketWalk','🚶 漫步集市主街'],
      ...shops.map(s=>[s.id,'传送至'+s.name]),['square','传送至广场中心']],
    get open(){return interactions.open||preview.open;},
    interact,
    renderPreview:preview.render,
    disposePreview:preview.dispose,
    showPreview(){interactions.close();preview.show();},
    focusInteraction(eye,aim,player,yaw,aspect){
      if(scene.fog instanceof T.Fog){
        scene.fog.near=inspection==='overview'?85:49;
        scene.fog.far=inspection==='overview'?176:132;
      }
      if(inspection==='overview'){
        const scale=Math.max(1,1.18/aspect);
        aim.set(-2,4.2,-8);
        eye.set(-2+31*scale,4.2+44*scale,-8+43*scale);
        return;
      }
      if(inspection==='marketWalk'){
        eye.set(player.x+2.6,player.y+3.30,player.z+5.45);
        aim.set(4.0,3,-4);
        return;
      }

      const inside=buildings.find(building=>building.contains(player));
      if(inside){
        const center=inside.world(0,0,.32);
        aim.copy(player).lerp(center,.58);aim.y=center.y+.58;
        const angle=yaw+.31;
        const distance=8.25*Math.max(1,1.12/aspect);
        eye.set(center.x+Math.sin(angle)*distance,center.y+6.95*Math.max(1,1.02/aspect),center.z+Math.cos(angle)*distance);
      }
      interactions.camera(eye,aim,player);
    },
    jump(){const v=rested?6.2:5.4;rested=false;return v;},
    teleport(id,p){
      interactions.close();wild=null;inspection=undefined;
      preview.close();
      if(id==='wilderness'){wilderness.teleport(p);return;}
      if(id==='overview'){
        inspection=id;p.copy(city.districtPoint(city.main,.72));return .12;
      }
      if(id==='marketWalk'){
        inspection=id;p.copy(city.districtPoint(city.entry,.45));return -.05;
      }
      const i=shops.findIndex(s=>s.id===id);
      if(i<0){p.set(city.market.x,0,city.market.z+3.6);return;}
      p.copy(buildings[i].arrival);
      scene.getObjectByName('CompanionCat')?.position.copy(buildings[i].world(.67,buildings[i].front+1.24));
      return shops[i].facing;
    },
    cameraLimit(eye,p){
      if(inspection)return;
      const focus=cameraPoint.set(p.x,p.y+1.4,p.z);
      for(const b of buildings){
        if(b.contains(p))continue;
        inverse.copy(b.root.matrixWorld).invert();
        ray.origin.copy(focus).applyMatrix4(inverse);
        if(b.cameraBounds.containsPoint(ray.origin))continue;
        ray.direction.copy(eye).applyMatrix4(inverse).sub(ray.origin).normalize();
        if(ray.intersectBox(b.cameraBounds,hit)){
          hit.applyMatrix4(b.root.matrixWorld);
          if(hit.distanceTo(focus)<eye.distanceTo(focus))eye.lerpVectors(focus,hit,.92);
        }
      }
    },
    lookAtShop(p){return buildings.find(b=>b.arrival.distanceToSquared(p)<6)?.door;},
    catWaypoint(p,hero){
      if(![p.x,p.z,hero.x,hero.z].every(Number.isFinite))return;
      const door=buildings.map(b=>b.catWaypoint(p,hero)).find(Boolean);
      if(door)return door;
      const from=ground(p.x,p.z),to=ground(hero.x,hero.z);
      if(!Number.isFinite(from)||!Number.isFinite(to)||Math.abs(from-to)<1.03)return;
      const route=Math.max(from,to)>7.4?city.upper:city.lower;
      const a=city.nearest(p.x,p.z,route),b=city.nearest(hero.x,hero.z,route);
      return city.districtPoint(route,a.distance>1.1?a.at:a.at+Math.sign(b.at-a.at)*.07);
    },
    ground,constrain(p,previous,radius=.29){
      const travel=Math.hypot(p.x-previous.x,p.z-previous.z);
      if(radius===.29&&travel>.008)inspection=undefined;
      constrainBuildings(buildings,p,previous,radius);
      if(city.occupied(p.x,p.z,radius)&&!city.occupied(previous.x,previous.z,radius)){
        const occupied=city.lots.some(lot=>{
          if(shops.some(shop=>shop.id===lot.id))return false;
          const dx=p.x-lot.center[0],dz=p.z-lot.center[1],c=Math.cos(lot.facing),s=Math.sin(lot.facing);
          return Math.abs(dx*c-dz*s)<lot.size[0]/2+radius&&Math.abs(dx*s+dz*c)<lot.size[1]/2+radius;
        });
        if(occupied){p.x=previous.x;p.z=previous.z;}
      }
      const cityProps=streets.obstructions;
      for(const obstacle of [...cityProps,{x:city.market.x,z:city.market.z,r:1.85}]){
        const dx=p.x-obstacle.x,dz=p.z-obstacle.z,d=Math.hypot(dx,dz);
        if(d>0&&d<obstacle.r+radius){
          p.x=obstacle.x+dx*(obstacle.r+radius)/d;
          p.z=obstacle.z+dz*(obstacle.r+radius)/d;
        }
      }
      if(travel&&city.townBounds(p.x,p.z)&&Math.abs(ground(p.x,p.z)-ground(previous.x,previous.z))>travel*.88+.06){
        p.x=previous.x;p.z=previous.z;
      }
    },
    update(t,camera,_near,_selected,hero){
      heroPosition=hero.position;
      sky.update(t,camera);atmosphere(t);spring.rotation.y=t*.7;
      spring.position.y=1.58+Math.sin(t*1.6)*.08;
      streets.update(t);
      ripples.forEach((r,i)=>{const k=(t*.72+i/3)%1;r.scale.setScalar(.24+1.78*k);r.material.opacity=.53*(1-k);});
      drops.forEach((d,i)=>{
        const u=(t*.8+i/12)%1,a=i*2.39;
        d.position.set(city.market.x+Math.cos(a)*u*1.20,.56+1.01*Math.sin(u*Math.PI),city.market.z+Math.sin(a)*u*1.20);
      });
      rotor.rotation.z=-t*.85;
      const dt=Math.min(.05,Math.max(0,t-previousTime));previousTime=t;
      cat??=scene.getObjectByName('CompanionCat');
      buildings.forEach(b=>{
        b.icon.rotation.y=t*.63;b.icon.position.y=b.iconY+Math.sin(t*1.8+b.iconY)*.13;
        b.icon.visible=!b.contains(hero.position);
        b.update(t,dt,hero.position,camera.position,cat?.position);
      });
      models.forEach((model,i)=>{
        const talking=interactions.anchor===model.root.position;
        model.root.visible=talking||buildings[i].interiorVisible;
        if(!model.root.visible)return;
        const shop=shops[i], pace=shopPace[i];
        let walking=false;
        if(!talking){
          pace.time+=dt;
          const distance=pace.target-pace.offset;
          if(pace.time>=5 && Math.abs(distance)>.001){
            const step=Math.sign(distance)*Math.min(Math.abs(distance),dt*.72);
            pace.offset+=step;
            const point=buildings[i].world(shop.staff[0]+pace.offset,shop.staff[1]);
            model.root.position.copy(point);
            walking=true;
          }else if(pace.time>=5){
            pace.time=0;
            pace.target=-pace.target;
          }
          const yaw=shop.facing+(walking?Math.sign(distance)*Math.PI/2:0);
          const delta=yaw-model.root.rotation.y;
          model.root.rotation.y+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-6*dt));
        }
        model.play(talking?'Wave':walking?'Walk':'Idle');
        model.update(dt);
      });
      const talking=interactions.anchor===cartographer.root.position;
      const playerDistance=hero.position.distanceTo(cartographer.root.position);
      strollPaused=talking||playerDistance<(strollPaused?3.45:2.95);
      if(!strollPaused){
        stroll=(stroll+dt*.29)%(2*Math.PI);
        const x=city.market.x+Math.sin(stroll)*3.75,z=city.market.z+Math.cos(stroll)*3.4;
        cartographer.root.position.set(x,ground(x,z),z);
        const rotation=Math.atan2(3.75*Math.cos(stroll),-3.4*Math.sin(stroll));
        const delta=rotation-cartographer.root.rotation.y;
        cartographer.root.rotation.y+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-6*dt));
      }
      cartographer.play(talking?'Wave':strollPaused?'Idle':'Walk');
      cartographer.update(dt);
      preview.update(dt);
      residents.forEach((actor,i)=>{
        const talking=interactions.anchor===actor.root.position;
        const walking=!talking&&actor.paceTime%10<7;
        if(!talking)actor.paceTime+=dt;
        if(walking){
          actor.t+=dt*(i<7?.034:i<13?.028:.042)*actor.direction;
          if(i<7)actor.t=(actor.t+1)%1;
          else if(actor.t<.035||actor.t>.965){
            actor.t=T.MathUtils.clamp(actor.t,.035,.965);actor.direction*=-1;
          }
          const p=residentPoint(i,actor.t);
          const next=residentPoint(i,(actor.t+actor.direction*.008+1)%1);
          actor.root.position.set(p.x,ground(p.x,p.z),p.z);
          const delta=Math.atan2(next.x-p.x,next.z-p.z)-actor.root.rotation.y;
          actor.root.rotation.y+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-6*dt));
        }
        actor.play(talking?'Wave':walking?'Walk':'Idle');
        actor.update(dt);
      });
      const p=hero.position;
      wild=wilderness.update(t,p,inventory,interactions.anchor);
      interactions.update(p,camera,dt,wild?{
        position:wild.position,title:wild.label+(wild.opened?'（已开启）':'')
      }:undefined,preview.open||!!inspection);
    }
  };
}

