import {worldShaderMaterial} from '../utils/WorldShaderMaterial.js';
import * as T from 'three';
import {townWind} from '../utils/townWind';
import {chunkRandom} from '../utils/infiniteTerrain';
import {snowCoverGLSL} from '../snowEcology.js';
import {chapterProfiles} from '../art/chapterProfiles.js';

const CELL_SIZE = 5;
const CELLS = 9;
const BLADES_PER_CELL = 1100;

type GrassSurface = (x: number, z: number, random: number) => number;
type IslandTriangle = {a: T.Vector3; b: T.Vector3; c: T.Vector3; end: number};

const vertexShader = /* glsl */ `
  #include <fog_pars_vertex>
  #ifdef GRASS_SHADOWS
    #include <common>
    #include <shadowmap_pars_vertex>
  #endif
  attribute vec4 aBlade;
  attribute vec3 aShape;
  uniform float uTime;
  uniform vec3 uPlayerPos, uCatPos, uPlayerTrail, uCatTrail, uLightDir;
  uniform float uCatVisible, uStreaming, snowMeltProgress;
  varying float vTip, vShade, vGust, vSnow, vTransmission;
  ${snowCoverGLSL}

  float hash(vec2 p) {
    vec3 q=fract(vec3(p.xyx)*.1031);
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float noise(vec2 p) {
    vec2 i=floor(p), f=fract(p);
    vec2 w=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),w.x),
               mix(hash(i+vec2(0.,1.)),hash(i+1.),w.x),w.y);
  }
  vec2 press(vec3 root, vec3 actor, vec3 trail, float radius) {
    vec2 travel=trail.xz-actor.xz;
    float along=clamp(dot(root.xz-actor.xz,travel)/max(dot(travel,travel),.0001),0.,1.);
    vec2 outward=root.xz-mix(actor.xz,trail.xz,along);
    float d=length(outward);
    float contact=(1.-smoothstep(.13,radius,d))*(1.-.76*along*along);
    contact*=1.-smoothstep(.25,1.4,abs(actor.y-root.y));
    return outward/max(d,.055)*contact;
  }
  void main() {
    vec3 root=aBlade.xyz;
    float h=aBlade.w;
    if(uStreaming>.5) {
      float r=distance(root.xz,uPlayerPos.xz);
      h*=1.-smoothstep(14.+aShape.z*2.,19.8,r);
    }
    if(h<.02) {
      gl_Position=vec4(2.,2.,2.,1.);
      return;
    }

    vSnow=0.;
    #ifdef FROZEN_GRASS
      vSnow=snowCover(root.xz,snowMeltProgress);
      h*=mix(1.,.27,vSnow);
    #endif
    vec2 breeze=vec2(${townWind.x},${townWind.z});
    vec2 windSpace=vec2(dot(root.xz,breeze),dot(root.xz,vec2(-breeze.y,breeze.x)));
    float large=noise((windSpace-vec2(uTime*3.25,uTime*.3))*vec2(.19,.08));
    float wave=sin(windSpace.x*${townWind.waveNumber}-uTime*${townWind.speed}+large*3.9);
    float ripple=smoothstep(-.75,.95,wave)*mix(.6,1.,large);
    float flutter=noise(root.xz*2.8+vec2(uTime*5.2,-uTime*3.6))-.5;
    vec2 wind=breeze*(.12+ripple*.71+flutter*.16)+vec2(-.414,.91)*flutter*.14;

    vec2 push=press(root,uPlayerPos,uPlayerTrail,1.30)*1.48;
    if(uCatVisible>.5)push+=press(root,uCatPos,uCatTrail,.76)*.85;

    vec2 axis=vec2(cos(aShape.x),sin(aShape.x));
    vec2 normal=vec2(-axis.y,axis.x);
    float t=position.y;
    vec2 bend=normal*(position.z*.85)+t*t*(wind+push);
    vec3 blade=root+vec3(axis.x*position.x*aShape.y+ bend.x*h,
                         t*h*(1.-min(.54,t*dot(wind+push,wind+push)*.24)),
                         axis.y*position.x*aShape.y+ bend.y*h);
    vec3 viewDir=normalize(cameraPosition-blade);
    float back=smoothstep(.08,.84,dot(uLightDir,-viewDir));
    vTransmission=back*(.45+.55*abs(dot(normal,uLightDir.xz)));
    vTip=t;
    vGust=ripple;
    vShade=aShape.z;
    vec4 mvPosition=viewMatrix*vec4(blade,1.);
    gl_Position=projectionMatrix*mvPosition;
    #include <fog_vertex>
    #ifdef GRASS_SHADOWS
      vec4 worldPosition=vec4(blade+vec3(0.,.035,0.),1.);
      vec3 transformedNormal=mat3(viewMatrix)*vec3(0.,1.,0.);
      #include <shadowmap_vertex>
    #endif
  }
`;

