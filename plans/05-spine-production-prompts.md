# 《Star Abyss》角色序列帧、恒星与行星图集提示词

> 用途：把“文字构型 → 可识别角色 IP → 5×5 可播放序列帧”拆成可验收的美术生产步骤。首版运行时只播放图集，不加载 Spine Runtime；历史 Spine 交接文件仅作旧资产兼容，不再是生产目标。所有美术只表现已锁定的结果，绝不参与战斗数值或事件裁决。

## 1. 生产规则

1. 先锁定 `SpeciesBlueprint`，再调用图片模型；生成图片不得反向修改属性、词条、胜负和历史事件。
2. 每个物种归入一种标准轮廓族：`flesh-biped`、`beast-quadruped`、`psionic-tentacled` 或 `mechanical`。生成图是身份与配件参考，不能为每位玩家随意创造一套不可复用的动作轮廓。
3. 近景角色使用序列帧图集；L4/L5 的高频节点、舰队、航线与粒子统一使用 Pixi 图集与 Ticker 变换；不使用 Spine Runtime。
4. 所有角色源图都要有完整轮廓、无遮挡关节和独立道具；禁止用飘带、烟雾、粒子或武器遮住肩、肘、髋、膝和踝。
5. 图片模型输出需要带提示词版本、蓝图校验和、模型版本、审核状态、源图哈希、格数与动作行映射。

## 2. 供系统拼接的变量

把下列占位符替换为已审核的组件文本，不直接接受玩家任意自由文本：

```text
{species_name}        物种名
{rig_family}          flesh-biped | beast-quadruped | psionic-tentacled | mechanical
{silhouette}          由“形态、运动、外壳”编译的剪影
{sensory_detail}      由“感官、神经与意志”编译的可见器官
{surface_material}    肉体、晶体、菌丝、金属、能量膜等材质
{element_palette}     元素与异常对应的 2–3 色，不可超出
{legacy_motif}        信仰、繁衍与传承词条形成的图腾
{prop}                可为空的单件道具
{blueprint_checksum}  版本化蓝图校验和
```

## 3. P0：角色定稿立绘提示词

用于账号档案、L1 编辑器、L2/L3 近景演出和图集生产的造型总参考；不是运行时动画文件。

```text
Use case: stylized-concept
Asset type: 2D game character key art and animation-sheet identity reference for Star Abyss
Primary request: Create one full-body original alien protagonist named "{species_name}".
Subject: {silhouette}; {sensory_detail}; {surface_material}; {legacy_motif}; optional prop: {prop}.
Style/medium: premium hand-painted 2D science-fantasy game character art, readable silhouette, restrained detail density, no UI.
Composition/framing: full body entirely visible, neutral three-quarter standing pose, feet visible, generous empty margin, head-to-toe centered.
Lighting/mood: deep-space rim light, controlled glow only along {element_palette} energy features.
Color palette: {element_palette}, black-blue shadows, preserve readable contrast at 128 px thumbnail size.
Constraints: anatomy compatible with the {rig_family} rig; keep shoulder, elbow, wrist, hip, knee and ankle contours visible; do not overlap limbs; no background scene, no text, no logo, no watermark, no cropped body, no extra characters.
Metadata reference: blueprint checksum {blueprint_checksum}.
```

## 4. P0：角色身份锚点源图提示词

每个通过定稿的角色只生成一次。该图是图集再生成的身份锚点；必须以上一节定稿立绘作为图生图角色锚点，保持角色身份一致。

```text
Use case: identity-preserve
Asset type: character identity cutout for a 2D web game animation pipeline
Input images: Image 1: approved key art of "{species_name}"; preserve this character exactly.
Primary request: Redraw the same character in a clean orthographic front-facing A-pose for identity-preserving 5x5 sequence-sheet generation.
Subject: same {silhouette}, {sensory_detail}, {surface_material}, {legacy_motif}, and {prop}.
Style/medium: clean high-resolution 2D painted source art with clearly separated readable body masses.
Composition/framing: full body, arms lowered 30 degrees from horizontal, hands open and fully visible, feet apart, symmetric stance, no perspective foreshortening, generous padding around the whole silhouette.
Scene/backdrop: perfectly flat solid #00ff00 chroma-key background for background removal.
Constraints: preserve identity, colors and materials from Image 1; no cast shadow, no floor, no fog, no particle effects, no glow crossing joints, no weapon crossing the torso, no cropped anatomy, no additional character, no text, no watermark; do not use #00ff00 on the character.
```

