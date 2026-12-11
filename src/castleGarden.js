import * as T from 'three';
import {castleLayout} from './castleIsland.js';
import {makeIslandWindGrass} from './components/StylizedWindGrass';
import {makeStylizedTrees} from './components/StylizedTrees';
import {makeFlowerField} from './castleFlowers.js';
import {chunkRandom} from './utils/infiniteTerrain';
import {worldShaderMaterial} from './utils/WorldShaderMaterial.js';
import {townWind} from './utils/townWind';

const grove=[
  [-6.3,6.8,1.05],[7.1,6.15,1.15],[-9.5,2.55,1.38],[10.0,.75,1.17],
  [-8.8,-3.75,1.22],[8.6,-4.55,1.31],[-5.65,-8.15,.98]
].map(([x,z,scale])=>({x,z:z+castleLayout.z,scale,kind:'blossom'}));

function courtGrass(x,wz){
  const z=wz-castleLayout.z,depth=(z-castleLayout.setback)/castleLayout.size;
  const edge=Math.hypot(x/castleLayout.rx,z/castleLayout.rz);
  if(edge>.987)return 0;
  // Width of the castle foundation, its round front turrets and the curved steps.
  if(depth>-.48&&depth<.482){
    const width=depth<.32?7.42:depth<.36?T.MathUtils.lerp(7.42,3.52,(depth-.32)/.04):
      T.MathUtils.lerp(3.52,1.7,(depth-.36)/.122);
    if(Math.abs(x-.1)<width+.10)return 0;
  }
  if(z>3.2&&(Math.abs(x)<1.34||Math.hypot(x/1.87,(z-8.05)/1.4)<1))return 0;
  if(Math.abs(Math.abs(x)-1.83)<.37&&(Math.abs(z-5.9)<.39||Math.abs(z-8.1)<.39))return 0;
  const bank=.5+.5*Math.sin(x*.81+z*.38)*Math.cos(z*.73);
  const trim=z>4?T.MathUtils.smoothstep(Math.abs(x),1.36,3.3):1;
  return (.47+.29*bank)*(.55+.45*trim)*(1-.36*T.MathUtils.smoothstep(edge,.90,.987));
}

