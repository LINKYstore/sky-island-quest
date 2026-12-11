// 第一关特效：光门光柱、飞行光带拖尾、点燃光环、风的流线、近景虚化光斑。
// 只在第一关挂载；通过包装 sparks.burst 自动给所有大型剧情爆发加光环，不改动玩法逻辑。
import * as T from 'three';
import { worldShaderMaterial } from '../utils/WorldShaderMaterial.js';

const ADD = { transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide };

// ---------- 光门光柱：从门洞向镜头方向发散的体积光束 ----------
function makeGodRays(scene, origin) {
  const mat = worldShaderMaterial({
    ...ADD,
    uniforms: { time: { value: 0 }, power: { value: 1 } },
    vertexShader: /* glsl */`
      varying vec2 st;
      void main(){
        st = uv;
        vec3 p = position;
        p.x *= mix(1.0, 2.6, uv.y);            // 越往上越宽
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform float time, power;
      varying vec2 st;
      void main(){
        float across = 1.0 - abs(st.x * 2.0 - 1.0);
        float edge = pow(across, 2.2);
        float along = smoothstep(0.0, 0.08, st.y) * pow(1.0 - st.y, 1.6);
        float rays = 0.55 + 0.25 * sin(st.x * 23.0 + time * 0.6) + 0.2 * sin(st.x * 57.0 - time * 0.9);
        float breathe = 0.8 + 0.2 * sin(time * 0.7);
        gl_FragColor = vec4(vec3(1.0, 0.82, 0.55) * 1.4, edge * along * rays * breathe * 1.6 * power);
      }`,
  });
  const group = new T.Group();
  group.position.copy(origin);
  const geo = new T.PlaneGeometry(1.6, 16, 1, 12).translate(0, 8, 0);
  // 扇形向上发散的 5 道光束，每道围绕自身轴线转向镜头（圆柱公告板），保证任何角度都能看到
  const beams = [-0.42, -0.2, 0, 0.22, 0.45].map((tilt, i) => {
    const axis = new T.Vector3(Math.sin(tilt), Math.cos(tilt), -0.18).normalize();
    const m = new T.Mesh(geo, mat);
    m.renderOrder = 5;
    m.frustumCulled = false;
    m.scale.set(0.8 + (i % 2) * 0.5, 0.75 + ((i * 7) % 5) * 0.08, 1);
    group.add(m);
    return { m, axis };
  });
  const toCam = new T.Vector3(), side = new T.Vector3(), basis = new T.Matrix4();
  function face(camera) {
    toCam.subVectors(camera.position, origin);
    for (const { m, axis } of beams) {
      side.crossVectors(axis, toCam).normalize();
      const normal = toCam.clone().addScaledVector(axis, -toCam.dot(axis)).normalize();
      basis.makeBasis(side, axis, normal);
      m.quaternion.setFromRotationMatrix(basis);
    }
  }
  scene.add(group);
  return { group, mat, geo, face };
}

// ---------- 光环池：点燃、起飞、开门时从爆发点向外扩散 ----------
function makeRings(scene) {
  const mat = worldShaderMaterial({
    ...ADD,
    uniforms: {},
    vertexShader: /* glsl */`
      attribute float aAge; attribute vec3 aTint;
      varying vec2 st; varying float age; varying vec3 tint;
      void main(){ st = uv; age = aAge; tint = aTint;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      varying vec2 st; varying float age; varying vec3 tint;
      void main(){
        float r = length(st * 2.0 - 1.0);
        float band = smoothstep(0.78, 0.95, r) * (1.0 - smoothstep(0.95, 1.0, r));
        float inner = smoothstep(0.0, 0.95, r) * (1.0 - smoothstep(0.9, 1.0, r)) * 0.18;
        float fade = (1.0 - age) * (1.0 - age);
        gl_FragColor = vec4(tint * 2.2, (band + inner) * fade);
      }`,
  });
  const N = 8;
  const geo = new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const ages = new T.InstancedBufferAttribute(new Float32Array(N).fill(1), 1);
  const tints = new T.InstancedBufferAttribute(new Float32Array(N * 3), 3);
  geo.setAttribute('aAge', ages);
  geo.setAttribute('aTint', tints);
  const mesh = new T.InstancedMesh(geo, mat, N);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  scene.add(mesh);
  const live = Array.from({ length: N }, () => ({ t: 1, dur: 1, pos: new T.Vector3(), size: 1 }));
  const dummy = new T.Object3D();
  let next = 0;
  return {
    mesh, geo, mat,
    spawn(at, size, color) {
      const r = live[next];
      next = (next + 1) % N;
      r.t = 0; r.dur = 0.9 + size * 0.08; r.size = size; r.pos.copy(at);
      tints.setXYZ(live.indexOf(r), color.r, color.g, color.b);
      tints.needsUpdate = true;
    },
    update(dt) {
      live.forEach((r, i) => {
        r.t = Math.min(1, r.t + dt / r.dur);
        const k = 1 - Math.pow(1 - r.t, 3);
        dummy.position.copy(r.pos);
        dummy.scale.setScalar(r.t >= 1 ? 0 : 0.2 + r.size * k);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        ages.setX(i, r.t);
      });
      mesh.instanceMatrix.needsUpdate = true;
      ages.needsUpdate = true;
    },
  };
}

