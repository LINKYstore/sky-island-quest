import {worldShaderMaterial} from './utils/WorldShaderMaterial.js';
import * as T from 'three';

// View-facing turbulent sheets are inexpensive enough for two close-up fires on mobile.
export function fireTongue(){
  const material=worldShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
    uniforms:{time:{value:0}},vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;uniform float time;
    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
    void main(){float y=v.y,x=(v.x-.5)*2.;vec2 p=vec2(x*3.,y*5.-time*2.8);
    float n=noise(p)*.65+noise(2.1*p)*.35;
    x+=y*(sin(y*8.-time*3.)*.18+(n-.5)*.65);
    float edge=(1.-y)*.72+.22*(n-.5)-abs(x);
    float alpha=smoothstep(-.05,.12,edge)*smoothstep(0.,.09,y)*(1.-smoothstep(.82,1.,y));
    vec3 col=mix(vec3(1.55,.22,.035),vec3(2.6,1.65,.43),smoothstep(.01,.46,edge)*(1.-.65*y));
    gl_FragColor=vec4(col,alpha);}`});
  const geom=new T.PlaneGeometry(.7,1.7);geom.translate(0,.85,0);
  return new T.Mesh(geom,material);
}
