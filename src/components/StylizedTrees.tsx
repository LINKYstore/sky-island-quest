import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {chunkRandom} from '../utils/infiniteTerrain';
import {snowCoverGLSL} from '../snowEcology.js';

const varieties = {
  oak:     {height:4.55, spread:2.05, girth:.29, branches:6, cards:42, colors:[0x334629,0x668548,0xc1c969]},
  bush:    {height:2.45, spread:1.43, girth:.16, branches:5, cards:30, colors:[0x37533e,0x779b62,0xd0d88e]},
  blossom: {height:3.33, spread:1.79, girth:.18, branches:5, cards:35, colors:[0x845267,0xd18d9e,0xffd7be]},
  gold:    {height:3.26, spread:1.71, girth:.19, branches:5, cards:35, colors:[0x806338,0xc5a15c,0xfbe2a0]},
};
type Variety = keyof typeof varieties;
type Placement = {x:number; z:number; scale:number; kind:Variety};
type Emitter = {x:number; y:number; z:number; scale:number; seed:number; pink:boolean};
const TAU=Math.PI*2;

// A single cutout atlas is shared by the visible leaves and their shadow pass.
function leafTexture() {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d')!;
  const random=chunkRandom(84,17);

  for(let i=0;i<79;i++){
    const angle=i*2.39996+random()*.3;
    const radius=Math.sqrt(i/79)*96*(.85+random()*.18);
    const x=128+Math.cos(angle)*radius;
    const y=130+Math.sin(angle)*radius*.91;
    const length=13+random()*24;
    const width=length*(.23+random()*.13);
    const shade=Math.round(168+random()*69);
    ctx.save();ctx.translate(x,y);ctx.rotate(angle+Math.PI/2+(random()-.5)*1.7);
    const fill=ctx.createLinearGradient(-width,0,width,0);
    fill.addColorStop(0,'rgb('+[shade-18,shade-18,shade-18].join(',')+')');
    fill.addColorStop(1,'rgb('+[shade,shade,shade].join(',')+')');
    ctx.fillStyle=fill;
    ctx.beginPath();
    ctx.moveTo(0,length*.43);
    ctx.bezierCurveTo(-width,length*.2,-width*.88,-length*.25,0,-length*.57);
    ctx.bezierCurveTo(width*.85,-length*.26,width,length*.16,0,length*.43);
    ctx.fill();
    ctx.strokeStyle='rgba(245,245,245,.34)';ctx.lineWidth=.8;
    ctx.beginPath();ctx.moveTo(0,length*.30);ctx.quadraticCurveTo(-width*.13,0,0,-length*.43);ctx.stroke();
    ctx.restore();
  }

  const texture=new T.CanvasTexture(canvas);
  texture.anisotropy=4;
  return texture;
}

