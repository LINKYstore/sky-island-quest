import * as T from 'three';
import {worldShaderMaterial} from './utils/WorldShaderMaterial.js';
import {chunkRandom} from './utils/infiniteTerrain';
import {townWind} from './utils/townWind';

const palette=['#e78293','#f0a464','#edcd6b','#f7efd7','#a591dc','#79badd','#de9fc5'];
const tau=2*Math.PI;

// Y is the fraction of the stalk height. Petal offsets above the calyx are in metres.
function flowerShape(variety,distant){
  const p=[],detail=[],indices=[];
  function vertex(x,y,z,part,shade){
    const index=p.length/3;p.push(x,y,z);detail.push(part,shade);return index;
  }
  function petalVertex(a,r,w,y,part,shade){
    return vertex(Math.cos(a)*r-Math.sin(a)*w,y,Math.sin(a)*r+Math.cos(a)*w,part,shade);
  }
  for(const a of distant?[0]:[0,Math.PI/2]){
    const x=.009*Math.cos(a),z=.009*Math.sin(a);
    const b=vertex(-x,0,-z,0,.25);
    vertex(x,0,z,0,.25);vertex(-x*.64,1,-z*.64,0,1);vertex(x*.64,1,z*.64,0,1);
    indices.push(b,b+1,b+2,b+2,b+1,b+3);
  }
  if(distant){
    const center=vertex(0,1.026,0,3,1);
    for(let i=0;i<10;i++){
      petalVertex(i*tau/10,i%2?.048:.13,0,i%2?1.02:1.042,2,i%2?.72:1.);
      indices.push(center,center+1+i,center+1+(i+1)%10);
    }
  }else{
    for(const [a,y] of [[.5,.35],[3.3,.58]]){
      const b=petalVertex(a,0,0,y,1,.2);
      petalVertex(a,.07,-.026,y+.04,1,.5);petalVertex(a,.143,0,y+.15,1,1);
      petalVertex(a,.07,.026,y+.05,1,.76);indices.push(b,b+1,b+2,b,b+2,b+3);
    }
    const petals=[7,5,6][variety],length=[.122,.136,.105][variety],width=[.028,.058,.041][variety];
    const cup=[.018,.057,.092][variety];
    for(let i=0;i<petals;i++){
      const a=tau*i/petals;
      const b=petalVertex(a,.012,0,1,2,.4);
      petalVertex(a,length*.57,-width,1+cup*.68,2,.74);
      petalVertex(a,length*.94,-width*.55,1+cup,2,.96);
      petalVertex(a,length,0,1+cup*.93,2,1);
      petalVertex(a,length*.94,width*.55,1+cup,2,.93);
      petalVertex(a,length*.57,width,1+cup*.68,2,.78);
      petalVertex(a,length*.59,0,1+cup*.39,2,.86);
      for(let j=0;j<6;j++)indices.push(b+j,b+(j+1)%6,b+6);
    }
    const center=vertex(0,1.021,0,3,1);
    for(let i=0;i<8;i++)petalVertex(i*tau/8,.031,0,1.008,3,.76);
    for(let i=0;i<8;i++)indices.push(center,center+1+i,center+1+(i+1)%8);
  }
  const geo=new T.InstancedBufferGeometry();
  geo.setIndex(indices);geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geo.setAttribute('detail',new T.Float32BufferAttribute(detail,2));
  return geo;
}

