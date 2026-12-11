import * as T from 'three';
import {worldShaderMaterial} from './utils/WorldShaderMaterial.js';
import {PLAYER_HEIGHT} from './playerHero.js';

// The same ellipse defines the luminous rim and the playable opening.
const widthRadius=4.15,heightRadius=5.45,centerY=4.88;
const openingTime=1.65;

export function makeForestPortal(scene,axisZ,scope){
  const gate=new T.Group();
  gate.name='ForestResonancePortal';
  gate.position.set(0,centerY,axisZ-.92);
  gate.visible=false;scene.add(gate);
  const time={value:0};
  const veil=worldShaderMaterial({
    uniforms:{time},transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`varying vec2 p;
      void main(){p=(uv*2.-1.)*1.17;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 p;uniform float time;
      void main(){
        float r=length(p),a=atan(p.y,p.x);
        if(r>1.17)discard;
        float wave=sin(3.*a-time*1.4+r*11.)*.013+sin(7.*a+time*1.1)*.006;
        float rim=exp(-75.*abs(r-1.-wave));
        float braid=exp(-135.*abs(r-.944+.018*sin(5.*a-time*1.8)));
        float haze=exp(-15.*abs(r-.98));
        float curl=.5+.5*cos(16.*r-2.*a-time*1.8+1.4*sin(3.*a+5.*r));
        float curtain=(1.-smoothstep(.9,1.,r));
        vec3 ink=mix(vec3(.014,.13,.17),vec3(.035,.50,.44),curl*.55+r*.35);
        vec3 edge=mix(vec3(.40,2.65,2.20),vec3(2.6,1.70,.65),.5+.5*sin(2.*a-time));
        vec3 color=mix(ink,edge,min(1.,rim+.78*braid+.3*haze));
        float alpha=curtain*(.26+.21*curl*r)+.74*rim+.64*braid+.30*haze;
        gl_FragColor=vec4(color,clamp(alpha,0.,1.));
      }`
  });
  const surface=new T.Mesh(new T.PlaneGeometry(2.34*widthRadius,2.34*heightRadius),veil);
  gate.add(surface);

  // Most grains follow braided orbital paths; the others spiral into the opening.
  const count=1250,seeds=new Float32Array(count*3),sizes=new Float32Array(count);
  let seed=7163;
  function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
  for(let i=0;i<count;i++){
    seeds.set([random()*Math.PI*2,random(),random()],i*3);
    sizes[i]=random();
  }
  const field=new T.BufferGeometry();
  field.setAttribute('position',new T.BufferAttribute(seeds,3));
  field.setAttribute('grain',new T.BufferAttribute(sizes,1));
  field.boundingSphere=new T.Sphere(new T.Vector3(),heightRadius*1.25);
  const glitter=worldShaderMaterial({
    uniforms:{time,radii:{value:new T.Vector2(widthRadius,heightRadius)}},
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`uniform float time;uniform vec2 radii;attribute float grain;
      varying float brightness;varying vec3 tint;
      void main(){
        float a=position.x,s=position.y,k=position.z;
        float flow=fract(s+time*(.13+.09*grain));
        if(k<.76){
          a+=time*(.35+s*.42)*(grain<.48?-1.:1.);
        }else{
          a+=flow*1.85+time*.22;
        }
        float r=k<.76?1.+.035*sin(3.*a+time+6.*s)+(s-.5)*.11:1.-.86*flow;
        float depth=.13*sin(a*4.+s*16.)+((k<.76)?(grain-.5)*.45:-flow*.62);
        vec3 p=vec3(vec2(cos(a),sin(a))*radii*r,depth);
        vec4 eye=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*eye;
        brightness=.38+.62*pow(.5+.5*sin(time*(2.+grain*4.)+a+30.*k),2.);
        if(k>=.76)brightness*=sin(flow*3.14159);
        tint=mix(vec3(.23,2.4,1.96),vec3(3.,1.95,.68),smoothstep(.37,.74,grain));
        gl_PointSize=clamp((30.+88.*grain*grain)/max(2.,-eye.z),1.45,16.);
      }`,
    fragmentShader:`varying float brightness;varying vec3 tint;
      void main(){
        vec2 p=abs(gl_PointCoord-.5)*2.;float core=max(0.,1.-length(p));
        float rays=max(0.,1.-max(p.x,p.y))*exp(-11.*min(p.x,p.y));
        gl_FragColor=vec4(tint,(core*core+.65*rays)*brightness);
      }`
  });
  const motes=new T.Points(field,glitter);motes.renderOrder=1;gate.add(motes);
  for(const resource of [surface.geometry,veil,field,glitter])scope.own(resource);
  scope.add(()=>gate.removeFromParent());

  let clock=0,openedAt=0;
  function update(now){
    clock=now;
    if(!gate.visible)return;
    time.value=now-openedAt;
    const k=T.MathUtils.smoothstep(time.value,0,openingTime);
    gate.scale.set(.04+.96*k,.12+.88*k,1);
    gate.position.y=centerY-heightRadius*(1-gate.scale.y);
  }
  return {
    open(instant=false){
      if(gate.visible)return;
      openedAt=clock-(instant?openingTime:0);
      gate.visible=true;update(clock);
    },
    update,
    crossed(from,to){
      if(!gate.visible||time.value<openingTime||from.z===to.z)return false;
      const t=(gate.position.z-from.z)/(to.z-from.z);
      if(t<0||t>1)return false;
      const x=T.MathUtils.lerp(from.x,to.x,t)/widthRadius;
      const y=(T.MathUtils.lerp(from.y,to.y,t)+PLAYER_HEIGHT*.5-centerY)/heightRadius;
      return x*x+y*y<=1;
    }
  };
}
