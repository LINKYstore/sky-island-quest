// 云野青袍的翼形斗篷：运行时 Verlet 布料模拟。
// - 上边缘从左手腕 → 左臂 → 后颈 → 右臂 → 右手腕钉在骨骼上，展臂时自然张成“翅膀”
// - 下摆是 5 个圆弧的扇贝边，中间最长
// - 受重力、相对风（角色自身速度）、环境微风影响，并与躯干和长袍做胶囊碰撞
// - 飞行时手臂平滑展开到滑翔姿态，斗篷随之张开
import * as T from 'three';

const COLS = 37, ROWS = 15;
const STEP = 1 / 120, MAX_STEPS = 5, ITER = 6;
const GRAVITY = new T.Vector3(0, -9.8, 0);
// 调试：?art=fly 强制展翼姿态，便于截图检查
const FORCE_FLY = typeof location !== 'undefined' && ['fly', 'flare'].includes(new URLSearchParams(location.search).get('art'));
// 应用启动时会重写地址栏只保留 level，所以调试标记读一次后存进 sessionStorage
const DEBUG_STATS = typeof location !== 'undefined' && (new URLSearchParams(location.search).has('capestats')
  ? (sessionStorage.setItem('capestats', '1'), true) : sessionStorage.getItem('capestats') === '1');
if (DEBUG_STATS) {
  // 自动动作序列：走、跑、转向、跳跃滑翔，结束后把统计写进页面
  const press = (code, on) => window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code, key: code, bubbles: true }));
  const seq = [
    [1500, 'KeyW', 1], [2500, 'ShiftLeft', 1], [3500, 'KeyA', 1], [4300, 'KeyA', 0], [4500, 'ShiftLeft', 0],
    [4700, 'Space', 1], [6200, 'Space', 0], [6400, 'KeyW', 0], [6600, 'KeyD', 1], [7200, 'Space', 1], [8600, 'Space', 0], [8800, 'KeyD', 0],
  ];
  const start = () => {
    for (const [t, code, on] of seq) setTimeout(() => press(code, on), t);
    setTimeout(() => {
      const pre = document.createElement('pre'); pre.id = 'cape-stats';
      pre.textContent = JSON.stringify(window.__capeStats ?? null);
      document.body.append(pre);
    }, 9800);
  };
  const wait = () => (window.__capeStats?.frames > 30 ? setTimeout(start, 1000) : setTimeout(wait, 300));
  wait();
}

const v1 = new T.Vector3(), v2 = new T.Vector3(), v3 = new T.Vector3(), v4 = new T.Vector3();
const q1 = new T.Quaternion();

// 下摆轮廓：u∈[0,1]，返回该列的长度（模型单位，运行时乘以骨架尺度）
function hemLength(u) {
  // 中间（背部）最长到腰，两侧到翼尖逐渐收短；外圈仍保留足够长度形成翼面
  const body = Math.pow(Math.sin(Math.PI * u), 0.55);
  const scallop = 0.78 + 0.22 * Math.pow(Math.abs(Math.sin(5 * Math.PI * u)), 0.55);
  return (0.05 + 0.44 * body) * scallop;
}

function makeGeometry() {
  const g = new T.BufferGeometry();
  const n = COLS * ROWS;
  const pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const i = r * COLS + c;
    uv[i * 2] = c / (COLS - 1);
    uv[i * 2 + 1] = r / (ROWS - 1);
  }
  for (let r = 0; r < ROWS - 1; r++) for (let c = 0; c < COLS - 1; c++) {
    const a = r * COLS + c, b = a + 1, d = a + COLS, e = d + 1;
    idx.push(a, d, b, b, d, e);
  }
  g.setAttribute('position', new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage));
  g.setAttribute('capeUv', new T.BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}


