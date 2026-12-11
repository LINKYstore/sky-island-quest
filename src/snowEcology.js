import {morning} from './morningIsland.js';
import * as T from 'three';

// Four sheltered drifts stay white after the thaw. Both the cap and grass use
// the same world-space mask, so the retreating frost line crosses them together.
export const snowCoverGLSL=`
float snowCover(vec2 p,float progress){
  float ripple=.15*sin(2.4*p.x+sin(p.y))+.11*cos(3.1*p.y);
  float d=min(min(length((p-vec2(-5.8,1.0))/vec2(2.3,1.5)),length((p-vec2(5.4,6.2))/vec2(2.1,1.65))),
              min(length((p-vec2(-2.,11.))/vec2(2.65,1.25)),length((p-vec2(2.,-2.3))/vec2(2.25,1.35))));
  float drift=1.-smoothstep(.85,1.1,d+ripple);
  float front=smoothstep(-.45,.45,length(p-vec2(${morning.ice.x},${morning.ice.z}))+ripple-progress*13.+.6);
  return max(front,drift);
}`;

export function snowEcology(snow,grass){
  const progress={value:0};
  const material=snow.material;
  material.transparent=true;material.depthWrite=false;
  material.onBeforeCompile=shader=>{
    shader.uniforms.snowMeltProgress=progress;
    shader.vertexShader='varying vec2 snowXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nsnowXZ=(modelMatrix*vec4(position,1.)).xz;');
    shader.fragmentShader='varying vec2 snowXZ; uniform float snowMeltProgress;\n'+snowCoverGLSL+'\n'+shader.fragmentShader.replace('#include <color_fragment>',
      `#include <color_fragment>
      float edge=length((snowXZ-vec2(0.,4.))/vec2(8.43,9.43));
      diffuseColor.a*=snowCover(snowXZ,snowMeltProgress)*(1.-smoothstep(.93,1.,edge));
      if(diffuseColor.a<.015)discard;`);
  };
  grass.material.uniforms.snowMeltProgress=progress;
  let ignition=null;
  return {get progress(){return progress.value;},ignite(){ignition??=performance.now();},finish(){ignition=performance.now()-180000;progress.value=1;},
    tick(){if(ignition!==null)progress.value=T.MathUtils.clamp((performance.now()-ignition)/180000,0,1);return progress.value;}};
}
