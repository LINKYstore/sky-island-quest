import * as T from 'three';
import {worldShaderMaterial} from './utils/WorldShaderMaterial.js';
import {makeCastleSolid} from './art/castleSolid.js';
import {makeCastleFireworks} from './castleFireworks.js';

export const castleLayout={z:-22,setback:-2,size:15,rx:13,rz:10};
const {z,rx,rz,setback,size}=castleLayout;
export const landing=new T.Vector3(0,0,z+8.6);
export const doorstep=new T.Vector3(.15,size*.063,z+setback+size*.382);
const shellSize=new T.Vector3(16.3,19.6,13.9);
const court=(x,pz)=>Math.hypot(x/rx,(pz-z)/rz)<.98;

function makeCliff(parent,random){
  const positions=[],colors=[],rows=[];
  const n=64,rough=Array.from({length:n},()=>random());
  const strata=[[1,0,'#94a38c'],[1.01,-.42,'#799184'],[.96,-1.25,'#92909a'],[.81,-2.7,'#706777'],[.56,-4.45,'#554f67'],[.21,-6.6,'#4a465c']];
  for(const [r,y] of strata)rows.push(rough.map((v,i)=>{
    const a=i*2*Math.PI/n,k=r*(1+(v-.5)*(y===0?.022:.061));
    return [rx*k*Math.cos(a),y+(y<0?(v-.5)*Math.min(1,-y*.42):0),rz*k*Math.sin(a)];
  }));
  const c=new T.Color();
  function face(a,b,d,ink,variation){
    positions.push(...a,...b,...d);c.set(ink).multiplyScalar(variation);
    for(let v=0;v<3;v++)colors.push(c.r,c.g,c.b);
  }
  for(let i=0;i<n;i++){
    const j=(i+1)%n;
    face([0,0,0],rows[0][j],rows[0][i],strata[0][2],.95+.08*random());
    for(let k=0;k<rows.length-1;k++){
      const ink=strata[k+1][2];const light=.82+.27*random();
      face(rows[k][i],rows[k][j],rows[k+1][i],ink,light);
      face(rows[k][j],rows[k+1][j],rows[k+1][i],ink,light*.95);
    }
    face(rows.at(-1)[i],rows.at(-1)[j],[0,-7.5,0],'#443f55',1);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();
  const cliff=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.96}));
  cliff.name='CastleIsle';cliff.receiveShadow=true;parent.add(cliff);
  return cliff;
}

function furnishCourt(parent,random){
  const stone=new T.MeshStandardMaterial({color:'#d1bbb1',roughness:.83});
  const brass=new T.MeshStandardMaterial({color:'#ccb47f',metalness:.38,roughness:.38});
  const light=new T.MeshBasicMaterial({color:new T.Color('#ffe3a4').multiplyScalar(2.2)});
  const tile=new T.CylinderGeometry(1,1,.075,32);
  function place(geometry,material,x,y,z){
    const mesh=new T.Mesh(geometry,material);mesh.position.set(x,y,z);mesh.receiveShadow=true;parent.add(mesh);return mesh;
  }
  const landingPad=place(tile,stone,0,.006,8.05);
  landingPad.scale.set(1.7,1,1.25);
  const rim=place(new T.TorusGeometry(1,.017,5,64),brass,0,.053,8.05);
  rim.rotation.x=-Math.PI/2;rim.scale.set(1.54,1.10,1);
  const paver=new T.BoxGeometry(1.05,.065,.55);
  for(let i=0;i<5;i++)for(const side of [-1,1]){
    const slab=place(paver,stone,side*.56,.015,7.23-i*.59);slab.rotation.y=(random()-.5)*.025;
  }
  const pedestal=new T.CylinderGeometry(.13,.3,.53,8);
  const gem=new T.OctahedronGeometry(.15);
  for(const side of [-1,1])for(const dz of [5.9,8.1]){
    place(pedestal,brass,side*1.83,.27,dz);
    place(gem,light,side*1.83,.69,dz).scale.y=1.48;
  }
  const crystal=new T.ConeGeometry(1,1,5);
  const shard=new T.MeshStandardMaterial({color:'#99cece',emissive:'#487b87',emissiveIntensity:.31,flatShading:true});
  for(let i=0;i<18;i++){
    const a=(i+.2)*Math.PI/9,dx=Math.cos(a)*11.25,dz=Math.sin(a)*8.5;
    if((Math.abs(dx)<3&&dz>0)||i%2===0)continue;
    for(let j=0;j<3;j++){
      const h=.38+random()*.86,s=.12+h*.13;
      const m=place(crystal,shard,dx+(j-1)*.25,h*.43,dz+random()*.32);
      m.scale.set(s,h,s);m.rotation.z=(j-1)*.29;
    }
  }
}

