// 第一关天空：分层渐变 + 太阳光晕 + 高空卷云 + 体积云海（光线步进）
// 云海在 y ∈ [-30, -2] 之间；顶面受光为奶白，凹处青紫，靠近太阳一侧出现金边透光。
import * as T from 'three';
import { worldShaderMaterial } from '../utils/WorldShaderMaterial.js';

const v3 = (hex) => { const c = new T.Color(hex); return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`; };

const NOISE = /* glsl */`
  float hash(vec3 p){ p=fract(p*.3183099+vec3(.11,.37,.73)); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float noise(vec3 p){
    vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x), mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x), mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
  }
  float fbm(vec3 p){ float a=.5, s=0.; for(int i=0;i<5;i++){ s+=a*noise(p); p=p*2.03+vec3(1.7,9.2,3.1); a*=.5; } return s; }
`;

export function makeArtSky(scene, {skySun, palette, cloudRim, rim, weatherReveal, overcast, disc=1, stars=0, landmark}) {
  const material = worldShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false,
    uniforms: { time: { value: 0 }, storm: { value: 0 }, sunlight: { value: weatherReveal ? 0 : 1 }, sunDir: { value: skySun.clone() } },
    vertexShader: /* glsl */`
      varying vec3 world;
      void main(){ world=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: /* glsl */`
      varying vec3 world;
      uniform float time, storm, sunlight;
      uniform vec3 sunDir;
      ${NOISE}
      // 云海密度：大尺度起伏的“云丘” + 中频细节；顶面高度随噪声变化，形成柔软的轮廓
      float cloudTop(vec2 xz){ return -11. + 10.*fbm(vec3(xz*.018, time*.004)); }
      float density(vec3 p){
        float top = cloudTop(p.xz + vec2(time*.6, time*.25));
        float h = smoothstep(-34., -20., p.y) * (1. - smoothstep(top-3.5, top, p.y));
        vec3 q = p*vec3(.045,.09,.045) + vec3(time*.012, 0., time*.006);
        float n = fbm(q);
        return smoothstep(.36, .62, n + h*.35) * h;
      }
      vec3 skyColor(vec3 d, float s){
        // 方位：朝太阳一侧更暖，背太阳一侧偏青紫
        float toward = dot(normalize(vec2(d.x,d.z)+1e-5), normalize(sunDir.xz))*.5+.5;
        vec3 horizon = mix(${v3(palette.horizonCool)}, ${v3(palette.horizonWarm)}, pow(${overcast||landmark?'clamp(toward,0.,1.)':'toward'}, 1.6));
        vec3 c = mix(horizon, ${v3(palette.skyMid)}, smoothstep(.02, .22, d.y));
        c = mix(c, ${v3(palette.zenith)}, smoothstep(.18, .75, d.y));
        // 太阳：宽光晕 + 中光晕 + 日盘
        c += ${disc.toFixed(3)} * (vec3(1.,.66,.36) * pow(s, 6.) * .22
             + vec3(1.,.78,.5) * pow(s, 48.) * .45
             + vec3(4.,3.,2.1) * smoothstep(.9994, .9998, s) * smoothstep(.25,.85,sunlight));
        vec3 overcast = mix(${v3(overcast?.horizon ?? '#b1b7c3')}, ${v3(overcast?.zenith ?? '#747d91')}, smoothstep(-.04,.6,d.y));
        return mix(overcast,c,sunlight);
      }
      void main(){
        vec3 d = normalize(world - cameraPosition);
        float s = max(dot(d, sunDir), 0.);
        vec3 color = skyColor(d, s);
        // 高空卷云：被太阳从背后照亮
        vec3 cp = vec3(d.x, 0., d.z) * (2.2 / max(d.y+.12,.08)) + vec3(time*.01, 0., 0.);
        float cirrus = smoothstep(.5, .85, fbm(cp*vec3(1.,1.,2.6))) * smoothstep(.02, .14, d.y) * (1.-smoothstep(.45, .8, d.y));
        vec3 cirrusCol = mix(vec3(1.,.93,.88), vec3(1.25,.95,.7), pow(s, 4.));
        color = mix(color, cirrusCol, cirrus*.38*sunlight);
        ${stars ? `vec2 starUV=vec2(atan(d.x,d.z),asin(clamp(d.y,-1.,1.)))*126.;
        vec2 cell=floor(starUV),point=fract(starUV)-vec2(.2+.6*hash(vec3(cell,1.)),.2+.6*hash(vec3(cell,2.)));
        float star=step(.965,hash(vec3(cell,3.)))*exp(-dot(point,point)*82.);
        color+=star*vec3(.85,.92,1.2)*${stars.toFixed(2)}*smoothstep(.015,.18,d.y);` : ''}
        float cover = fbm(d*vec3(5.,10.,5.)+vec3(time*.025,4.7,time*.013));
        color *= mix(mix(.68,1.15,smoothstep(.23,.73,cover)),1.,sunlight);
        // 体积云海
        if (d.y < .02) {
          float a = max(0., (-2. - cameraPosition.y) / min(d.y, -1e-3));
          float b = min(520., (-34. - cameraPosition.y) / min(d.y, -1e-3));
          if (a < b) {
            const int STEPS = 40;
            float stepSize = (b - a) / float(STEPS);
            float jitter = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233)))*43758.5453);
            vec4 acc = vec4(0.);
            for (int i=0; i<STEPS; i++) {
              float t = a + (float(i)+jitter) * stepSize;
              vec3 p = cameraPosition + d*t;
              float n = density(p);
              if (n > .003) {
                // 朝太阳方向取样：差值越大说明越靠近受光面
                float toSun = density(p + sunDir*vec3(4.,6.,4.));
                float lit = clamp(.5 + (n - toSun)*3.,  0., 1.);
                float topness = smoothstep(-18., -3., p.y);
                vec3 col = mix(${v3(palette.cloudDeep)}, ${v3(palette.cloudShade)}, topness);
                col = mix(col, ${v3(palette.cloudLit)}*.92, lit*(.45+.55*topness));
                // 银边：靠近太阳的视线方向，薄处透出金色
                float silver = pow(s, 6.) * (1. - n) * topness;
                col += ${cloudRim ?? v3(rim)} * silver * .55;
                float grey = dot(col, vec3(.2126,.7152,.0722));
                col = mix(grey*${overcast?'vec3(.18,.245,.32)':'vec3(.60,.68,.81)'},col,sunlight);
                // 远处溶进地平线颜色
                col = mix(col, skyColor(vec3(d.x, .0, d.z), s)*1.02, smoothstep(140., 480., t));
                float alpha = 1. - exp(-n * stepSize * .34);
                acc.rgb += (1. - acc.a) * alpha * col;
                acc.a += (1. - acc.a) * alpha;
                if (acc.a > .985) break;
              }
            }
            color = color*(1.-acc.a) + acc.rgb;
          }
        }
        color = mix(color, color*vec3(.43,.46,.58), storm);
        gl_FragColor = vec4(color, 1.);
      }`,
  });
  const dome = new T.Mesh(new T.SphereGeometry(420, 48, 24), material);
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  dome.name = landmark?'ChapterSky':overcast?'MorningIslandSky':'Level1Sky';
  scene.add(dome);
  return {
    update(time, camera) {
      material.uniforms.storm.value = scene.userData.cloudShadow ?? 0;
      material.uniforms.sunlight.value = scene.userData.sunlight ?? 1;
      material.uniforms.time.value = time;
      dome.position.copy(camera.position);
    },
  };
}