export function makeFlowerField(parent,random){
  const windTime={value:0},bloomAge={value:-1},batches=[];
  const material=worldShaderMaterial({
    side:T.DoubleSide,fog:true,
    uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),windTime,bloomAge},
    vertexShader:`
      #include <fog_pars_vertex>
      attribute vec4 root,habit;
      attribute vec3 tint;
      attribute vec2 detail;
      uniform float windTime,bloomAge;
      varying vec3 col;
      void main(){
        float t=smoothstep(habit.x,habit.x+habit.y,bloomAge);
        if(t<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
        vec3 p=position;
        float h=min(p.y,1.);
        float angle=habit.z;
        if(detail.x>=2.){
          float tilt=.47+.32*sin(angle*2.);
          float spread=mix(.08,1.,t);
          vec3 head=vec3(p.x*spread,p.y-1.+(1.-t)*length(p.xz)*.88,p.z*spread)*habit.w;
          p=vec3(head.x,root.w+head.y*cos(tilt)-head.z*sin(tilt),head.y*sin(tilt)+head.z*cos(tilt));
        }else p.y*=root.w;
        p.xz=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*p.xz;
        vec2 breeze=vec2(${townWind.x},${townWind.z});
        float gust=sin(dot(root.xz,breeze)*${townWind.waveNumber}-windTime*${townWind.speed}+.6*sin(root.z*.21-windTime*.48));
        p.xz+=h*h*root.w*(breeze*(.12+.15*gust)+vec2(.045*sin(windTime*3.6+angle),.036*cos(windTime*3.+angle)));
        p.y*=mix(.18,1.,t);
        vec3 leaf=mix(vec3(.074,.18,.13),vec3(.20,.34,.18),detail.y);
        vec3 pigment=detail.x<1.5?leaf:detail.x<2.5?tint:vec3(1.,.63,.16);
        col=pigment*mix(.71,1.20,detail.y)+vec3(.036,.021,.03)*h;
        vec4 mvPosition=viewMatrix*vec4(root.xyz+p,1.);
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader:`
      #include <fog_pars_fragment>
      varying vec3 col;
      void main(){
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`
  });
  let start=null,season=0;
  // Late-loading distant islands use the same opening clock as the meadow.
  function schedule(mesh,index){
    const times=mesh.geometry.attributes.habit,draw=chunkRandom(season,index+71);
    for(let i=0;i<times.count;i++)times.setX(i,draw()*(60-times.getY(i)));
    times.needsUpdate=true;
  }
  function plant(samples,distant=false){
    // Colour drifts follow the ground, with individual blooms interspersed through each drift.
    const colors=palette.map(v=>new T.Color(v));
    const groups=distant?1:3;
    for(let variety=0;variety<groups;variety++){
      const roots=[],habits=[],tints=[];
      for(let i=variety;i<samples.length;i+=groups){
        const [x,y,z,blade]=samples[i];
        const height=blade*(.91+random()*.26)+.075;
        const patch=3.4+1.6*Math.sin(x*.6+z*.24)+1.6*Math.sin(z*.83-x*.11);
        const color=colors[random()<.32?Math.floor(random()*colors.length):Math.min(colors.length-1,Math.round(patch))];
        const duration=1.8+random()*2.3;
        roots.push(x,y,z,height);
        habits.push(0,duration,random()*tau,(distant?1.28:.83)+(random()+random())*.26);
        tints.push(color.r,color.g,color.b);
      }
      if(!roots.length)continue;
      const g=flowerShape(variety,distant);
      for(const [name,arr,size] of [['root',roots,4],['habit',habits,4],['tint',tints,3]])
        g.setAttribute(name,new T.InstancedBufferAttribute(new Float32Array(arr),size));
      g.instanceCount=roots.length/4;
      const mesh=new T.Mesh(g,material);mesh.name=distant?'DistantWildflowers':'MeadowWildflowers';
      mesh.frustumCulled=false;mesh.visible=bloomAge.value>=0;parent.add(mesh);batches.push(mesh);
      if(start!==null)schedule(mesh,batches.length-1);
    }
  }
  return {
    plant,
    bloom(timestamp){
      if(start!==null)return false;
      season=timestamp>>>0;
      start=performance.now()-T.MathUtils.clamp(Date.now()-timestamp,0,60000);
      batches.forEach(schedule);
      return true;
    },
    update(t){
      windTime.value=t;
      if(start===null)return;
      bloomAge.value=Math.min(60,(performance.now()-start)/1000);
      for(const m of batches)m.visible=true;
    }
  };
}
