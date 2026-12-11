// 程序化滑翔 / 降落姿态。在 mixer.update 之后调用，把骨骼“指向”目标方向。
// 方向写在模型坐标系（角色面朝 +Z、上为 +Y、左手为 +X），身体整体俯仰由调用方控制，
// 所以这里的“-Z”在滑翔时指向世界上方，“-Y”指向身后。
// - glide：身体接近水平，双臂向两侧舒展略后掠，双腿并拢拖在身后、脚尖绷直，头抬起看前方
// - dive：双臂后收贴身，双腿伸直
// - flare：降落前身体立起，双臂前上方张开减速，双腿前伸准备着地
import * as T from 'three';

// [骨骼, 子骨骼, 滑翔方向, 俯冲方向, 降落方向]；x 分量对右侧自动镜像
const CHAIN = [
  ['hips', 'spine', [0, 1, -0.10], [0, 1, -0.04], [0, 1, 0.06]],
  ['spine', 'spine1', [0, 1, -0.16], [0, 1, -0.06], [0, 1, 0.04]],
  ['spine1', 'spine2', [0, 1, -0.20], [0, 1, -0.08], [0, 1, 0.02]],
  ['spine2', 'neck', [0, 1, -0.30], [0, 1, -0.20], [0, 1, 0.10]],
  ['neck', 'head', [0, 0.72, -0.70], [0, 0.66, -0.75], [0, 1, 0.12]],
  ['head', 'headtopend', [0, 0.50, -0.87], [0, 0.42, -0.91], [0, 1, 0.10]],
  ['leftarm', 'leftforearm', [1, -0.16, -0.10], [0.55, -0.85, -0.05], [1, 0.28, 0.34]],
  ['leftforearm', 'lefthand', [1, -0.20, -0.02], [0.45, -0.90, 0.02], [1, 0.40, 0.22]],
  ['lefthand', 'lefthandmiddle1', [1, -0.24, 0.04], [0.35, -0.94, 0.05], [1, 0.45, 0.10]],
  ['leftupleg', 'leftleg', [0.06, -1, 0.10], [0.03, -1, 0.02], [0.09, -1, 0.40]],
  ['leftleg', 'leftfoot', [0.04, -1, -0.16], [0.02, -1, -0.04], [0.05, -1, 0.02]],
  ['leftfoot', 'lefttoebase', [0.01, -0.85, 0.30], [0, -0.92, 0.25], [0, -0.35, 1]],
];

const qa = new T.Quaternion(), qb = new T.Quaternion(), qm = new T.Quaternion();
const pa = new T.Vector3(), pb = new T.Vector3(), cur = new T.Vector3(), want = new T.Vector3();
const g3 = new T.Vector3(), d3 = new T.Vector3(), f3 = new T.Vector3();

export function makeGlidePose(model, joints) {
  // 左右侧号：左臂在模型 +X 还是 -X
  model.updateMatrixWorld(true);
  const lw = model.worldToLocal(joints.get('leftarm').getWorldPosition(pa));
  const hw = model.worldToLocal(joints.get('hips').getWorldPosition(pb));
  const L = Math.sign(lw.x - hw.x) || 1;
  const links = [];
  for (const [a, b, g, d, f] of CHAIN) {
    const sides = a.startsWith('left') ? [['left', L], ['right', -L]] : [['', 1]];
    for (const [side, sx] of sides) {
      const ka = side ? a.replace('left', side) : a, kb = side ? b.replace('left', side) : b;
      const bone = joints.get(ka), child = joints.get(kb);
      if (!bone || !child) continue;
      const m = (v) => new T.Vector3(v[0] * sx, v[1], v[2]).normalize();
      links.push({ bone, child, g: m(g), d: m(d), f: m(f) });
    }
  }

  // weight：总权重（0 = 保持动画），dive / flare：在滑翔基础上的混合比例
  function apply(time, weight, dive, flare) {
    if (weight < 1e-3 || !links.length) return;
    model.updateMatrixWorld(true);
    model.getWorldQuaternion(qm);
    // 滑翔中的轻微起伏：双臂像在乘风，幅度很小
    const sway = Math.sin(time * 1.7) * 0.05 * (1 - dive) * (1 - flare);
    for (const { bone, child, g, d, f } of links) {
      g3.copy(g); if (bone.name.toLowerCase().includes('arm') || bone.name.toLowerCase().includes('hand')) g3.y += sway;
      want.copy(g3).lerp(d3.copy(d), dive).lerp(f3.copy(f), flare).normalize().applyQuaternion(qm);
      bone.getWorldPosition(pa);
      child.getWorldPosition(pb);
      cur.subVectors(pb, pa);
      if (cur.lengthSq() < 1e-10) continue;
      cur.normalize();
      // 世界空间转动量 → 骨骼局部旋转
      qa.setFromUnitVectors(cur, want);
      bone.getWorldQuaternion(qb).premultiply(qa);
      bone.parent.getWorldQuaternion(qa).invert();
      qb.premultiply(qa);
      bone.quaternion.slerp(qb, weight);
      bone.updateMatrixWorld(true);
    }
  }
  return { apply };
}
