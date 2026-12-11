// 第一关美术：调色后处理（显示空间），在 OutputPass 之后执行。
// 冷阴影 / 暖高光分色、轻微抬黑、饱和度控制、太阳方向的柔光晕、暗角、胶片颗粒。
import * as T from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    time: { value: 0 },
    resolution: { value: new T.Vector2(1, 1) },
    sunScreen: { value: new T.Vector3(0.4, 0.6, 0) }, // xy 屏幕坐标，z 可见度
    shadowTint: { value: new T.Color('#6f78a8') },
    highlightTint: { value: new T.Color('#ffd9a8') },
    lift: { value: 0.035 },
    saturation: { value: 1.06 },
    vignette: { value: 0.32 },
    grain: { value: 0.028 },
    flash: { value: 0 },
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse;
    uniform float time, lift, saturation, vignette, grain, flash;
    uniform vec2 resolution;
    uniform vec3 sunScreen, shadowTint, highlightTint;
    varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      // 分色：暗部推向青紫，亮部推向杏金（按亮度混合，保持总体亮度）
      vec3 split = mix(shadowTint, highlightTint, smoothstep(0.15, 0.85, l));
      c = mix(c, c * split * 1.25, 0.22);
      // 抬黑：阴影永远不纯黑，带一点冷色
      c = c + lift * (1.0 - c) * vec3(0.86, 0.9, 1.08);
      // 饱和度
      float l2 = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l2), c, saturation);
      // 太阳方向的屏幕空间柔光晕（逆光氛围）
      vec2 aspect = vec2(resolution.x / resolution.y, 1.0);
      float d = length((vUv - sunScreen.xy) * aspect);
      c += vec3(1.0, 0.78, 0.52) * exp(-d * 3.2) * 0.08 * sunScreen.z;
      // 暗角：偏暖棕，避免发灰
      float v = smoothstep(0.35, 1.05, length((vUv - 0.5) * aspect * 0.9));
      c = mix(c, c * vec3(0.72, 0.62, 0.66), v * vignette);
      // 剧情闪光（点燃等）
      c += vec3(1.0, 0.88, 0.62) * flash;
      // 胶片颗粒：只作用在中间调
      float g = hash(vUv * resolution + fract(time) * 97.0) - 0.5;
      c += g * grain * (1.0 - abs(l2 - 0.5) * 1.6);
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
    }`,
};

export function makeGradePass(sunDirection, {shadow='#6f78a8',highlight='#ffd9a8',saturation=1.06,sunGlow=1}={}) {
  const pass = new ShaderPass(GradeShader);
  const u = pass.uniforms;
  u.shadowTint.value.set(shadow);
  u.highlightTint.value.set(highlight);
  const sunWorld = new T.Vector3();
  const sunDir = sunDirection.clone().normalize();
  const camDir = new T.Vector3();
  return {
    pass,
    setSize(w, h) { u.resolution.value.set(w, h); },
    update(time, camera, sunlight = 1) {
      u.time.value = time;
      u.saturation.value = T.MathUtils.lerp(.82, saturation, sunlight);
      sunWorld.copy(camera.position).addScaledVector(sunDir, 300).project(camera);
      camera.getWorldDirection(camDir);
      const facing = T.MathUtils.smoothstep(camDir.dot(sunDir), 0.2, 0.85);
      u.sunScreen.value.set(sunWorld.x * 0.5 + 0.5, sunWorld.y * 0.5 + 0.5, sunWorld.z < 1 ? facing * sunlight * sunGlow : 0);
    },
    set flash(v) { u.flash.value = v; },
  };
}
