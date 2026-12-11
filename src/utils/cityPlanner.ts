import * as T from 'three';
import { getTerrainHeight, terrainVertexHeight } from './infiniteTerrain';

type XY = [number, number];
type LotRequest = { id: string; size: [number, number, number]; at: number; side: 1 | -1; upper?: boolean };
type Lot = LotRequest & { center: XY; facing: number; elevation: number; entrance: T.Vector3; street: T.Vector3 };
type Station = { x: number; z: number; y: number; at: number; tx: number; tz: number };
type Road = { id: string; width: number; kind: 'stone' | 'stair'; samples: Station[]; curve: T.CatmullRomCurve3 };
const smallLots: LotRequest[] = [
  { id:'bakery', size:[4.8,4.0,3.15], at:.13, side:-1 },
  { id:'clock', size:[3.9,3.9,5.65], at:.83, side:-1 },
  { id:'balcony', size:[4.7,4.0,4.1], at:.50, side:-1 },
  { id:'florist', size:[4.0,3.7,2.66], at:.69, side:-1 },
  { id:'tea', size:[3.9,3.5,2.9], at:.96, side:1 },
  { id:'cottage', size:[4.5,3.7,2.71], at:.155, side:1 },
  { id:'weaver', size:[4.5,3.8,3.31], at:.30, side:1 },
  { id:'apothecary', size:[3.8,3.4,2.95], at:.045, side:1 }
];

function smooth(a: number, b: number, x: number) {
  return T.MathUtils.smoothstep(x,a,b);
}

function road(id: string, width: number, kind: Road['kind'], control: [number, number, number][]): Road {
  const curve = new T.CatmullRomCurve3(control.map(([x,z,y])=>new T.Vector3(x,y,z)),false,'centripetal');
  const n = Math.ceil(curve.getLength() / .63);
  const samples = Array.from({length:n+1},(_,i)=>{
    const at=i/n, p=curve.getPointAt(at), t=curve.getTangentAt(at);
    const len=Math.hypot(t.x,t.z);
    return {x:p.x,z:p.z,y:p.y,at,tx:t.x/len,tz:t.z/len};
  });
  return {id,width,kind,samples,curve};
}

function nearest(x: number, z: number, route: Road) {
  let best=Infinity, y=0, at=0;
  for(let i=1;i<route.samples.length;i++){
    const a=route.samples[i-1], b=route.samples[i], dx=b.x-a.x, dz=b.z-a.z;
    const lengthSquared=dx*dx+dz*dz;
    if(lengthSquared===0)continue;
    const s=T.MathUtils.clamp(((x-a.x)*dx+(z-a.z)*dz)/lengthSquared,0,1);
    const d=(x-a.x-dx*s)**2+(z-a.z-dz*s)**2;
    if(!(d<best))continue;
    best=d;y=T.MathUtils.lerp(a.y,b.y,s);at=T.MathUtils.lerp(a.at,b.at,s);
  }
  return {distance:Math.sqrt(best),y,at};
}

function local(lot: Lot, x: number, z: number) {
  const c=Math.cos(lot.facing),s=Math.sin(lot.facing),dx=x-lot.center[0],dz=z-lot.center[1];
  return [dx*c-dz*s,dx*s+dz*c] as const;
}

function overlaps(a: Lot, b: Lot) {
  const d=a.center.map((value,i)=>value-b.center[i]);
  const axes = (l: Lot) => [[Math.cos(l.facing),-Math.sin(l.facing)],[Math.sin(l.facing),Math.cos(l.facing)]];
  const aa=axes(a), ba=axes(b);
  const dot=(p:number[],q:number[])=>p[0]*q[0]+p[1]*q[1];
  const radius=(p:number[],basis:number[][],l:Lot)=>Math.abs(dot(p,basis[0]))*(l.size[0]/2+.83)+Math.abs(dot(p,basis[1]))*(l.size[1]/2+.83);
  return [...aa,...ba].every(axis=>Math.abs(dot(d,axis)) < radius(axis,aa,a)+radius(axis,ba,b));
}

