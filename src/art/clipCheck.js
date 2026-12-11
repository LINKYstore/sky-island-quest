// 游戏内穿模检测：在当前姿态（含程序化滑翔姿态）下，从多个方向做射线，
// 统计第一个命中点是身体而不是长袍的比例。在浏览器里执行：window.__clipCheck()
import * as T from 'three';

export function installClipCheck(getModel) {
  window.__clipCheck = () => {
    const model = getModel();
    if (!model) return 'no model';
    model.updateMatrixWorld(true);
    let body, cloth;
    model.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      if (o.name.startsWith('SkyOutfit') || o.material?.name?.includes('SkyRobe')) cloth = o; else body = o;
    });
    if (!body || !cloth) return 'meshes missing';
    // 把蒙皮后的顶点烘成静态网格（每次调用重建，开销可以接受）
    const bake = (sk) => {
      const pos = sk.geometry.attributes.position, out = new Float32Array(pos.count * 3), v = new T.Vector3();
      for (let i = 0; i < pos.count; i++) { sk.getVertexPosition(i, v); v.applyMatrix4(sk.matrixWorld); out.set([v.x, v.y, v.z], i * 3); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(out, 3)); g.setIndex(sk.geometry.index);
      const m = new T.Mesh(g, new T.MeshBasicMaterial({ side: T.DoubleSide })); m.updateMatrixWorld(true); return m;
    };
    const B = bake(body), C = bake(cloth);
    const box = new T.Box3().setFromObject(C), c = box.getCenter(new T.Vector3()), size = box.getSize(new T.Vector3());
    // 按身体顶点的主骨骼分类，命中时报告是哪部分露出
    const sk = body.skeleton, idx = body.geometry.attributes.skinIndex, wt = body.geometry.attributes.skinWeight;
    const partOf = (vi) => {
      let best = 0, bi = 0;
      for (let k = 0; k < 4; k++) { const w = wt.getComponent(vi, k); if (w > best) { best = w; bi = idx.getComponent(vi, k); } }
      const n = sk.bones[bi]?.name ?? '';
      return /Hand|ForeArm|Foot|Toe|Head|Neck/.test(n) ? 'skip' : /UpLeg/.test(n) ? 'thigh' : /Leg/.test(n) ? 'shin' : /Arm|Shoulder/.test(n) ? 'upperarm' : 'torso';
    };
    const parts = {};
    const down = new T.Vector3();
    const scale = model.getWorldScale(new T.Vector3()).y;   // 3cm 是模型单位，换算到世界单位
    const ray = new T.Raycaster(), dir = new T.Vector3(), o = new T.Vector3(), right = new T.Vector3(), up = new T.Vector3();
    let bad = 0, total = 0;
    const R = Math.max(size.x, size.y, size.z);
    for (let ai = 0; ai < 12; ai++) for (const el of [-0.5, 0, 0.5]) {
      const a = (ai / 12) * Math.PI * 2;
      dir.set(-Math.cos(a), -el, -Math.sin(a)).normalize();
      right.set(-Math.sin(a), 0, Math.cos(a));
      up.crossVectors(right, dir).normalize();
      for (let i = 0; i < 24; i++) for (let j = 0; j < 24; j++) {
        o.copy(c).addScaledVector(dir, -R * 2).addScaledVector(right, (i / 23 - 0.5) * R).addScaledVector(up, (j / 23 - 0.5) * R);
        ray.set(o, dir);
        const hc = ray.intersectObject(C, false)[0];
        if (!hc) continue;                 // 视线上没有长袍：不在衣服覆盖范围
        const hb = ray.intersectObject(B, false)[0];
        if (!hb) continue;
        const p = partOf(hb.face.a);
        if (p === 'skip') continue;
        total++;
        if (hb.distance < hc.distance - 0.004 * scale) {
          // 腿部露出时区分：命中点下方 3cm 内仍有长袍 = 真正穿出裙片；否则是从下摆下方露出的膝盖
          if (p === 'thigh' || p === 'shin') {
            down.set(0, -1, 0); ray.set(hb.point, down); ray.far = 0.03 * scale;
            const under = ray.intersectObject(C, false)[0]; ray.far = Infinity;
            if (!under) { total--; continue; }
          }
          bad++; parts[p] = (parts[p] ?? 0) + 1;
        }
      }
    }
    B.geometry.dispose(); C.geometry.dispose();
    return { bad, total, pct: +(100 * bad / Math.max(total, 1)).toFixed(2), parts };
  };
}
