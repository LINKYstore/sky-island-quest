// 第一关美术：风格化光照补丁（作用于 MeshStandardMaterial / MeshPhysicalMaterial）
// - 冷色阴影：背光面不变黑，向青紫色偏移
// - 暖色边缘光：逆光方向（太阳在角色前方）时轮廓出现金色描边
// - 柔和的“绒毛”菲涅尔：受光面边缘微微提亮
import * as T from 'three';

export const artUniforms = {
  artSunDir: { value: new T.Vector3(-0.38, 0.3, -0.93).normalize() }, // 世界空间，指向太阳
  artRimColor: { value: new T.Color('#ffc98a').multiplyScalar(1.15) },
  artShadowColor: { value: new T.Color('#7d86b8') },
  artSkyColor: { value: new T.Color('#bcd2e6') },
  artStrength: { value: 1 },
};

const PATCHED = Symbol('artPatched');

export function stylizeMaterial(material, { rim = 1, shadow = 1, fuzz = 1, transmit = 0 } = {}) {
  if (!material || material[PATCHED]) return material;
  if (!(material.isMeshStandardMaterial || material.isMeshPhysicalMaterial)) return material;
  material[PATCHED] = true;
  const prev = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    prev?.call(material, shader, renderer);
    Object.assign(shader.uniforms, artUniforms, {
      artRim: { value: rim }, artShadow: { value: shadow }, artFuzz: { value: fuzz }, artTransmit: { value: transmit },
    });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vArtWorldNormal;\nvarying vec3 vArtWorldPos;')
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        vArtWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vArtWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vArtWorldNormal;
        varying vec3 vArtWorldPos;
        uniform vec3 artSunDir, artRimColor, artShadowColor, artSkyColor;
        uniform float artStrength, artRim, artShadow, artFuzz, artTransmit;`)
      .replace('#include <opaque_fragment>', `
        {
          vec3 N = normalize(vArtWorldNormal);
          vec3 V = normalize(cameraPosition - vArtWorldPos);
          float NdL = dot(N, artSunDir);
          float lum = dot(outgoingLight, vec3(0.2126, 0.7152, 0.0722));
          // 冷色阴影：背光面向青紫偏移，同时补一点天空色，防止死黑
          float back = smoothstep(0.25, -0.45, NdL);
          vec3 cool = outgoingLight * artShadowColor * 1.35 + diffuseColor.rgb * artSkyColor * 0.05;
          outgoingLight = mix(outgoingLight, cool, back * 0.35 * artShadow * artStrength);
          // 逆光边缘光：视线朝向太阳时最强
          float fres = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.0);
          float against = smoothstep(-0.2, 0.75, dot(-V, artSunDir));
          float rimMask = fres * (0.35 + 0.65 * against) * smoothstep(-0.6, 0.3, N.y + 0.4);
          outgoingLight += artRimColor * diffuseColor.rgb * rimMask * 1.6 * artRim * artStrength;
          outgoingLight += artRimColor * rimMask * 0.08 * artRim * artStrength;
          // 绒毛：受光面的柔和菲涅尔提亮
          outgoingLight += diffuseColor.rgb * fres * clamp(NdL, 0.0, 1.0) * 0.25 * artFuzz * artStrength;
          // 布料透光：视线朝向太阳、光从背面穿过时，薄布透出暖色
          float through = pow(clamp(dot(-V, artSunDir), 0.0, 1.0), 3.0) * smoothstep(0.2, -0.3, NdL);
          outgoingLight += diffuseColor.rgb * artRimColor * through * 1.1 * artTransmit * artStrength;
        }
        #include <opaque_fragment>`);
  };
  const prevKey = material.customProgramCacheKey?.bind(material);
  material.customProgramCacheKey = () => (prevKey ? prevKey() : '') + `|art${rim}${shadow}${fuzz}${transmit}`;
  material.needsUpdate = true;
  return material;
}

// 遍历场景，给所有受光材质打补丁。可多次调用，已处理过的会跳过。
export function stylizeScene(root, overrides = () => undefined) {
  root.traverse((obj) => {
    if (!obj.isMesh && !obj.isSkinnedMesh && !obj.isInstancedMesh) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of mats) {
      const options=overrides(obj,m);
      if(options!==null)stylizeMaterial(m,options);
    }
  });
}