export function makeCastleIsland(scene,random,scope){
  const root=new T.Group();root.position.z=z;scene.add(root);
  const solid=makeCastleSolid(z+setback,size);
  const lawn=makeCliff(root,random);furnishCourt(root,random);
  const time={value:0},opening={value:0};
  const shell=new T.Mesh(new T.SphereGeometry(1,96,56),worldShaderMaterial({
    uniforms:{time,opening},transparent:true,depthWrite:false,side:T.FrontSide,
    vertexShader:`varying vec3 normalEye,eye,local;
      void main(){local=position;vec4 p=modelViewMatrix*vec4(position,1.);
        normalEye=normalMatrix*normal;eye=-p.xyz;gl_Position=projectionMatrix*p;}`,
    fragmentShader:`uniform float time,opening;varying vec3 normalEye,eye,local;
      void main(){
        float h=local.y*.5+.5, edge=pow(1.-abs(dot(normalize(normalEye),normalize(eye))),1.8);
        float wave=sin(6.*local.x+2.5*local.z+time*.51)*.022;
        float band=.5+.5*cos((h+wave)*80.-time*.56);
        float ribbon=pow(band,18.)*(.15+.85*edge);
        float horizon=exp(-abs(local.y+.03)*87.);
        float cut=opening*1.2-.10;
        if(h<cut)discard;
        float seam=opening>.001?exp(-abs(h-cut)*38.):0.;
        vec3 tint=mix(vec3(.26,.63,.91),vec3(.80,.61,1.),.5+.5*local.x);
        tint+=vec3(.68,.64,.46)*(horizon+seam)+edge*.38;
        gl_FragColor=vec4(tint,.064+.43*edge+.12*ribbon+.27*horizon+.55*seam);
      }`
  }));
  shell.name='CastleShield';shell.scale.copy(shellSize);shell.position.y=.3;root.add(shell);
  const fireworks=makeCastleFireworks(root,random,scope);
  scope.add(()=>{
    root.traverse(o=>{if(o.isInstancedMesh)scope.own(o);if(o.geometry)scope.own(o.geometry);if(o.material)scope.own(o.material);});
    root.removeFromParent();
  });
  const cat={rescuePosition:new T.Vector3(),facing:0,wag:0};
  const hops=[[3.1,7.9],[4.4,7.15],[5.35,6.3],[4.25,6.9]];
  let unlocked=false,age=-1,greeting=false,pawTime=0;
  const catGoal=new T.Vector3(),catFrom=new T.Vector3();
  return {
    get opened(){return unlocked;},
    get opening(){return unlocked&&age<2.15;},
    unlock(instant=false){
      if(unlocked)return;
      unlocked=true;age=instant?2.15:0;
      shell.visible=!instant;
    },
    seal(){unlocked=false;age=-1;greeting=false;shell.visible=true;fireworks(-1);},
    lawn,solid,
    supports:court,
    floorY(x,pz){
      const surface=solid.height(x,pz);
      if(surface>0&&surface<1.3)return surface;
      const depth=(pz-z-setback)/size;
      if(!court(x,pz)||Math.abs(x-.15)>1.85||depth>.48||depth<.32)return 0;
      return size*(depth>.441?.029:depth>.41?.046:.063);
    },
    constrain(p){
      if(unlocked&&age>=2.15)return;
      const dx=p.x/shellSize.x,dy=(p.y-.3)/shellSize.y,dz=(p.z-z)/shellSize.z;
      const d=Math.hypot(dx,dy,dz);
      if(d<1.035){
        const r=Math.sqrt(Math.max(0,1.035**2-dy*dy)),dir=Math.atan2(dx,dz);
        p.x=shellSize.x*r*Math.sin(dir);p.z=z+shellSize.z*r*Math.cos(dir);
      }
    },
    cat,
    update(dt,t,hero){
      if(unlocked)age+=dt;
      time.value=t;opening.value=T.MathUtils.smoothstep(age,0,2.15);
      shell.visible=!unlocked||age<2.15;
      fireworks(unlocked?age-1.15:-1);
      const step=Math.floor(t/1.6)%hops.length,u=T.MathUtils.clamp((t%1.6-.38)/.78,0,1);
      const a=hops[step],b=hops[(step+1)%hops.length],k=T.MathUtils.smoothstep(u,0,1);
      catGoal.set(T.MathUtils.lerp(a[0],b[0],k),.04+.88*Math.sin(Math.PI*u),z+T.MathUtils.lerp(a[1],b[1],k));
      let facing=Math.atan2(b[0]-a[0],b[1]-a[1]);
      const p=hero.position;
      if(unlocked&&age>=2.15&&court(p.x,p.z)&&p.y<1.65&&p.z>doorstep.z-.6&&Math.abs(p.x)<5)greeting=true;
      if(greeting){
        if(court(p.x,p.z)&&p.z>doorstep.z-.6&&Math.abs(p.x)<5)catGoal.set(p.x+1.06,0,p.z+.32);
        else catGoal.set(2,0,landing.z-.5);
        const here=cat.rescuePosition,dx=catGoal.x-here.x,dz=catGoal.z-here.z,d=Math.hypot(dx,dz);
        const k=Math.min(1,dt*3.7/Math.max(d,.001));
        catFrom.copy(here);here.x+=dx*k;here.z+=dz*k;
        solid.slide(here,catFrom,.49);
        if(d>.10){facing=Math.atan2(dx,dz);pawTime+=dt*9;}
        else facing=Math.atan2(p.x-here.x,p.z-here.z);
        const ground=this.floorY(here.x,here.z);
        const hop=d>.1?.11*Math.abs(Math.sin(pawTime)):0;
        here.y=T.MathUtils.damp(here.y,ground+.035+hop,14,dt);
      }else cat.rescuePosition.copy(catGoal);
      cat.facing+=Math.atan2(Math.sin(facing-cat.facing),Math.cos(facing-cat.facing))*(1-Math.exp(-6*dt));
      cat.wag=.72*Math.sin(t*6.3);
    }
  };
}