// ---------- 飞行光带：角色飞行时身后拖出一条渐隐的发光丝带 ----------
function makeRibbon(scene) {
  const N = 48;
  const pts = Array.from({ length: N }, () => new T.Vector3());
  const pos = new Float32Array(N * 2 * 3);
  const t = new Float32Array(N * 2);
  const idx = [];
  for (let i = 0; i < N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage));
  geo.setAttribute('aT', new T.BufferAttribute(t, 1));
  geo.setIndex(idx);
  for (let i = 0; i < N; i++) { t[i * 2] = t[i * 2 + 1] = i / (N - 1); }
  const mat = worldShaderMaterial({
    ...ADD,
    uniforms: { power: { value: 0 }, time: { value: 0 } },
    vertexShader: /* glsl */`attribute float aT; varying float vt; varying float side;
      void main(){ vt = aT; side = float(gl_VertexID % 2); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`uniform float power, time; varying float vt; varying float side;
      void main(){
        float across = 1.0 - abs(side * 2.0 - 1.0);
        float head = 1.0 - vt;
        float sparkle = 0.75 + 0.25 * sin(vt * 40.0 - time * 12.0);
        gl_FragColor = vec4(vec3(1.0, 0.86, 0.6) * 2.0, pow(head, 1.8) * (0.35 + 0.65 * across) * sparkle * 0.55 * power);
      }`,
  });
  const mesh = new T.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  scene.add(mesh);
  const side = new T.Vector3(), tangent = new T.Vector3(), view = new T.Vector3();
  let primed = false;
  return {
    mesh, geo, mat,
    update(dt, time, head, camera, flying) {
      const p = mat.uniforms.power;
      p.value = T.MathUtils.damp(p.value, flying ? 1 : 0, flying ? 4 : 2.2, dt);
      mat.uniforms.time.value = time;
      if (!primed) { pts.forEach((v) => v.copy(head)); primed = true; }
      // 头部跟随角色，其余节点按弹簧跟随前一个，形成柔顺曲线
      pts[0].copy(head);
      const k = 1 - Math.exp(-18 * dt);
      for (let i = 1; i < N; i++) pts[i].lerp(pts[i - 1], k);
      for (let i = 0; i < N; i++) {
        tangent.subVectors(pts[Math.max(0, i - 1)], pts[Math.min(N - 1, i + 1)]);
        view.subVectors(camera.position, pts[i]);
        side.crossVectors(tangent, view).normalize().multiplyScalar(0.16 * (1 - i / N) + 0.02);
        pos.set([pts[i].x + side.x, pts[i].y + side.y, pts[i].z + side.z], i * 6);
        pos.set([pts[i].x - side.x, pts[i].y - side.y, pts[i].z - side.z], i * 6 + 3);
      }
      geo.attributes.position.needsUpdate = true;
      mesh.visible = p.value > 0.01;
    },
  };
}

// ---------- 风的流线：细长半透明弧线掠过岛面与云海 ----------
function makeWindStreaks(scene) {
  const N = 14;
  const geo = new T.PlaneGeometry(1, 1, 24, 1);
  const mat = worldShaderMaterial({
    ...ADD,
    uniforms: { time: { value: 0 } },
    vertexShader: /* glsl */`
      attribute vec4 aSeed; uniform float time;
      varying float vx; varying float vy; varying float life;
      void main(){
        float cycle = 7.0 + aSeed.w * 5.0;
        float ph = fract(time / cycle + aSeed.x);
        life = sin(ph * 3.14159);
        vx = uv.x; vy = uv.y;
        vec3 p = vec3(0.0);
        float len = 5.0 + aSeed.y * 6.0;
        p.x = (uv.x - 0.5) * len + (ph - 0.5) * 34.0;
        p.z = sin(uv.x * 3.0 + aSeed.z * 6.28 + time * 0.4) * 0.9;
        p.y = (uv.y - 0.5) * 0.05 + sin(uv.x * 6.28 + time * 0.8 + aSeed.x * 6.28) * 0.35;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */`varying float vx; varying float vy; varying float life;
      void main(){
        float a = sin(vx * 3.14159);
        a *= a * (1.0 - abs(vy * 2.0 - 1.0));
        gl_FragColor = vec4(vec3(1.0, 0.96, 0.9), a * life * 0.32);
      }`,
  });
  const seeds = new Float32Array(N * 4);
  for (let i = 0; i < N * 4; i++) seeds[i] = Math.random();
  geo.setAttribute('aSeed', new T.InstancedBufferAttribute(seeds, 4));
  const mesh = new T.InstancedMesh(geo, mat, N);
  const d = new T.Object3D();
  for (let i = 0; i < N; i++) {
    const nearIsland = i < 8;
    d.position.set((Math.random() - 0.5) * 30, nearIsland ? 0.6 + Math.random() * 3 : -3 - Math.random() * 6, nearIsland ? 8 - Math.random() * 24 : -10 - Math.random() * 50);
    d.rotation.set(0, 0.35 + (Math.random() - 0.5) * 0.3, 0);
    d.updateMatrix();
    mesh.setMatrixAt(i, d.matrix);
  }
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  scene.add(mesh);
  return { mesh, geo, mat, update(time) { mat.uniforms.time.value = time; } };
}