// 半透明薄纱材质：上浅下深的渐变、奶白滚边、逆光透亮
function makeMaterial() {
  const uniforms = {
    uTop: { value: new T.Color('#bfeee9') },
    uBottom: { value: new T.Color('#7cc3cf') },
    uTrim: { value: new T.Color('#f2fff9') },
    uGlow: { value: new T.Color('#c9fff4') },
  };
  const m = new T.MeshStandardMaterial({
    name: 'SkyCape_Mat', side: T.DoubleSide, transparent: true, opacity: 0.94,
    roughness: 0.62, metalness: 0, depthWrite: true,
  });
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 capeUv;\nvarying vec2 vCapeUv;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCapeUv = capeUv;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform vec3 uTop, uBottom, uTrim, uGlow;
        varying vec2 vCapeUv;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float v = vCapeUv.y;
        float side = min(vCapeUv.x, 1.0 - vCapeUv.x);
        float aa = fwidth(v) * 1.5;
        float hem = smoothstep(0.93 - aa, 0.95 + aa, v);
        float edge = 1.0 - smoothstep(0.0, 0.018 + fwidth(vCapeUv.x), side);
        float pleat = 0.5 + 0.5 * cos(vCapeUv.x * 6.2831 * 9.0);
        vec3 base = mix(uTop, uBottom, smoothstep(0.0, 1.0, v));
        base *= 0.94 + 0.08 * pleat * smoothstep(0.1, 0.7, v);
        float trim = max(hem, edge);
        diffuseColor.rgb = mix(base, uTrim, trim);
        diffuseColor.a *= mix(0.86, 1.0, trim) * mix(1.0, 0.94, v);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float graze = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.0);
        totalEmissiveRadiance += uGlow * (0.06 + 0.16 * graze) * (0.6 + 0.4 * vCapeUv.y);
        totalEmissiveRadiance += uTrim * 0.22 * trim;`);
  };
  m.customProgramCacheKey = () => 'sky-cape-gauze';
  return { material: m, uniforms };
}


// 钉住点：从左手腕沿手臂经后颈到右手腕。[骨骼, 向后偏移, 向上偏移]（模型单位）
const ANCHORS = [
  ['lefthand', 0.012, 0.010], ['leftforearm', 0.024, 0.012], ['leftarm', 0.034, 0.014],
  ['leftshoulder', 0.050, 0.010], ['neck', 0.062, -0.004],
  ['rightshoulder', 0.050, 0.010], ['rightarm', 0.036, 0.014],
  ['rightforearm', 0.024, 0.012], ['righthand', 0.012, 0.010],
];
const ARM_BONES = ['leftshoulder', 'leftarm', 'leftforearm', 'rightshoulder', 'rightarm', 'rightforearm'];

// poseArms=false：手臂姿态由外部（glidePose.js）负责，斗篷不再把手臂拉回 T 字
export function makeSkyCape({ scene, model, joints, sparks, poseArms = true }) {
  const missing = [...ANCHORS.map((a) => a[0]), 'hips', 'spine2', 'head'].filter((k) => !joints.has(k));
  if (missing.length) throw Error('云野斗篷缺少骨骼：' + missing.join(','));
  const geometry = makeGeometry();
  const { material, uniforms } = makeMaterial();
  const mesh = new T.Mesh(geometry, material);
  mesh.name = 'SkyCape';
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.renderOrder = 2;
  scene.add(mesh);

  // 手臂绑定姿态（T 字）的局部旋转；飞行时把动画手臂混合回这个姿态，斗篷就张成翅膀
  const armRest = ARM_BONES.map((k) => [joints.get(k), joints.get(k).quaternion.clone()]);

  const n = COLS * ROWS;
  const pos = new Float32Array(n * 3), prev = new Float32Array(n * 3);
  const pinPrev = new Float32Array(COLS * 3), pinNow = new Float32Array(COLS * 3);
  const restV = new Float32Array(COLS), restH = new Float32Array(ROWS - 1);
  const ctrl = ANCHORS.map(() => new T.Vector3());
  const back = new T.Vector3(), up = new T.Vector3(), scl = new T.Vector3();
  const rootNow = new T.Vector3(), rootPrev = new T.Vector3(), vel = new T.Vector3();
  const hipP = new T.Vector3(), chestP = new T.Vector3(), headP = new T.Vector3(), skirtP = new T.Vector3();
  let s = 1, acc = 0, ready = false, spread = 0, trailClock = 0;
  let rTorso = 0.12, rSkirt = 0.16, rHead = 0.11, dbgFrames = 0, settle = 0;
  const trailColor = new T.Color('#c9fff4');

  // 当前帧的钉住点（世界坐标），按弧长均匀分布到 COLS 列
  function samplePins(out) {
    model.getWorldQuaternion(q1);
    back.set(0, 0, -1).applyQuaternion(q1);
    up.set(0, 1, 0).applyQuaternion(q1);
    for (let i = 0; i < ANCHORS.length; i++) {
      const [k, b, u] = ANCHORS[i];
      joints.get(k).getWorldPosition(ctrl[i]).addScaledVector(back, b * s).addScaledVector(up, u * s);
    }
    let total = 0;
    const seg = [];
    for (let i = 1; i < ctrl.length; i++) { const d = ctrl[i].distanceTo(ctrl[i - 1]); seg.push(d); total += d; }
    let k = 0, walked = 0;
    for (let c = 0; c < COLS; c++) {
      const target = total * c / (COLS - 1);
      while (k < seg.length - 1 && walked + seg[k] < target) { walked += seg[k]; k++; }
      const t = seg[k] > 1e-6 ? T.MathUtils.clamp((target - walked) / seg[k], 0, 1) : 0;
      v1.lerpVectors(ctrl[k], ctrl[k + 1], t);
      out[c * 3] = v1.x; out[c * 3 + 1] = v1.y; out[c * 3 + 2] = v1.z;
    }
    return total;
  }

  // 初始化：在绑定姿态下，把布从钉住点沿身后向下铺开
  function init() {
    model.updateMatrixWorld(true);
    model.getWorldScale(scl);
    s = scl.y;
    const span = samplePins(pinNow);
    pinPrev.set(pinNow);
    model.getWorldQuaternion(q1);
    back.set(0, 0, -1).applyQuaternion(q1);
    for (let c = 0; c < COLS; c++) {
      const u = c / (COLS - 1);
      const len = hemLength(u) * s * (span / (0.66 * s));
      for (let r = 0; r < ROWS; r++) {
        const i = (r * COLS + c) * 3, t = r / (ROWS - 1);
        pos[i] = pinNow[c * 3] + back.x * 0.04 * s * t;
        pos[i + 1] = pinNow[c * 3 + 1] - len * t;
        pos[i + 2] = pinNow[c * 3 + 2] + back.z * 0.04 * s * t;
      }
      restV[c] = len / (ROWS - 1);
    }
    for (let r = 0; r < ROWS - 1; r++) restH[r] = span / (COLS - 1) * (1 + 0.06 * r / (ROWS - 2));
    prev.set(pos);
    model.getWorldPosition(rootPrev);
    ready = true;
    settle = 40;   // 初始化后的若干帧用更多子步让布料快速落定，不计入统计
  }

  function satisfy(a, b, rest, stiff, push = false) {
    const ax = pos[a], ay = pos[a + 1], az = pos[a + 2];
    const dx = pos[b] - ax, dy = pos[b + 1] - ay, dz = pos[b + 2] - az;
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
    // 结构约束只拉不推（布料可以起皱）；弯曲约束双向，防止下摆对折翻回
    if (d <= rest && !push) return;
    const k = (d - rest) / d * 0.5 * stiff;
    const wa = a < COLS * 3 ? 0 : 1, wb = b < COLS * 3 ? 0 : 1;
    const sum = wa + wb || 1;
    pos[a] += dx * k * 2 * wa / sum; pos[a + 1] += dy * k * 2 * wa / sum; pos[a + 2] += dz * k * 2 * wa / sum;
    pos[b] -= dx * k * 2 * wb / sum; pos[b + 1] -= dy * k * 2 * wb / sum; pos[b + 2] -= dz * k * 2 * wb / sum;
  }

  // 锥形胶囊碰撞：点推出线段 a-b 外，半径从 ra 线性变到 rb
  function capsule(i, a, b, ra, rb = ra) {
    v1.set(pos[i], pos[i + 1], pos[i + 2]);
    v2.subVectors(b, a);
    const t = T.MathUtils.clamp(v3.subVectors(v1, a).dot(v2) / Math.max(v2.lengthSq(), 1e-8), 0, 1);
    const rad = ra + (rb - ra) * t;
    v4.copy(a).addScaledVector(v2, t);
    v3.subVectors(v1, v4);
    const d = v3.length();
    if (d >= rad || d < 1e-7) return;
    v3.multiplyScalar((rad - d) / d);
    pos[i] += v3.x; pos[i + 1] += v3.y; pos[i + 2] += v3.z;
    // 摩擦：碰撞时吸收一部分速度，避免反复弹开
    prev[i] += (pos[i] - prev[i]) * 0.3; prev[i + 1] += (pos[i + 1] - prev[i + 1]) * 0.3; prev[i + 2] += (pos[i + 2] - prev[i + 2]) * 0.3;
  }

  function step(h, alpha, wind) {
    // 钉住行：在上一帧和这一帧之间插值，子步内保持平滑
    for (let c = 0; c < COLS; c++) for (let j = 0; j < 3; j++) {
      pos[c * 3 + j] = prev[c * 3 + j] = pinPrev[c * 3 + j] + (pinNow[c * 3 + j] - pinPrev[c * 3 + j]) * alpha;
    }
    const damp = 0.97;
    for (let i = COLS * 3; i < n * 3; i += 3) {
      const r = Math.floor(i / 3 / COLS) / (ROWS - 1);
      const x = pos[i], y = pos[i + 1], z = pos[i + 2];
      const ax = GRAVITY.x + wind.x * r, ay = GRAVITY.y + wind.y * r, az = GRAVITY.z + wind.z * r;
      pos[i] += (x - prev[i]) * damp + ax * h * h;
      pos[i + 1] += (y - prev[i + 1]) * damp + ay * h * h;
      pos[i + 2] += (z - prev[i + 2]) * damp + az * h * h;
      prev[i] = x; prev[i + 1] = y; prev[i + 2] = z;
    }
    for (let it = 0; it < ITER; it++) {
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
        const i = (r * COLS + c) * 3;
        if (r < ROWS - 1) satisfy(i, i + COLS * 3, restV[c], 1);
        if (c < COLS - 1 && r > 0) satisfy(i, i + 3, restH[r - 1] ?? restH[0], 0.9);
        if (r < ROWS - 2) satisfy(i, i + COLS * 6, restV[c] * 1.9, 0.35, true);   // 弯曲约束
      }
      for (let i = COLS * 3; i < n * 3; i += 3) {
        capsule(i, hipP, chestP, rTorso);
        capsule(i, skirtP, hipP, rSkirt, rTorso);
        capsule(i, headP, headP, rHead);
      }
    }
    // 硬性拉伸上限：自上而下，每段最多拉长 12%（防止急转、瞬移时布料被拉成长条）
    for (let r = 1; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const i = (r * COLS + c) * 3, p = i - COLS * 3;
      const dx = pos[i] - pos[p], dy = pos[i + 1] - pos[p + 1], dz = pos[i + 2] - pos[p + 2];
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz), max = restV[c] * 1.12;
      if (d > max) {
        const k = max / d;
        pos[i] = pos[p] + dx * k; pos[i + 1] = pos[p + 1] + dy * k; pos[i + 2] = pos[p + 2] + dz * k;
      }
    }
  }

  const wind = new T.Vector3(), rel = new T.Vector3();
  const geoPos = geometry.attributes.position;

  // 在 mixer.update 之后、渲染之前调用
  // flying: 是否处于飞行/滑翔；diving: 俯冲
  function update(time, dt, flying, diving) {
    dt = Math.min(dt, 1 / 20);
    if (FORCE_FLY) flying = true;
    if (DEBUG_STATS) { window.__capeCalls = (window.__capeCalls ?? 0) + 1; window.__capeSettle = settle; }
    // 飞行时手臂平滑回到 T 字展开姿态（俯冲时略收），斗篷张开成翅膀
    const goal = flying ? (diving ? 0.72 : 1) : 0;
    spread = T.MathUtils.damp(spread, goal, flying ? 5 : 7, dt);
    if (poseArms && spread > 1e-3) {
      const e = spread * spread * (3 - 2 * spread);
      for (const [bone, rest] of armRest) bone.quaternion.slerp(rest, e);
    }
    model.updateMatrixWorld(true);
    if (!ready) init();

    joints.get('hips').getWorldPosition(hipP);
    joints.get('spine2').getWorldPosition(chestP);
    joints.get('head').getWorldPosition(headP);
    up.set(0, 1, 0).applyQuaternion(model.getWorldQuaternion(q1));
    back.set(0, 0, -1).applyQuaternion(q1);
    // 长袍是锥形：胸口粗、腰细、下摆宽。用三段锥形胶囊近似（模型单位半径）
    skirtP.copy(hipP).addScaledVector(up, -0.30 * s);
    headP.addScaledVector(up, 0.06 * s);
    rTorso = 0.09 * s; rSkirt = 0.185 * s; rHead = 0.12 * s;

    // 相对风：角色移动速度的反方向 + 环境微风；飞行时风更强，把布吹平
    model.getWorldPosition(rootNow);
    vel.subVectors(rootNow, rootPrev).divideScalar(Math.max(dt, 1e-4));
    rootPrev.copy(rootNow);
    if (vel.lengthSq() > 400) vel.setScalar(0);   // 传送 / 重置
    rel.copy(vel).multiplyScalar(-1.6);
    const gust = 0.6 + 0.4 * Math.sin(time * 1.7) * Math.sin(time * 0.63 + 1.3);
    wind.copy(back).multiplyScalar((0.5 + spread * 0.9) * gust);
    // 滑翔升力：身体越接近水平，气流越能托住斗篷，让它平铺在身后而不是垂到身下
    const level = T.MathUtils.clamp(1 - up.y, 0, 1);
    wind.y += spread * (2.2 + 6.2 * level + 0.6 * Math.sin(time * 3.1));
    wind.add(rel);

    pinPrev.set(pinNow);
    samplePins(pinNow);
    // 瞬移（重生、剧情跳转）时直接重建：任一钉住点单帧移动超过 0.6 个角色身高
    if (Math.abs(pinNow[0] - pinPrev[0]) + Math.abs(pinNow[1] - pinPrev[1]) + Math.abs(pinNow[2] - pinPrev[2]) > 0.6 * s) ready = false;
    if (!ready) { init(); }

    acc += dt;
    let steps = Math.min(MAX_STEPS, Math.floor(acc / STEP));
    acc = steps === MAX_STEPS ? 0 : acc - steps * STEP;
    if (settle > 0) { settle--; steps = Math.max(steps, 4); }
    for (let k = 1; k <= steps; k++) step(STEP, k / steps, wind);
    if (!steps) {
      // 本帧没有子步：整块布跟随钉住点平移，避免顶行和第二行之间被拉开
      for (let c = 0; c < COLS; c++) for (let j = 0; j < 3; j++) {
        const d = pinNow[c * 3 + j] - pos[c * 3 + j];
        for (let r = 0; r < ROWS; r++) { pos[(r * COLS + c) * 3 + j] += d; prev[(r * COLS + c) * 3 + j] += d; }
      }
    }

    geoPos.array.set(pos);
    geoPos.needsUpdate = true;
    if (FORCE_FLY && ++dbgFrames % 30 === 0) {
      document.getElementById('cape-debug')?.remove();
      const pre = document.createElement('pre'); pre.id = 'cape-debug';
      const f = (a, i) => [a[i], a[i + 1], a[i + 2]].map((x) => x.toFixed(3)).join(',');
      pre.textContent = JSON.stringify({ s, spread, pinL: f(pinNow, 0), pinM: f(pinNow, (COLS >> 1) * 3), pinR: f(pinNow, (COLS - 1) * 3),
        hemL: f(pos, (ROWS - 1) * COLS * 3), hemM: f(pos, ((ROWS - 1) * COLS + (COLS >> 1)) * 3), restV: restV[COLS >> 1], restH: restH[0],
        hips: [hipP.x, hipP.y, hipP.z].map((x) => x.toFixed(3)).join(','),
        col: Array.from({ length: ROWS }, (_, r) => f(pos, (r * COLS + (COLS >> 1)) * 3)).join(' | ') });
      document.body.append(pre);
    }
    // 稳定性统计：最大边长拉伸比、NaN 检测（?art=fly 或 ?art=photo 时写入 window.__capeStats）
    if ((FORCE_FLY || DEBUG_STATS) && settle === 0) {
      let worst = 0, bad = false;
      for (let r = 0; r < ROWS - 1; r++) for (let c = 0; c < COLS; c++) {
        const i = (r * COLS + c) * 3, j = i + COLS * 3;
        const d = Math.hypot(pos[j] - pos[i], pos[j + 1] - pos[i + 1], pos[j + 2] - pos[i + 2]);
        if (!Number.isFinite(d)) bad = true;
        worst = Math.max(worst, d / restV[c]);
      }
      const st = (window.__capeStats ??= { frames: 0, worstStretch: 0, nan: false, flyFrames: 0, maxSpread: 0 });
      st.frames++; st.worstStretch = Math.max(st.worstStretch, worst); st.nan ||= bad;
      if (flying) st.flyFrames++; st.maxSpread = Math.max(st.maxSpread, spread);
    }
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();

    // 飞行时翼尖拖出光尘
    if (flying && spread > 0.7 && sparks) {
      trailClock += dt;
      if (trailClock > 0.05) {
        trailClock = 0;
        for (const c of [0, COLS - 1]) {
          const i = ((ROWS - 1) * COLS + c) * 3;
          sparks.burst(v1.set(pos[i], pos[i + 1], pos[i + 2]), 1, trailColor, 0.25, 0.02);
        }
      }
    }
  }

  return {
    mesh,
    update,
    reset() { ready = false; },
    setTheme({ collar, hem, edge, light }) {
      uniforms.uTop.value.set(collar);
      uniforms.uBottom.value.set(hem);
      uniforms.uTrim.value.set(edge);
      uniforms.uGlow.value.set(light);
      trailColor.set(light).multiplyScalar(2);
    },
    dispose() {
      mesh.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };
}