function taperedBranch(curve:T.CatmullRomCurve3, radius:number, segments:number, sides:number, flared=false) {
  const frames=curve.computeFrenetFrames(segments,false);
  const vertices:number[]=[],indices:number[]=[];
  const point=new T.Vector3();
  for(let j=0;j<=segments;j++){
    const t=j/segments,center=curve.getPointAt(t);
    for(let k=0;k<sides;k++){
      const a=k*TAU/sides;
      const root=flared?Math.pow(1-t,9)*(.47+.23*Math.cos(a*3+.7)):0;
      const r=radius*(.055+.945*Math.pow(1-t,.82)+root);
      point.copy(center).addScaledVector(frames.normals[j],Math.cos(a)*r)
        .addScaledVector(frames.binormals[j],Math.sin(a)*r);
      vertices.push(point.x,point.y,point.z);
      if(j<segments){
        const p=j*sides+k,q=j*sides+(k+1)%sides;
        indices.push(p,q,p+sides,q,q+sides,p+sides);
      }
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  return geometry;
}

function treeGeometry(kind:Variety){
  const shape=varieties[kind];
  const seed=kind==='oak'?51:kind==='bush'?27:kind==='blossom'?78:19;
  const random=chunkRandom(seed,41);
  const {height,spread,girth,branches,cards}=shape;
  const vector=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
  const trunk=new T.CatmullRomCurve3([
    vector(0,-.37,0),vector(.06,height*.23,.03),vector(-.12,height*.50,.09),
    vector(.20,height*.76,-.16),vector(.10,height,0),
  ]);
  const bark=[taperedBranch(trunk,girth,10,9,true)];
  const clusters=[vector(.18,height*.94,-.03)];
  for(let j=0;j<branches;j++){
    const angle=j*2.39996+(random()-.5)*.52;
    const dx=Math.cos(angle),dz=Math.sin(angle);
    const base=trunk.getPoint(.42+random()*.27);
    const extent=spread*(.63+random()*.31);
    const y=height*(.74+random()*.25);
    const end=vector(dx*extent,y,dz*extent);
    const curve=new T.CatmullRomCurve3([
      base,vector(dx*extent*.55,base.y+(y-base.y)*.29,dz*extent*.55),
      end,
    ]);
    bark.push(taperedBranch(curve,girth*(.42+random()*.17),6,6));
    const twigBase=curve.getPoint(.58);
    const twigEnd=end.clone().multiplyScalar(.86).add(vector(-dz*.58,height*.16,dx*.58));
    bark.push(taperedBranch(new T.CatmullRomCurve3([
      twigBase,twigBase.clone().lerp(twigEnd,.55).add(vector(0,.03,0)),twigEnd,
    ]),girth*.21,4,5));
    clusters.push(end.lerp(twigEnd,.3));
  }

  const positions:number[]=[],normals:number[]=[],uvs:number[]=[],shade:number[]=[],indices:number[]=[];
  const radial=new T.Vector3(),position=new T.Vector3(),center=new T.Vector3();
  const crownCenter=vector(.02,height*.82,0);
  for(let i=0;i<cards;i++){
    const cluster=clusters[i%clusters.length];
    const a=random()*TAU;
    const size=spread*(.71+random()*.54);
    center.copy(cluster).add(vector(Math.cos(a)*spread*.40,(random()-.19)*height*.26,Math.sin(a)*spread*.40));
    const azimuth=a+i*1.618;
    const tilt=.28+random()*1.08;
    const across=vector(Math.cos(azimuth),0,Math.sin(azimuth)).multiplyScalar(size);
    const up=vector(-Math.sin(azimuth)*Math.cos(tilt),Math.sin(tilt),Math.cos(azimuth)*Math.cos(tilt))
      .multiplyScalar(size*(.75+random()*.27));
    const openness=.34+random()*.66;
    const base=i*4;
    for(const [u,v] of [[0,0],[1,0],[0,1],[1,1]]){
      position.copy(center).addScaledVector(across,u-.5).addScaledVector(up,v-.5);
      radial.copy(position).sub(crownCenter).normalize();
      positions.push(position.x,position.y,position.z);
      normals.push(radial.x,radial.y,radial.z);
      uvs.push(u,v);
      shade.push(openness,Math.min(1,.38+position.distanceTo(crownCenter)/(spread*2.6)));
    }
    indices.push(base,base+1,base+2,base+2,base+1,base+3);
  }
  const leaves=new T.BufferGeometry();
  leaves.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  leaves.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  leaves.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
  leaves.setAttribute('aLeaf',new T.Float32BufferAttribute(shade,2));
  leaves.setIndex(indices);
  const branchesGeometry=mergeGeometries(bark)!;
  for(const geometry of bark)geometry.dispose();
  return {branches:branchesGeometry,leaves};
}

const windGLSL=/* glsl */`
  attribute vec2 aLeaf;
  uniform float uTime;
  vec3 foliageWind(vec3 point, vec3 root) {
    float band=dot(root.xz+point.xz,vec2(.91,.414))*.73-uTime*2.85;
    float swell=sin(band+.9*sin(root.z*.16-uTime*.49));
    float flutter=sin(uTime*6.1+point.y*3.9+point.x*4.6+root.x*.21);
    float edge=aLeaf.y*aLeaf.y;
    return vec3(.105*swell+.035*flutter,.046*swell+.020*flutter,.052*swell-.027*flutter)*edge;
  }
`;
const vertexWind=/* glsl */`
  #include <begin_vertex>
  vec3 leafRoot=(modelMatrix*instanceMatrix[3]).xyz;
  vec3 gust=foliageWind(position,leafRoot);
  vec3 treeSpaceGust=vec3(dot(normalize(instanceMatrix[0].xyz),gust),gust.y,
                         dot(normalize(instanceMatrix[2].xyz),gust));
  transformed+=treeSpaceGust;
`;

export function makeStylizedTrees(scene:T.Scene|T.Group, height:(x:number,z:number)=>number, frozen=false){
  const uTime={value:0},uSnow={value:0};
  const uSun={value:new T.Vector3(-.49,.75,-.43).normalize()};
  const texture=leafTexture();
  const bark=new T.MeshStandardMaterial({color:0x806353,roughness:.97});
  const leafDepth=new T.MeshDepthMaterial({map:texture,alphaTest:.45,side:T.DoubleSide});
  leafDepth.onBeforeCompile=shader=>{
    shader.uniforms.uTime=uTime;
    shader.vertexShader=windGLSL+shader.vertexShader.replace('#include <begin_vertex>',vertexWind);
  };
  const prototypes=new Map<Variety,ReturnType<typeof treeGeometry>&{material:T.MeshStandardMaterial}>();

  function prototype(kind:Variety){
    const existing=prototypes.get(kind);
    if(existing)return existing;
    const palette=varieties[kind].colors.map(rgb=>({value:new T.Color(rgb)}));
    const material=new T.MeshStandardMaterial({
      map:texture,side:T.DoubleSide,alphaTest:.45,roughness:1,
      defines:frozen?{FROZEN_CANOPY:1}:{},
    });
    material.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,{uTime,uSnow,uSun,uInner:palette[0],uMiddle:palette[1],uRim:palette[2]});
      const varyings='varying vec3 vLeafNormal,vLeafWorld,vTreeRoot; varying vec2 vCanopy;\n';
      shader.vertexShader=windGLSL+varyings+shader.vertexShader.replace('#include <begin_vertex>',vertexWind+/* glsl */`
        vLeafNormal=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);
        vLeafWorld=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
        vTreeRoot=leafRoot;
        vCanopy=aLeaf;
      `);
      shader.fragmentShader=varyings+/* glsl */`
        uniform vec3 uSun,uInner,uMiddle,uRim;
        uniform float uSnow;
        ${snowCoverGLSL}
      `+shader.fragmentShader.replace('#include <color_fragment>',/* glsl */`
        #include <color_fragment>
        vec3 canopyNormal=normalize(vLeafNormal);
        float sunlight=dot(canopyNormal,uSun);
        float lit=smoothstep(-.45,.63,sunlight+vCanopy.x*.36);
        float gold=smoothstep(.22,1.,sunlight)*(.48+.48*vCanopy.y);
        vec3 pigment=mix(uInner,uMiddle,lit);
        pigment=mix(pigment,uRim,gold);
        float transmission=smoothstep(.0,.88,dot(normalize(vLeafWorld-cameraPosition),uSun))
          *smoothstep(.08,.9,vCanopy.y);
        float leafTone=mix(.63,1.12,diffuseColor.r);
        float snow=0.;
        #ifdef FROZEN_CANOPY
          snow=snowCover(vTreeRoot.xz,uSnow)*smoothstep(.08,.77,canopyNormal.y);
        #endif
        diffuseColor.rgb=mix(pigment*leafTone,vec3(.76,.87,.94)*leafTone,snow);
      `).replace('#include <emissivemap_fragment>',/* glsl */`
        #include <emissivemap_fragment>
        totalEmissiveRadiance+=mix(pigment,uRim,.68)*(.085+.31*transmission*vCanopy.x)*(1.-snow*.72);
      `);
    };
    const tree={...treeGeometry(kind),material};
    prototypes.set(kind,tree);
    return tree;
  }

  const particleGeo=new T.BufferGeometry();
  particleGeo.setAttribute('position',new T.Float32BufferAttribute([
    0,-.5,0,-.31,-.15,0,-.23,.23,.02,0,.5,.07,.30,.15,0,.28,-.16,0,0,.04,.095,
  ],3));
  particleGeo.setIndex([0,1,6,1,2,6,2,3,6,3,4,6,4,5,6,5,0,6]);
  const particles=new T.InstancedMesh(particleGeo,new T.MeshBasicMaterial({side:T.DoubleSide}),24);
  particles.name='FallingLeaves';
  particles.frustumCulled=false;
  particles.count=0;particles.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(particles);
  const gold=new T.Color(0xffd982).multiplyScalar(1.4),pink=new T.Color(0xffbcb7).multiplyScalar(1.3);
  const emitters=new Set<Emitter>();
  const dummy=new T.Object3D(),target=new T.Vector3();

  function add(parent:T.Group|T.Scene, placements:Placement[]){
    // The parent is either the scene or a translated, axis-aligned terrain chunk.
    const batches:T.InstancedMesh[]=[];
    const localEmitters:Emitter[]=[];
    const offset=parent.getWorldPosition(new T.Vector3());
    for(const key of Object.keys(varieties)){
      const kind=key as Variety;
      const selected=placements.filter(tree=>tree.kind===kind);
      if(!selected.length)continue;
      const model=prototype(kind);
      const trunkMesh=new T.InstancedMesh(model.branches,bark,selected.length);
      trunkMesh.name='StylizedTrunks:'+kind;
      const crownMesh=new T.InstancedMesh(model.leaves,model.material,selected.length);
      crownMesh.name='StylizedCanopies:'+kind;
      crownMesh.customDepthMaterial=leafDepth;
      selected.forEach(({x,z,scale},i)=>{
        const wx=x+offset.x,wz=z+offset.z;
        const y=height(wx,wz);
        const random=chunkRandom(Math.round(wx*17),Math.round(wz*17));
        const angle=random()*TAU;
        dummy.position.set(x,y-offset.y,z);dummy.rotation.set(0,angle,0);
        dummy.scale.set(scale*(.88+random()*.24),scale,scale*(.88+random()*.25));
        dummy.updateMatrix();
        trunkMesh.setMatrixAt(i,dummy.matrix);crownMesh.setMatrixAt(i,dummy.matrix);
        if(kind==='oak'&&scale>=.93){
          const source={x:wx,y:y+varieties.oak.height*.88*scale,z:wz,scale,seed:random()*41,pink:random()<.35};
          localEmitters.push(source);emitters.add(source);
        }
      });
      for(const mesh of [trunkMesh,crownMesh]){
        mesh.castShadow=true;mesh.receiveShadow=true;
        mesh.computeBoundingSphere();
        mesh.boundingSphere!.radius+=.28;
        parent.add(mesh);batches.push(mesh);
      }
    }
    return ()=>{
      for(const mesh of batches){mesh.removeFromParent();mesh.dispose();}
      for(const source of localEmitters)emitters.delete(source);
    };
  }

  function update(time:number, player:T.Vector3, sun:T.DirectionalLight, snow=0){
    uTime.value=time;uSnow.value=snow;
    sun.target.getWorldPosition(target);
    sun.getWorldPosition(uSun.value).sub(target).normalize();
    let count=0;
    for(const {x,y,z,scale,seed,pink:isPink} of emitters){
      if((player.x-x)**2+(player.z-z)**2>21**2)continue;
      for(let j=0;j<2&&count<24;j++){
        const duration=13+seed%4,phase=(time+seed+j*6.32)%duration;
        if(phase>5.5)continue;
        const k=phase/5.5,spin=seed+j*2.8;
        const px=x+Math.cos(spin+phase*.76)*.66*scale+k*1.66;
        const pz=z+Math.sin(spin+phase*.91)*.66*scale+k*.75;
        const py=T.MathUtils.lerp(y,height(px,pz)+.037,k);
        dummy.position.set(px,py,pz);
        dummy.rotation.set(spin+phase*2.12,phase*1.32,spin-phase*1.88);
        dummy.scale.setScalar((.075+.05*j)*T.MathUtils.smoothstep(k,0,.18)*(1-T.MathUtils.smoothstep(k,.86,1)));
        dummy.updateMatrix();
        particles.setMatrixAt(count,dummy.matrix);particles.setColorAt(count++,isPink?pink:gold);
      }
    }
    particles.count=count;
    if(count){particles.instanceMatrix.needsUpdate=true;particles.instanceColor!.needsUpdate=true;}
  }

  return {add,update};
}
