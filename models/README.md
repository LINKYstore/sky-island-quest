# GLB 角色素材

在项目目录执行 `npm run gen:chars`（或 `node scripts/generateCharacters.mjs`）。脚本按 `scripts/generateCharacters.mjs` 的配方表重新生成以下四个文件，并输出大小和动画名称。脚本直接写入 GLB，运行时从此目录加载。

| 文件 | 第三关位置 |
| --- | --- |
| `npc_blacksmith.glb` | 光锻工坊门口 |
| `npc_mage.glb` | 星辉秘术屋门口 |
| `npc_innkeeper.glb` | 云栖旅店门口 |
| `npc_cartographer.glb` | 中央广场 |

每个角色共享同一套关节命名，包含 `Idle`、`Wave` 和 `Walk` 三个可循环的原地动作。可在第三关「导演调试」的「📦 预览外部GLB加载占位效果」里选择角色和动画。要替换成外部素材，可在 `src/town.js` 的角色配置中改用其他文件名，以免下次生成时覆盖外部文件。

将 KayKit、Quaternius 的 glTF 2.0 二进制素材，或从 Mixamo 下载后经 Blender 导出的 GLB，放在此目录。建议内嵌贴图、保留骨架与动画片段，使用 Y 轴朝上、角色面向 +Z、以米为单位的设置。Mixamo 动作可在 Blender 中命名为 Idle、Wave、Walk，并导出到同一个 GLB。请随素材保留下载来源、许可与署名要求。

React Three Fiber 场景可用 `<UniversalModelLoader url="/models/example.glb" position={[4, 8]} scale={1} autoGround defaultAnim="Idle" />`，通过 `animation="Wave"` 平滑切换片段。压缩素材可将与 Three.js 版本匹配的 DRACO 解码文件放到静态目录，再传入 `dracoPath`（例如 `/draco/`）。文件缺失时会显示星辉石雕。

## 第三关建筑外壳

将建筑 GLB 放在此目录，在 `src/townBuildings.json` 对应店铺中添加
`"customExteriorGlbUrl": "/models/building_blacksmith.glb"`。模型原点放在建筑占地中心，
地面为 Y=0，门洞朝 +Z。尺寸、门洞位置和开口宽度应与该店的蓝图一致。
双扇门、家具、交互与墙体碰撞由蓝图提供，导出的外壳应预留门洞。
可把屋顶、山墙和正面节点命名为 `Roof`、`Gable` 和 `Facade`，以便入室时单独淡出。
模型没有这些命名时，入室会淡出整座外壳。加载失败时会保留程序化建筑。