美术审核时应确认肩、肘、髋、膝和脚部没有被特效或背景遮挡；触手、尾巴、晶体环等只能作为可读的附属轮廓，不能让五行帧的主体比例失真。

## 5. 旧版多图动作参考（不参与当前生产）

当前生产只使用第 10 节的单张 5×5 图集提示词与固定五行动作映射。本节保留旧版单动作多格参考，供既有资产审阅，不得用于新角色的生成请求。

### `idle`：呼吸待机

```text
Use case: identity-preserve
Asset type: 2D game animation reference sheet
Input images: Image 1: approved key art of "{species_name}"; preserve identity exactly.
Primary request: Four evenly spaced key poses of the same character performing a restrained breathing idle loop: neutral, inhale, subtle weight shift, return to neutral.
Composition/framing: 4 equal vertical cells, full body in every cell, identical orthographic three-quarter camera, same ground line, same scale and padding.
Constraints: no locomotion, no attack, no new accessories, no text, no labels, no watermark, no cropped limbs, no inconsistent anatomy or costume.
```

### `move`：移动循环

```text
Use case: identity-preserve
Asset type: 2D game animation reference sheet
Input images: Image 1: approved key art of "{species_name}"; preserve identity exactly.
Primary request: Eight evenly spaced key poses of one complete looping movement cycle appropriate for {rig_family}; show clear contact, passing and recoil poses.
Composition/framing: 8 equal cells in a 4 by 2 grid, full body in every cell, strict side view, identical scale, same ground line and padding.
Constraints: preserve the approved character exactly; limbs never disappear behind smoke or effects; no camera movement, no background, no text, no labels, no watermark.
```

### `cast`：施放 / 攻击

```text
Use case: identity-preserve
Asset type: 2D game animation reference sheet
Input images: Image 1: approved key art of "{species_name}"; preserve identity exactly.
Primary request: Six key poses of the same character performing one readable attack or power-cast: anticipation, wind-up, release, impact, recovery, neutral.
Composition/framing: 6 equal cells in a 3 by 2 grid, full body in every cell, three-quarter view, identical camera, scale and ground line.
Lighting/mood: one compact {element_palette} energy effect at release and impact only, placed away from the body joints.
Constraints: preserve identity; make the weapon or power source readable; no large visual effect obscuring limbs; no background, text, labels, UI, watermark or extra entities.
```

### `hurt` 与 `defeat`：受击 / 失能

```text
Use case: identity-preserve
Asset type: 2D game animation reference sheet
Input images: Image 1: approved key art of "{species_name}"; preserve identity exactly.
Primary request: Four key poses: braced neutral, hit reaction, stagger, defeat or kneel. The character remains visibly identifiable in all poses.
Composition/framing: 4 equal vertical cells, full body, side-three-quarter view, same camera, ground line, scale and padding.
Constraints: preserve approved materials and anatomy; no gore; no body deformation that invalidates rigging; no text, labels, UI, background scene or watermark.
```

## 6. 四类轮廓族的补充短语

| 骨架族 | 加入 P0 提示词的短语 |
| --- | --- |
| `flesh-biped` | bilateral biped anatomy, two arms and two legs, visible pelvis and knees, one readable head silhouette |
| `beast-quadruped` | four-legged creature anatomy, clear shoulder and hip separation, tail kept separate from rear legs |
| `psionic-tentacled` | central levitating body, four primary tentacles with clear root points, secondary tendrils limited and non-overlapping |
| `mechanical` | articulated plates around visible pivots, modular torso, readable limb segmentation, no impossible interlocking geometry |

