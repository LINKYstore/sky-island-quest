import {worldShaderMaterial} from './utils/WorldShaderMaterial.js';
import * as T from 'three';

export function makeSky(scene,{level,chapter,vault,mirror,forest,twins}) {
  const material = worldShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false,
    uniforms: { time: { value: 0 }, storm: {value:0} },
    vertexShader: `
      varying vec3 world;
      void main() {
        world = (modelMatrix * vec4(position,1.)).xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec3 world;
      uniform float time,storm;
      const vec3 horizon=vec3(${level===7?'0.35,0.81,0.88':level===8?'0.18,0.45,0.68':level===6?'0.34,0.14,0.09':'0.17,0.08,0.33'});
      const vec3 zenith=vec3(${level===7?'0.05,0.36,0.62':'0.009,0.012,0.067'});
      float hash(vec3 p) {
        p = fract(p * .3183099 + vec3(.11,.37,.73));
        p *= 17.;
        return fract(p.x*p.y*p.z*(p.x+p.y+p.z));
      }
      float noise(vec3 p) {
        vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),
                       mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),
                       mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
      }
      float density(vec3 p) {
        vec3 q = p*vec3(.037,.082,.037)+vec3(time*.017,0.,time*.009);
        float n=.56*noise(q)+.27*noise(q*2.07)+.12*noise(q*4.25)+.05*noise(q*8.3);
        float layer=smoothstep(-31.,-22.,p.y)*(1.-smoothstep(-7.,-1.,p.y));
        return smoothstep(.39,.64,n)*layer;
      }
      void main() {
        vec3 d=normalize(world-cameraPosition);
        vec3 sun=normalize(vec3(-.38,.047,-.93));
        float s=max(dot(d,sun),0.);
        vec3 dusk=vec3(.84,.53,.34);
        vec3 color=mix(dusk,vec3(.093,.32,.46),smoothstep(-.14,.4,d.y));
        color+=vec3(.55,.24,.073)*pow(s,39.)+vec3(1.2,.74,.35)*pow(s,140.);
        color+=vec3(7.,4.6,2.7)*smoothstep(.99962,.99987,s);
        vec3 cloudPoint=vec3(d.x*14.,d.y*22.,d.z*14.)+vec3(time*.008,0.,0.);
        float cirrus=noise(cloudPoint)*.68+noise(cloudPoint*2.25)*.22+noise(cloudPoint*5.)*.10;
        float wisps=smoothstep(.48,.78,cirrus)*smoothstep(-.045,.07,d.y);
        color=mix(color,vec3(1.15,.87,.71),wisps*.42);
        if (d.y<-.018) {
          float a=max(0.,(-1.-cameraPosition.y)/d.y);
          float b=min(340.,(-31.-cameraPosition.y)/d.y);
          if (a<b) {
            float stepSize=(b-a)/24.;
            vec4 fog=vec4(0.);
            for(int i=0;i<24;i++) {
              float depth=a+(float(i)+.5)*stepSize;
              vec3 p=cameraPosition+d*depth;
              float n=density(p);
              float lit=clamp(.53+(n-density(p+sun*5.))*1.65,0.,1.);
              vec3 cloud=mix(vec3(.19,.35,.49),vec3(1.42,1.06,.78),lit);
              cloud=mix(cloud,vec3(1.15,.82,.58),smoothstep(85.,270.,depth)*.55);
              float alpha=1.-exp(-n*stepSize*.29);
              fog.rgb+=(1.-fog.a)*alpha*cloud;
              fog.a+=(1.-fog.a)*alpha;
              if(fog.a>.99) break;
            }
            color=color*(1.-fog.a)+fog.rgb;
          }
        }
        ${twins ? 'color=mix(color,vec3(.19,.54,1.),smoothstep(-.06,.27,d.y)*.75);color=mix(color,vec3(1.5,.52,.82),.29*(1.-smoothstep(-.14,.24,d.y)));' : ''}
        ${forest ? 'color=mix(color,vec3(.32,.64,.77),smoothstep(.05,.6,d.y)*.55);' : ''}
        ${mirror ? 'color=mix(vec3(.9,.32,.18),vec3(.14,.048,.36),smoothstep(-.12,.25,d.y))+vec3(1.9,.88,.28)*pow(s,95.)+wisps*vec3(.6,.23,.41);' : ''}
        ${vault ? 'color=mix(vec3(.073,.036,.22),vec3(.003,.009,.067),smoothstep(-.34,.37,d.y))+vec3(.08,.16,.39)*pow(cirrus,3.)+vec3(.4,.52,1.)*pow(max(0.,1.-abs(d.y+.38*d.x-.04)),15.)*cirrus*.53;' : ''}
        ${chapter ? 'color=mix(horizon,zenith,smoothstep(-.38,.38,d.y))+cirrus*vec3(.15,.14,.22)+vec3(.76,.41,.16)*pow(s,95.);' : ''}
        color*=1.+.035*sin(time*.087)*(1.-smoothstep(.04,.38,abs(d.y)))*vec3(1.,.55,-.24);
        color=mix(color,color*vec3(.11,.07,.24),storm);
        gl_FragColor=vec4(color,1.);
      }`
  });
  const dome = new T.Mesh(new T.SphereGeometry(420, 32, 20), material);
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  scene.add(dome);
  return { update(time, camera) { material.uniforms.storm.value=scene.userData.cloudShadow??0; material.uniforms.time.value = time; dome.position.copy(camera.position); } };
}