export function planHillsideTown(core: { id: string; size: [number, number, number] }[]) {
  const elevation = { market:0, street:4.6, summit:10.4 };
  const market = new T.Vector3(-1,0,12.5);
  const marketScale = [1.29,1.12] as const;
  const main = road('workshop',4.5,'stone',[
    [-34,-9.3,4.6],[-27,-10,4.6],[-20,-10.6,4.6],[-11,-8.7,4.6],[-3,-6.2,4.6],[6,-6.85,4.6],[14,-5.8,4.6],[22,-7.3,4.6]
  ]);
  const lower = road('market-stairs',4.3,'stair',[
    [2,13,0],[4.8,7.4,.16],[8.3,4.1,1.31],[9.1,.7,2.73],[8,-2.9,4.02],[6,-6.85,4.6]
  ]);
  const upper = road('summit-stairs',4.0,'stair',[
    [22,-7.3,4.6],[26.5,-11.4,4.65],[29,-16.8,5.36],[27.7,-22,6.72],[21.5,-25,8.58],[14.9,-26.2,10.4],[9,-26.4,10.4]
  ]);
  const ridge = road('summit',4.05,'stone',[
    [9,-26.4,10.4],[1,-26.0,10.4],[-9,-25.0,10.4],[-20,-26.0,10.4]
  ]);
  const entry = road('entry',3.9,'stone',[
    [-2,25,0],[-2.5,20.2,0],[-1.3,17.9,0],[1.2,16.45,0],[3.45,14.53,0],[3.8,10.8,0]
  ]);
  const roads=[main,lower,upper,ridge,entry];
  const bridge = {from:.48,to:.76,road:upper};
  const bridgeSpan=(at:number)=>at>=bridge.from&&at<=bridge.to;
  const lots: Lot[]=[];
  const leading=core.map((item): LotRequest=>item.id==='magic'
    ? {...item,size:[item.size[0]+1.0,item.size[1]+.6,item.size[2]+.35],at:.59,side:1,upper:true}
    : {...item,at:item.id==='forge'?.35:.64,side:item.id==='forge'?-1:1});
  for(const request of [...leading,...smallLots]){
    const route=request.upper?ridge:main;
    const offsets=Array.from({length:51},(_,i)=>i===0?0:Math.ceil(i/2)*.04*(i%2?1:-1));
    let installed=false;
    for(const delta of offsets){
      const at=T.MathUtils.clamp(request.at+delta,.03,.978);
      const q=route.curve.getPointAt(at), t=route.curve.getTangentAt(at);
      const normal=new T.Vector2(-t.z,t.x).normalize().multiplyScalar(request.side);
      const offset=route.width/2+request.size[1]/2+1.66;
      const center:XY=[q.x+normal.x*offset,q.z+normal.y*offset];
      const facing=Math.atan2(-normal.x,-normal.y);
      const entrance=new T.Vector3(q.x+normal.x*(offset-request.size[1]/2),q.y,q.z+normal.y*(offset-request.size[1]/2));
      const candidate: Lot={...request,at,center,facing,entrance,street:q,elevation:q.y};
      const conflicts=roads.some(r=>r.samples.some(p=>{
        const [x,z]=local(candidate,p.x,p.z);
        const shoulder=r.width*.51+(r===route?.64:1.4);
        return Math.abs(x)<candidate.size[0]/2+shoulder&&Math.abs(z)<candidate.size[1]/2+shoulder;
      }));
      if(conflicts||lots.some(other=>overlaps(candidate,other)))continue;
      if(Math.hypot((center[0]-market.x)/1.27,(center[1]-market.z)/1.12)<9)continue;
      lots.push(candidate);installed=true;break;
    }
    if(!installed)throw new Error('City plan has no open lot for '+request.id);
  }

  const terraces=[
    {x:-1,z:12.5,w:10.8,d:8.8,y:0},
    {x:-5,z:-7.5,w:34,d:10.8,y:elevation.street},
    {x:-5,z:-29,w:21,d:9.4,y:elevation.summit}
  ];
  function mound(x:number,z:number,zone:typeof terraces[number]){
    const dx=Math.max(0,Math.abs(x-zone.x)-(zone.w-4));
    const dz=Math.max(0,Math.abs(z-zone.z)-(zone.d-4));
    const edge=Math.hypot(dx,dz)-4+.36*Math.sin(x*.56+z*.47);
    return 1-smooth(-.55,4.6,edge);
  }
  const vertexCache=new Map<number,number>();
  function vertexHeight(x:number,z:number){
    if(x< -45||x>39||z< -46||z>28)return terrainVertexHeight(x,z);
    const key=(z+46)*85+(x+45);
    const cached=vertexCache.get(key);
    if(cached!==undefined)return cached;
    let y=terrainVertexHeight(x,z);
    y=T.MathUtils.lerp(y,elevation.street,mound(x,z,terraces[1]));
    y=T.MathUtils.lerp(y,elevation.summit,mound(x,z,terraces[2]));
    const inMarket=Math.hypot((x-market.x)/marketScale[0],(z-market.z)/marketScale[1]);
    y=T.MathUtils.lerp(y,0,1-smooth(6.9,9.0,inMarket));
    let plotWeight=0;
    for(const lot of lots){
      const [u,v]=local(lot,x,z);
      const d=Math.max(Math.abs(u)-lot.size[0]/2,Math.abs(v)-lot.size[1]/2);
      if(d>=2.04)continue;
      const weight=1-smooth(1.05,2.04,d);
      y=T.MathUtils.lerp(y,lot.elevation,weight);
      plotWeight=Math.max(plotWeight,weight);
    }
    for(const r of roads){
      const p=nearest(x,z,r);
      if(r===upper && bridgeSpan(p.at) && p.distance<4.0) {
        const gap=(smooth(bridge.from,bridge.from+.06,p.at)*(1-smooth(bridge.to-.05,bridge.to,p.at)));
        y=T.MathUtils.lerp(y,p.y-gap*2.7,1-smooth(2.08,4.0,p.distance));
        continue;
      }
      const shoulder=1-smooth(r.width/2+.69,r.width/2+3.3,p.distance);
      const paved=1-smooth(r.width/2+.42,r.width/2+1.0,p.distance);
      y=T.MathUtils.lerp(y,p.y,Math.max(paved,shoulder*(1-plotWeight)));
    }
    y=T.MathUtils.lerp(y,0,(1-smooth(6.45,7.54,inMarket))*(1-plotWeight));
    vertexCache.set(key,y);
    return y;
  }
  function ground(x:number,z:number){
    const y=getTerrainHeight(x,z,vertexHeight);
    if(x<13||x>33||z> -13||z< -30)return y;
    const b=nearest(x,z,upper);
    return bridgeSpan(b.at)&&b.distance<=upper.width/2+.04?Math.max(y,b.y):y;
  }
  const occupied=(x:number,z:number,margin=0)=>lots.some(lot=>{
    const [u,v]=local(lot,x,z);
    return Math.abs(u)<lot.size[0]/2+margin&&Math.abs(v)<lot.size[1]/2+margin;
  });
  const onRoad=(x:number,z:number,margin=0)=>roads.some(r=>nearest(x,z,r).distance<r.width/2+margin);
  const townBounds=(x:number,z:number)=>x>=-42&&x<=34&&z>=-42&&z<=24;
  const districtPoint=(r:Road,t:number,offset=0)=>{
    const p=r.curve.getPointAt(T.MathUtils.clamp(t,0,1)),tangent=r.curve.getTangentAt(T.MathUtils.clamp(t,0,1));
    p.x+=tangent.z*offset;p.z-=tangent.x*offset;p.y=ground(p.x,p.z);
    return p;
  };
  function connector(lot:Lot) {
    return [lot.street.clone(),lot.entrance.clone().lerp(lot.street,.36),lot.entrance.clone()];
  }
  const gate=new T.Vector3(3.7,elevation.summit,-32.8);
  return {roads,main,lower,upper,ridge,entry,bridge,terraces,lots,market,marketScale,gate,ground,vertexHeight,
    occupied,onRoad,townBounds,districtPoint,connector,nearest};
}
export type CityPlan = ReturnType<typeof planHillsideTown>;