function makePetalShower(parent,random){
  const geo=new T.InstancedBufferGeometry();
  // A shallow central crease and the split tip keep each turning blossom legible.
  geo.setAttribute('position',new T.Float32BufferAttribute([
    0,-.61,0,-.31,-.19,.06,-.40,.19,.09,-.26,.44,.10,-.08,.53,.06,
    .01,.38,.035,.14,.5,.06,.33,.39,.10,.39,.12,.08,.27,-.27,.04,0,.06,-.035
  ],3));
  const indices=[];for(let i=0;i<10;i++)indices.push(i,(i+1)%10,10);
  geo.setIndex(indices);
  const seeds=[],source=[],drift=[],n=610;
  for(let i=0;i<n;i++){
    const tree=grove[i%grove.length],a=random()*Math.PI*2,r=Math.sqrt(random())*2.2*tree.scale;
    source.push(tree.x+r*Math.cos(a),tree.scale*(2.95+random()*1.05),tree.z+r*Math.sin(a));
    seeds.push(random(),5.1+random()*4.7,random()*6.28,.10+random()*.15);
    drift.push(3.4+random()*6.9,(random()-.34)*6,1.6+random()*4,random());
  }
  for(const [key,arr,size] of [['source',source,3],['seed',seeds,4],['drift',drift,4]])
    geo.setAttribute(key,new T.InstancedBufferAttribute(new Float32Array(arr),size));
  geo.instanceCount=n;
  const age={value:0};
  const material=worldShaderMaterial({uniforms:{age,...T.UniformsUtils.clone(T.UniformsLib.fog)},fog:true,side:T.DoubleSide,
    vertexShader:`
      #include <fog_pars_vertex>
      attribute vec3 source;attribute vec4 seed,drift;uniform float age;varying vec3 color;
      void main(){
        float k=fract(age/seed.y+seed.x),spin=age*(1.5+drift.w)+seed.z;
        float radius=sin(3.14159*k);
        vec3 p=source+vec3(k*drift.x+radius*sin(spin)*.77,
           -k*(source.y-.08)+radius*drift.z+.38*radius*sin(k*9.+seed.z),
           k*(drift.y+drift.x*${townWind.z})+radius*cos(spin*.87)*.94);
        vec3 petal=position*seed.w*smoothstep(0.,.07,k)*(1.-smoothstep(.82,1.,k))*smoothstep(0.,.85,age);
        float roll=.61*spin+cos(k*12.+seed.z),yaw=spin*.81;
        petal.xy=mat2(cos(roll),sin(roll),-sin(roll),cos(roll))*petal.xy;
        petal.xz=mat2(cos(yaw),sin(yaw),-sin(yaw),cos(yaw))*petal.xz;
        color=mix(vec3(.87,.33,.48),vec3(1.,.80,.78),drift.w)*(.90+.15*cos(yaw)+position.y*.12);
        vec4 mvPosition=modelViewMatrix*vec4(p+petal,1.);gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader:`
      #include <fog_pars_fragment>
      varying vec3 color;
      void main(){gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`});
  const mesh=new T.Mesh(geo,material);mesh.name='CastleCherryPetals';mesh.frustumCulled=false;mesh.visible=false;parent.add(mesh);
  let since=null;
  return {
    arrive(){if(since===null)since=performance.now();},
    reset(){since=null;mesh.visible=false;},
    update(){if(since!==null){mesh.visible=true;age.value=(performance.now()-since)/1000;}}
  };
}

// The distant GLBs store the turf, ruins and trees as separate mesh primitives.
// Sample the upward grassy triangles in world space so blossoms also grow on sloping caps.
function distantSamples(group,random){
  const samples=[],a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),d=new T.Vector3(),cross=new T.Vector3();
  group.updateWorldMatrix(true,true);
  for(const island of group.children.filter(node=>node.name==='DistantIsland'))island.traverse(node=>{
    if(node.material?.name!=='L1_Island')return;
    const {position,normal}=node.geometry.attributes,indices=node.geometry.index;
    const count=indices?.count??position.count;
    for(let i=0;i<count;i+=3){
      const ia=indices?indices.getX(i):i,ib=indices?indices.getX(i+1):i+1,ic=indices?indices.getX(i+2):i+2;
      if(Math.min(position.getY(ia),position.getY(ib),position.getY(ic))<-.018||normal.getY(ia)<.65)continue;
      a.fromBufferAttribute(position,ia).applyMatrix4(node.matrixWorld);
      b.fromBufferAttribute(position,ib).applyMatrix4(node.matrixWorld).sub(a);
      c.fromBufferAttribute(position,ic).applyMatrix4(node.matrixWorld).sub(a);
      const n=Math.floor(cross.crossVectors(b,c).length()*1.15+random());
      for(let j=0;j<n;j++){
        const u=Math.sqrt(random()),v=random();
        d.copy(a).addScaledVector(b,u*(1-v)).addScaledVector(c,u*v);
        samples.push([d.x,d.y,d.z,.22+random()*.19]);
      }
    }
  });
  return samples;
}

export function makeCastleGarden(scene,island,samples,scope){
  const root=new T.Group();root.name='CastleSpringGarden';scene.add(root);
  const random=chunkRandom(9,412),field=makeFlowerField(root,random);
  field.bloom(Date.now());
  const grass=makeIslandWindGrass(root,island.lawn,9,courtGrass,(i,x,y,z,h)=>{
    if(i%7===0)samples.push([x,y,z,h]);
  });
  field.plant(samples);
  const trees=makeStylizedTrees(root,()=>0);
  trees.add(root,grove);
  const petals=makePetalShower(root,random);
  scope.add(()=>{
    root.traverse(o=>{
      if(o.isInstancedMesh)scope.own(o);
      if(o.geometry)scope.own(o.geometry);
      for(const m of [o.material,o.customDepthMaterial]){
        if(m){scope.own(m);if(m.map)scope.own(m.map);}
      }
    });
    root.removeFromParent();
  });
  return {
    arrive:petals.arrive,
    resetPetals:petals.reset,
    plantDistant(group){field.plant(distantSamples(group,random),true);},
    update(t,hero,cat,sun){
      grass(t,hero,cat,sun);trees.update(t,hero.position,sun);
      field.update(t);petals.update();
    }
  };
}
