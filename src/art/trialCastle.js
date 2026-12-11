import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {castleLayout} from '../castleIsland.js';
import {PointLight} from 'three';
import castleUrl from '../../art/concepts/level9/crown-castle-tripo.glb?url';

// 模型正门朝 +Z，地基在 y=0，整栋宽度为 1。
export function placeTrialCastle(stage, crown, platformTop, solid, scope) {
  crown.name = 'TrialCrown';
  crown.visible = false;
  new GLTFLoader().loadAsync(castleUrl).then(({scene: castle}) => {
    const resources = new Set();
    castle.traverse(object => {
      if (!object.isMesh) return;
      object.castShadow = object.receiveShadow = true;
      resources.add(object.geometry);
      for (const material of [].concat(object.material)) {
        resources.add(material);
        for (const value of Object.values(material)) {
          if (value?.isTexture) resources.add(value);
        }
      }
    });
    scope.add(() => {
      castle.removeFromParent();
      for (const resource of resources) resource.dispose();
    });
    if (!scope.active) return;
    castle.name = 'TrialCastle';
    castle.scale.setScalar(castleLayout.size);
    castle.position.z = castleLayout.setback;
    castle.position.y = platformTop;
    stage.add(castle);
    const fill = new PointLight(0xffead4, 125, 19);
    fill.position.set(-3.2, 5.5, 8.8);
    stage.add(fill);
    scope.add(() => fill.removeFromParent());

    // 让原有光冠沿实体金冠正面的倾角落位，与屋脊共用一个轮廓。
    castle.add(crown);
    crown.position.set(.014, .806, .218);
    crown.rotation.x = -.32;
    crown.scale.set(.066, .044, .044);
    crown.visible = true;
    solid.bake(castle);
  }).catch(error => {
    if (!scope.active) return;
    crown.visible = true;
    console.warn('试炼城堡加载失败', error);
  });
}