## 7. 序列帧图集与运行时验收

- 动作行名称固定为 `idle`、`attack`、`hurt`、`death`、`victory`；每行固定五帧，不能增删或重排。
- 导出白底审核源图和带透明通道的运行时图集 PNG/WebP，附 `animation-manifest.json`（图集格数、行映射、帧时长、角色校验和与源图哈希）。
- 每个角色需通过：128 px 可辨识、一次 `idle → attack → idle` 无跳格、`hurt` 不穿模、`death` 最后一帧可停住、移动端横屏安全区不遮挡指令区。
- 运行时同屏最多一张近景角色图集；地图上的舰队、节点、航线和战斗粒子全部由 Pixi 批量播放。

## 8. 恒星 25 宫格生成提示词与运行时映射

已用于生成 `public/assets/stars/star-atlas-25-v1.webp`。运行时把图集裁为 5×5，每格 400×400 像素；节点根据地图种子稳定选择一格。

```text
Use case: scientific-educational
Asset type: 2D web game star-type sprite sheet for Star Abyss
Primary request: A precisely aligned 5x5 grid of 25 different stellar phenomena for use as a sprite atlas. Each of the 25 equal square cells contains exactly one centered celestial object with generous black margins around it.
Scene/backdrop: pure black deep-space background inside every cell, with extremely subtle sparse pinprick stars only.
Subject: 25 distinct objects, in this exact left-to-right top-to-bottom order: 1 O-type blue giant, 2 blue supergiant, 3 Wolf-Rayet star, 4 luminous blue variable, 5 B-type main-sequence star, 6 A-type white star, 7 Vega-like white star with debris disk, 8 F-type yellow-white star, 9 Delta Scuti variable star, 10 G-type sun-like star, 11 active sun with restrained solar flares, 12 orange subgiant, 13 K-type orange dwarf, 14 orange giant, 15 Mira variable, 16 M-type red dwarf, 17 red giant, 18 red supergiant, 19 red hypergiant, 20 white dwarf, 21 neutron-star pulsar with narrow jets, 22 black hole with accretion disk, 23 binary star system, 24 planetary nebula with central star, 25 supernova explosion.
Style/medium: high-detail photorealistic NASA Hubble telescope-inspired space art, scientifically plausible stellar colors, scale, glow and proportions; designed to remain recognizable when cropped to one grid cell and displayed as a small game-map sprite.
Composition/framing: perfectly regular 5 by 5 square atlas, all cells identical size, crisp thin dark separators only, no labels, no numbers, no captions, no legend, no UI, no border outside the grid.
Lighting/mood: natural stellar emission against deep black; each object has distinct but controlled color, not neon fantasy.
Constraints: exactly 25 cells, one object per cell, object centered in its own cell, no text, no watermark, no logo, no extra galaxies, no planets, no spacecraft, no duplicate star types.
```

运行时动画：`PixiWorldMap` 将 5×5 恒星和行星图集裁切为可复用纹理，并用单一 Pixi `Ticker` 以约 8.5 秒周期驱动恒星 `0.92× → 1.12× → 0.92×` 的缓慢呼吸、亮度和光晕起伏；行星轨道、舰队浮动与航道脉冲也在同一显示循环内更新。系统详情栏的行星图标保持静态。表现不影响模拟、种子或回放；“减少动态效果”偏好会冻结世界内显示循环。

## 9. 行星 25 宫格 UI 图标提示词与运行时映射

已用于生成 `public/assets/planets/planet-atlas-25-v1.webp`。运行时把图集裁为 5×5，每格 400×400 像素；每颗已知恒星根据地图种子稳定派生三颗轨道子行星。它们只用于轨道点与系统详情栏，绝不改变资源、战争迷雾或战斗。

