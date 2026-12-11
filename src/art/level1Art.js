// 各岛独立配置天空、灯光、雾和调色，共用角色与地形的材质处理。
import * as T from 'three';
import { makeGradePass } from './gradePass.js';
import { artUniforms, stylizeScene } from './stylizedLighting.js';
import { LEVEL_ART } from './constants.js';
import './level1Ui.css';

export function mountLevelArt({level, scene, renderer, composer, camera, light, bloom, scope }) {
  const profile=LEVEL_ART[level];
  // ---------- 渲染器 ----------
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  // ---------- 光照：低角度暖色主光 + 冷天空/暖地面半球光 ----------
  light.color.set(profile.light[0]);
  light.intensity = profile.light[1];
  light.shadow.radius = 4;
  light.shadow.mapSize.set(2048, 2048);
  const hemi = scene.children.find((o) => o.isHemisphereLight);
  if(profile.weatherReveal)scene.userData.sunlight=0;
  const cloudLight = new T.Color(profile.overcast?.light ?? '#c4cfe0'), sunLight = light.color.clone();
  const cloudFog = new T.Color(profile.overcast?.fog ?? '#a5acbe'), sunFog = new T.Color(profile.palette.fog);
  if (hemi) {
    hemi.color.set(profile.hemi[0]);
    hemi.groundColor.set(profile.hemi[1]);
    hemi.intensity = profile.hemi[2];
  }
  artUniforms.artSunDir.value.copy(profile.lightDir);
  artUniforms.artRimColor.value.set(profile.rim).multiplyScalar(1.15);
  artUniforms.artShadowColor.value.set(profile.shadow);
  artUniforms.artSkyColor.value.set(profile.skyTint);

  // ---------- 雾：偏暖的杏灰，远景岛屿溶进去 ----------
  if (scene.fog?.isFogExp2) {
    scene.fog.color.copy(sunFog);
    scene.fog.density = profile.density ?? 0.0105;
  }

  // ---------- 泛光：只让真正的高亮发光，范围更柔 ----------
  bloom.strength = 0.5;
  bloom.radius = 0.6;
  bloom.threshold = profile.bloomThreshold;

  // ---------- 调色 ----------
  const grade = makeGradePass(profile.skySun,profile.grade);
  composer.addPass(grade.pass);
  scope.add(() => grade.pass.dispose?.());

  // 关卡卸载时同步移除对应的界面主题。
  const theme=profile.landmark?'chapterArt':level===1?'level1Art':'morningArt';
  document.body.classList.add(theme);
  scope.add(() => document.body.classList.remove(theme));
  // 调试：?art=uicheck 时 8 秒后把关键 UI 元素的计算样式写进页面（供 --dump-dom 读取）
  if (new URLSearchParams(location.search).get('art') === 'uicheck') {
    setTimeout(() => {
      const out = {};
      for (const sel of ['.hero-actions', '.marker.altar', '#starCoins', '.skills-button', '.levelMenu summary', '.keys kbd', '.cape-theme-picker']) {
        const el = document.querySelector(sel);
        const s = el && getComputedStyle(el);
        out[sel] = s ? `${s.backgroundColor} | ${s.borderTopColor} | ${s.backdropFilter}` : 'missing';
      }
      const pre = document.createElement('pre');
      pre.id = 'art-uicheck';
      pre.textContent = JSON.stringify(out, null, 1);
      document.body.append(pre);
    }, 8000);
  }

  // 模型（角色 GLB 等）是异步加载的，前几秒内反复扫描场景给新材质打补丁
  // 斗篷材质（名字含 cape）：更强的边缘光 + 透光
  const overrides = (obj,m) => obj.name==='MorningIslandSnow'?null
    :m?.name?.toLowerCase().includes('cape')?{rim:1.3,transmit:1}:undefined;
  let scanUntil = 6, scanClock = 0;
  const followOffset = new T.Vector3();
  // 调试：?art=photo 时把镜头拉近到主角（只在开发截图时使用）
  const params = new URLSearchParams(location.search);
  const photo = ['photo', 'fly', 'flare'].includes(params.get('art'));

  return {
    grade,
    setSize(w, h) { grade.setSize(w * renderer.getPixelRatio(), h * renderer.getPixelRatio()); },
    update(time, dt, focus) {
      const sunlight = scene.userData.sunlight ?? 1;
      light.color.copy(cloudLight).lerp(sunLight, sunlight);
      light.intensity = T.MathUtils.lerp(profile.overcast?.direct ?? .55, profile.light[1], sunlight);
      if (hemi) hemi.intensity = T.MathUtils.lerp(profile.overcast?.hemi ?? 1.45, profile.hemi[2], sunlight);
      if (scene.fog?.isFogExp2) scene.fog.color.copy(cloudFog).lerp(sunFog, sunlight);
      if(profile.overcast)scene.fog.density=T.MathUtils.lerp(.025,.0105,sunlight);
      artUniforms.artStrength.value = T.MathUtils.lerp(.15, 1, sunlight);
      if (time < scanUntil) {
        scanClock -= dt;
        if (scanClock <= 0) { stylizeScene(scene, overrides); scanClock = 0.5; }
      }
      // 阴影相机跟随焦点，光的方向保持与天空太阳一致
      if (focus) {
        followOffset.copy(profile.lightDir).multiplyScalar(40);
        light.target.position.set(focus.x, 0, Math.min(focus.z, 2) - 6);
        light.position.copy(light.target.position).add(followOffset);
      }
      grade.update(time, camera, sunlight);
      if (photo && focus) {
        // ?art=fly&view=back|side|front：从不同角度检查斗篷
        const view = params.get('view');
        const off = view === 'side' ? [2.6, 1.2, 0.2] : view === 'front' ? [-2.2, 1.3, -1.0] : view === 'back' ? [0.2, 1.3, 2.4]
          : view === 'chase' ? [0.9, 2.3, 2.9] : view === 'top' ? [0.01, 3.4, 0.3] : [1.6, 1.35, 2.6];
        camera.position.set(focus.x + off[0], focus.y + off[1], focus.z + off[2]);
        camera.lookAt(focus.x, focus.y + (view === 'chase' || view === 'top' ? 0.55 : 0.95), focus.z + (view ? 0 : -2));
        camera.updateMatrixWorld();
        grade.update(time, camera, sunlight);
      }
    },
    rescan() { stylizeScene(scene, overrides); },
  };
}
