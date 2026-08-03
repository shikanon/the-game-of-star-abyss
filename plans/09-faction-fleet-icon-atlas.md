# 阵营舰队图标矩阵与界面接入

## 交付边界

舰队图标分成四张透明 WebP 图集，不拆成 21 个网络请求。`src/game/fleetIconAtlas.ts` 以稳定的范式、舰种和 `CivilizationBundle` ID 映射坐标；它不参与数值计算，克制和战力仍由 `src/game/strategyTech.ts` 决定。

| 图集 | 规格 | 单元格 | 使用位置 |
| --- | --- | --- | --- |
| [肉体舰队](/Users/bytedance/Documents/the-game-of-star-abyss/public/assets/fleet-icons/biological-fleet-matrix-v1.webp) | 2172 × 724，3 × 1 | 724 × 724 | 第 4 层舰队编成、星团星图战团、第 5 层我方战团 |
| [灵能舰队](/Users/bytedance/Documents/the-game-of-star-abyss/public/assets/fleet-icons/psionic-fleet-matrix-v1.webp) | 2172 × 724，3 × 1 | 724 × 724 | 同上 |
| [机械舰队](/Users/bytedance/Documents/the-game-of-star-abyss/public/assets/fleet-icons/mechanical-fleet-matrix-v1.webp) | 2172 × 724，3 × 1 | 724 × 724 | 同上 |
| [异源战团](/Users/bytedance/Documents/the-game-of-star-abyss/public/assets/fleet-icons/alien-battlegroup-matrix-v1.webp) | 1536 × 1024，4 × 3 | 384 × 341.33 | 第 5 层已解密文明节点、文明档案 |

每张 `*-source-v1.png` 保留色键源图，用于美术复核；运行时只加载带 Alpha 的 WebP。运行时图集已移除每个单元边缘的生成分隔线，避免 WebKit 在小尺寸裁切时出现亮色细边。完整资产登记在 `public/assets/manifest.json`。

## 玩家阵营：舰种语义不变，舰体语言随范式改变

三张玩家图集均为一行三格，坐标从左到右固定为突击、屏卫、干扰。这样即使切换飞升范式，玩家仍能靠轮廓一眼读出石头剪刀布关系。

| 坐标 | 肉体飞升 | 灵能飞升 | 机械飞升 | 战术职责 |
| --- | --- | --- | --- | --- |
| (0, 0) | 骨质猎杀尖舰 | 星界枪舰 | 无人突击巡洋舰 | 突击：克干扰 |
| (1, 0) | 再生甲壳壁垒 | 灵能新月护幕舰 | 模块堡垒航母 | 屏卫：克突击 |
| (2, 0) | 孢网干扰生体 | 相位织网舰 | 传感电子战舰 | 干扰：克屏卫 |

第 4 层星图卡展示当前编成中数量最高的舰种图标；科技与舰队页面展示三种完整编队。第 5 层的三个战团图标取自已继承的飞升范式，并在 Pixi 星图中以同一图集帧渲染。

## 异源文明战团矩阵

原点在左上角，坐标格式为 `(column, row)`。敌方图标在文明被“阅读自传”解密前不会显示，防止 UI 泄露战争迷雾信息。

| 坐标 | CivilizationBundle | 文明 | 战团标识 |
| --- | --- | --- | --- |
| (0, 0) | `verdigris-choir-v1` | 铜绿圣咏 | 森林船冠 |
| (1, 0) | `iron-continuum-v1` | 钢铁连续体 | 自愈六角堡垒 |
| (2, 0) | `luminous-archive-v1` | 辉光档案庭 | 预兆棱镜之眼 |
| (3, 0) | `ember-synod-v1` | 赤潮议会 | 耀斑突击月刃 |
| (0, 1) | `bodiless-court-v1` | 无身法庭 | 论证格构舰 |
| (1, 1) | `gravefleet-federation-v1` | 墓舟联邦 | 祖舰圣舟 |
| (2, 1) | `probability-cloister-v1` | 概率修院 | 概率晶格航团 |
| (3, 1) | `myriad-exchange-v1` | 万象市场 | 有机交易环舟 |
| (0, 2) | `darksun-foundry-v1` | 黯日铸廷 | 黑星铁砧舰 |
| (1, 2) | `pelagic-dream-v1` | 共梦深海 | 鹦鹉螺共梦舰 |
| (2, 2) | `light-devourers-v1` | 噬光种群 | 噬星猎场舰 |
| (3, 2) | `threshold-monastery-v1` | 门槛僧团 | 边界封锁门舰 |

## 实施与验收

- DOM HUD 使用 `FactionFleetIcon` 和 CSS `background-position` 裁切；图标仅做视觉提示，紧邻的文字仍提供名称与状态。
- 世界内星图由 `PixiWorldMap` 在初始化时切分四张图集。玩家战团和已解密异源节点均使用 Pixi `Sprite`，避免把地图动效重新迁回 React 或 CSS。
- 图集在首个需要它的第 4／5 层视图按需加载；不增加常驻模拟或联网请求。
- `scripts/verify-strategy-tech.ts` 验证每个范式三种舰种都存在唯一、合法坐标；12 个 `CivilizationBundle` 均有唯一且不越界的异源图标。
- 触屏热区不因图标改变：星图节点与战团棋子仍保持至少 48 × 48 px 的命中范围；图标本身均设为装饰性，不抢占点击。