```text
Use case: stylized-concept
Asset type: 2D space-strategy game UI planet icon sprite sheet for Star Abyss
Primary request: A precisely aligned 5 by 5 grid containing 25 unique sci-fi planet icons. Each cell must contain exactly one centered planet, designed as a high-contrast small game-map UI asset.
Scene/backdrop: very dark black-blue space inside every cell with only a few tiny subtle stars.
Subject: 25 distinct planets in this exact left-to-right top-to-bottom order: 1 earth-like oceans and continents, 2 desert dunes, 3 lava volcanoes and magma, 4 frozen ice world and glaciers, 5 jungle forest world, 6 rocky cratered barren world, 7 gas giant with storm bands and one great red spot, 8 saturn-like ringed planet, 9 deep blue gas giant, 10 pink gas giant, 11 emerald green gas giant, 12 crystal planet with giant crystals, 13 diamond planet sparkling, 14 glass planet with mirror surface, 15 metallic iron planet, 16 mechanical cyber planet with tiny city lights, 17 hive planet with hexagonal patterns, 18 ghost planet translucent and misty, 19 rainbow colorful planet, 20 molten-core world with glowing cracks, 21 ocean world with enormous waves, 22 mushroom forest fantasy planet, 23 binary twin planets orbiting one another, 24 broken shattered planet with debris ring, 25 creation-core planet glowing with restrained runes.
Style/medium: polished realistic sci-fi game icon art, consistent space strategy UI style, readable silhouette and surface treatment at 16 pixels, detailed but not noisy.
Composition/framing: perfectly regular 5 by 5 atlas with 25 identical square cells, one object centered per cell, generous dark margin, thin dark cell separators only, no labels, no numbers, no legend, no outer UI frame.
Lighting/mood: colored atmospheric rim glow and physically plausible planetary highlights; controlled saturation against a dark interface.
Constraints: exactly 25 cells and no duplicates; no text, no logo, no watermark, no spacecraft, no characters, no extra planets, no unrelated celestial objects.
```

## 10. 当前运行时角色 5×5 动作图集提示词

生成前先用已审核的角色立绘作为 **Image 1 / identity reference**。本项目已产出 Glassborne 首套源图：`public/assets/characters/glassborne-animation-sheet-source-v1.png`；运行时透明 WebP：`public/assets/characters/glassborne-animation-sheet-v1.webp`。每格只保留角色与必要战斗效果，不能写入名字、数值、面板或任何角色资料。

```text
Use case: identity-preserve
Asset type: production 2D game character animation sprite sheet for Star Abyss
Input images: Image 1 is the approved character identity reference; preserve its silhouette, anatomy, eye, costume, materials and colors exactly.
Primary request: 5x5 grid character animation sprite sheet, 25 frames total, five rows and five columns. Every cell has equal size. The character is centered at the same scale and 3/4 front-facing camera in all 25 cells. Pure white background, clear thin grid separation, no overlap.
Row 1 — breathing idle: 1 inhale smallest, 2 chest rises, 3 exhale peak, 4 chest lowers, 5 returns seamlessly to the start.
Row 2 — attack: 1 ready stance, 2 wind-up, 3 full-force strike, 4 impact, 5 recovery.
Row 3 — hurt: 1 normal stance, 2 impact, 3 recoils backward, 4 trembling hit-stun, 5 recovers.
Row 4 — death: 1 standing alive, 2 fatal hit, 3 starts falling, 4 falling, 5 lying still dead.
Row 5 — victory: 1 relaxed after battle, 2 raises arms, 3 jumps cheering, 4 lands cheering, 5 proud victory pose.
Style/medium: high-quality 2D sci-fi game asset, dynamic but readable poses, 2048x2048, ultra-detailed.
Constraints: one identical character design in every frame; identical proportions, camera distance and cell placement; no role name, character information, text, labels, UI, watermark, extra characters, duplicate limbs, cropped body, background scene or inconsistent costume.
```

运行时按行映射：`idle=0`、`attack=1`、`hurt=2`、`death=3`、`victory=4`。呼吸行以 620 ms/帧循环；攻击、受击、死亡、胜利分别由生存检定与结果状态驱动。源图保存白底用于审核；WebP 发布版移除白底和格线、保留 5×5 布局。