// ---------- 总控 ----------
// gateOrigin：光门中心的世界坐标。sparks：现有粒子系统，包装其 burst 以自动补光环。
export function mountLevel1Vfx({ scene, sparks, scope, gateOrigin, grade }) {
  const rays = gateOrigin?makeGodRays(scene, gateOrigin):null;
  const dbg = new URLSearchParams(location.search).get('art');
  if (rays&&dbg === 'vfx') rays.mat.uniforms.power.value = 6;
  if (rays&&dbg === 'novfx') rays.group.visible = false;
  const rings = makeRings(scene);
  const ribbon = makeRibbon(scene);
  const wind = makeWindStreaks(scene);
  let flash = 0;

  // 大型爆发（≥ 40 颗）视为剧情节点：加光环和一次屏幕轻闪
  const original = sparks.burst;
  const tmp = new T.Color();
  sparks.burst = (at, total, color, spread = 1, gravity = -1) => {
    original(at, total, color, spread, gravity);
    if (total >= 40) {
      tmp.copy(color ?? new T.Color('#ffd089')).multiplyScalar(0.5);
      rings.spawn(at, 1.2 + spread * 0.7, tmp);
      flash = Math.max(flash, Math.min(0.22, total / 700));
    } else if (total >= 10) {
      rings.spawn(at, 0.9, new T.Color(1, 0.86, 0.6).multiplyScalar(0.35)); // 起跳、落地的小光圈
    }
  };

  scope.add(() => {
    sparks.burst = original;
    for (const fx of [rays, rings, ribbon, wind]) {
      if(!fx)continue;
      (fx.group ?? fx.mesh).removeFromParent();
      fx.geo.dispose();
      fx.mat.dispose();
    }
  });

  const head = new T.Vector3();
  return {
    update(time, dt, { hero, camera, flying }) {
      if(rays){
        rays.mat.uniforms.time.value = time;
        rays.face(camera);
      }
      rings.update(dt);
      head.copy(hero.position);
      head.y += 0.75;
      ribbon.update(dt, time, head, camera, flying);
      wind.update(time);
      flash = Math.max(0, flash - dt * 0.9);
      if (grade) grade.flash = flash;
    },
  };
}