const fragmentShader = /* glsl */ `
  #include <fog_pars_fragment>
  #ifdef GRASS_SHADOWS
    #include <common>
    #include <packing>
    #include <lights_pars_begin>
    #include <shadowmap_pars_fragment>
    #include <shadowmask_pars_fragment>
  #endif
  uniform vec3 uRootColor, uMidColor, uTipColor;
  varying float vTip, vShade, vGust, vSnow, vTransmission;

  void main() {
    vec3 pigment=mix(uRootColor,uMidColor,smoothstep(0.,.66,vTip));
    float tip=smoothstep(.46,1.,vTip);
    pigment=mix(pigment,uTipColor,tip*(.58+.29*vGust));
    pigment*=mix(.68,1.27,vShade)*mix(.94,1.16,vGust);
    pigment+=vec3(.36,.24,.072)*tip*tip*vTransmission;
    vec3 frost=mix(vec3(.27,.41,.44),vec3(.86,.95,1.),smoothstep(.04,.9,vTip));
    gl_FragColor=vec4(mix(pigment,frost,vSnow*.92),1.);
    #ifdef GRASS_SHADOWS
      gl_FragColor.rgb*=mix(.63,1.,getShadowMask());
    #endif
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

function createGrass(scene: T.Object3D, count: number, streaming: boolean, level: number) {
  const geometry = new T.InstancedBufferGeometry();
  const vertices: number[] = [], indices: number[] = [];

  // Five segments, with one shared point at the tapered tip.
  for (let i = 0; i < 5; i++) {
    const t = i / 5;
    const width = .5 * (1 - Math.pow(t, 1.35));
    const curve = .33 * t * t;
    vertices.push(-width,t,curve,width,t,curve);
    const a = i * 2;
    indices.push(a,a+1,a+2);
    if (i < 4) indices.push(a+1,a+3,a+2);
  }
  vertices.push(0,1,.33);
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices,3));
  geometry.setIndex(indices);
  geometry.instanceCount = count;
  const blades = new T.InstancedBufferAttribute(new Float32Array(count * 4),4);
  const shapes = new T.InstancedBufferAttribute(new Float32Array(count * 3),3);
  if (streaming) {
    blades.setUsage(T.DynamicDrawUsage);
    shapes.setUsage(T.DynamicDrawUsage);
  }
  geometry.setAttribute('aBlade',blades);
  geometry.setAttribute('aShape',shapes);

  const cooler = level >= 4 && level !== 7;
  const colors=chapterProfiles[level]?.grass;
  const vectors = () => ({value:new T.Vector3()});
  const uniforms = {
    ...T.UniformsUtils.clone(T.UniformsLib.fog),
    ...(streaming?T.UniformsUtils.clone(T.UniformsLib.lights):{}),
    uTime:{value:0},uPlayerPos:vectors(),uPlayerTrail:vectors(),uCatPos:vectors(),uCatTrail:vectors(),
    uCatVisible:{value:0},uStreaming:{value:streaming?1:0},uLightDir:vectors(),
    snowMeltProgress:{value:0},
    uRootColor:{value:new T.Color(colors?.[0]??(cooler?0x303753:0x3f5826))},
    uMidColor:{value:new T.Color(colors?.[1]??(cooler?0x657b86:0x849e42))},
    uTipColor:{value:new T.Color(colors?.[2]??(cooler?0xaac1aa:0xd8d775))},
  };
  const material = worldShaderMaterial({
    uniforms, vertexShader, fragmentShader, fog:true, side:T.DoubleSide,
    lights:streaming,
    defines:streaming?{GRASS_SHADOWS:1}:level===2?{FROZEN_GRASS:1}:{},
  });
  const mesh = new T.Mesh(geometry,material);
  mesh.name = 'IslandGrass';
  mesh.receiveShadow=streaming;
  mesh.frustumCulled = false;
  scene.add(mesh);

  function plant(i: number,x: number,y: number,z: number,scale: number,random: () => number) {
    const height = (.45 + random() * .50) * scale;
    blades.setXYZW(i,x,y,z,height);
    shapes.setXYZ(i,random()*Math.PI*2,.027+random()*.047,random());
    return height;
  }

  let previous = -Infinity;
  const lightTarget = new T.Vector3();
  function track(position: T.Vector3, head: T.Vector3, tail: T.Vector3, dt: number) {
    if (head.distanceToSquared(position)>9 || !Number.isFinite(previous)) tail.copy(position);
    head.copy(position);
    tail.lerp(head,1-Math.exp(-dt*5.5));
    const length=tail.distanceTo(head);
    if(length>1.2)tail.lerp(head,1-1.2/length);
  }
  function update(time: number, player: T.Object3D, cat: T.Object3D, sun: T.DirectionalLight) {
    const dt=Math.max(0,Math.min(.065,time-previous));
    const {uTime,uPlayerPos,uPlayerTrail,uCatPos,uCatTrail,uCatVisible,uLightDir}=uniforms;
    uTime.value=time;
    track(player.position,uPlayerPos.value,uPlayerTrail.value,dt);
    track(cat.position,uCatPos.value,uCatTrail.value,dt);
    uCatVisible.value=cat.visible?1:0;
    sun.target.getWorldPosition(lightTarget);
    sun.getWorldPosition(uLightDir.value).sub(lightTarget).normalize();
    previous=time;
  }

  return {blades,shapes,plant,update};
}

export function makeStreamingWindGrass(scene: T.Scene, surface: GrassSurface, height: (x:number,z:number)=>number) {
  const {blades,shapes,plant,update} = createGrass(scene,CELLS*CELLS*BLADES_PER_CELL,true,3);
  const cellX = new Array<number>(CELLS*CELLS).fill(Infinity);
  const cellZ = cellX.slice();
  let centerX=Infinity,centerZ=Infinity;
  const wrap=(i:number)=>(i%CELLS+CELLS)%CELLS;

  return (time: number, player: T.Object3D, cat: T.Object3D, sun: T.DirectionalLight) => {
    const cx=Math.floor(player.position.x/CELL_SIZE),cz=Math.floor(player.position.z/CELL_SIZE);
    if (cx!==centerX || cz!==centerZ) {
      centerX=cx;centerZ=cz;
      const half=(CELLS-1)/2;
      for (let z=cz-half;z<=cz+half;z++) for (let x=cx-half;x<=cx+half;x++) {
        const cell=wrap(z)*CELLS+wrap(x);
        if (cellX[cell]===x && cellZ[cell]===z) continue;
        cellX[cell]=x;cellZ[cell]=z;
        const random=chunkRandom(x+863,z-167);
        const offset=cell*BLADES_PER_CELL;
        const cols=33, rows=Math.ceil(BLADES_PER_CELL/cols);
        for (let i=0;i<BLADES_PER_CELL;i++) {
          const wx=(x+(i%cols+random())/cols)*CELL_SIZE;
          const wz=(z+(Math.floor(i/cols)+random())/rows)*CELL_SIZE;
          const scale=surface(wx,wz,random());
          plant(offset+i,wx,scale>0?height(wx,wz)-.026:0,wz,scale,random);
        }
        blades.addUpdateRange(offset*4,BLADES_PER_CELL*4);
        shapes.addUpdateRange(offset*3,BLADES_PER_CELL*3);
      }
      blades.needsUpdate=true;
      shapes.needsUpdate=true;
    }
    update(time,player,cat,sun);
  };
}

export function makeIslandWindGrass(scene:T.Object3D, ground:T.Mesh, level:number, surface:GrassSurface,
  onPlant?:(index:number,x:number,y:number,z:number,height:number)=>void) {
  const count=level<=2?60000:14000;
  const {plant,update}=createGrass(scene,count,false,level);
  const points=ground.geometry.getAttribute('position');
  ground.geometry.computeBoundingBox();
  const top=ground.geometry.boundingBox!.max.y;
  const triangles:IslandTriangle[]=[];
  let area=0;
  ground.updateWorldMatrix(true,false);
  for (let i=0;i<points.count;i+=3) {
    if (Math.min(points.getY(i),points.getY(i+1),points.getY(i+2))<top-.001) continue;
    const a=new T.Vector3().fromBufferAttribute(points,i).applyMatrix4(ground.matrixWorld);
    const b=new T.Vector3().fromBufferAttribute(points,i+1).applyMatrix4(ground.matrixWorld);
    const c=new T.Vector3().fromBufferAttribute(points,i+2).applyMatrix4(ground.matrixWorld);
    area+=new T.Triangle(a,b,c).getArea();
    triangles.push({a,b,c,end:area});
  }
  const random=chunkRandom(level,79);
  for (let i=0,attempt=0;i<count&&attempt<count*4;attempt++) {
    const pick=random()*area;
    const {a,b,c}=triangles.find(t=>pick<t.end)!;
    const u=Math.sqrt(random()),v=random();
    const x=(1-u)*a.x+u*((1-v)*b.x+v*c.x);
    const z=(1-u)*a.z+u*((1-v)*b.z+v*c.z);
    const scale=surface(x,z,random());
    if(scale<=0)continue;
    const y=a.y-.018;
    const height=plant(i,x,y,z,scale,random);
    onPlant?.(i,x,y,z,height);
    i++;
  }
  return update;
}
