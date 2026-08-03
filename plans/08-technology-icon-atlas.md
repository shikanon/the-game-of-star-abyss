# 科技图标矩阵与坐标映射

## 交付

科技图标以四张透明 WebP 矩阵图管理，而不是拆成 30 个独立文件。运行时由 `src/game/techIconAtlas.ts` 使用 `background-size` 与 `background-position` 裁切精确单元格。

| 矩阵 | 规格 | 单元格 | 覆盖节点 |
| --- | --- | --- | --- |
| [肉体飞升](/Users/bytedance/Documents/the-game-of-star-abyss/public/assets/tech-icons/biological-tech-matrix-v1.webp) | 1254 × 1254，3 × 3 | 418 × 418 | 9 |
| [灵能飞升](/Users/bytedance/Documents/the-game-of-star-abyss/public/assets/tech-icons/psionic-tech-matrix-v1.webp) | 1254 × 1254，3 × 3 | 418 × 418 | 9 |
| [机械飞升](/Users/bytedance/Documents/the-game-of-star-abyss/public/assets/tech-icons/mechanical-tech-matrix-v1.webp) | 1254 × 1254，3 × 3 | 418 × 418 | 9 |
| [同源派系](/Users/bytedance/Documents/the-game-of-star-abyss/public/assets/tech-icons/lineage-tech-matrix-v1.webp) | 2172 × 724，3 × 1 | 724 × 724 | 3 |

四张运行时图均带 Alpha 通道；带色底的 `*-source-v1.png` 只留作美术复核与再抠图源文件。

## 坐标规则

- 原点是左上角：`(column: 0, row: 0)`。
- 肉体、灵能、机械：行是科技分支，列是 Tier 1 → Tier 3。
- 同源派系：只有一行，列从左到右为苔冠、裂隙、无声。
- CSS 裁切采用 `background-size: columns × 100% rows × 100%`；3×3 矩阵的位置分别为 0%、50%、100%。

## 肉体飞升矩阵

| 坐标 | 科技 ID | 图标主题 |
| --- | --- | --- |
| (0, 0) | `bio-gene-weave` | 基因重写：DNA 包裹活体舰壳 |
| (1, 0) | `bio-regenerative-hull` | 再生船壳：发光组织装甲 |
| (2, 0) | `bio-eternal-metabolism` | 恒星代谢巢：吞吐恒星能量 |
| (0, 1) | `bio-living-thruster` | 活体推进：肌束喷口 |
| (1, 1) | `bio-hunter-nerve` | 猎杀神经：捕食反射眼 |
| (2, 1) | `bio-pack-ambush` | 群体伏击：三舰夹击 |
| (0, 2) | `bio-spore-sense` | 孢网感知：触须感知球 |
| (1, 2) | `bio-symbiotic-compute` | 共生计算：神经珊瑚 |
| (2, 2) | `bio-ecology-jump` | 生态跃迁：生态裂隙 |

## 灵能飞升矩阵

| 坐标 | 科技 ID | 图标主题 |
| --- | --- | --- |
| (0, 0) | `psi-omen-array` | 预兆阵列：灵能星盘与内眼 |
| (1, 0) | `psi-probability-route` | 概率航路：未来航线汇聚 |
| (2, 0) | `psi-first-collapse` | 先手坍缩：手掌压缩战场 |
| (0, 1) | `psi-mind-chorus` | 心智合唱：三重意识共鸣 |
| (1, 1) | `psi-aegis` | 灵能护幕：舰船力场 |
| (2, 1) | `psi-collective-will` | 集体意志：意识环阵 |
| (0, 2) | `psi-rift-resonance` | 裂隙共鸣：晶体调谐叉 |
| (1, 2) | `psi-phase-projection` | 相位投射：多相位舰影 |
| (2, 2) | `psi-void-tempest` | 虚空风暴：灵能风暴眼 |

## 机械飞升矩阵

| 坐标 | 科技 ID | 图标主题 |
| --- | --- | --- |
| (0, 0) | `mech-autonomous-foundry` | 自治工厂：无人机轨道工厂 |
| (1, 0) | `mech-swarm-control` | 蜂群火控：联网攻击无人机 |
| (2, 0) | `mech-saturation-strike` | 饱和突击：有序导弹齐射 |
| (0, 1) | `mech-standard-dock` | 标准化船坞：模块环形舰坞 |
| (1, 1) | `mech-self-repair-armor` | 自愈装甲：纳米修复面板 |
| (2, 1) | `mech-zero-loss-wall` | 零损耗壁垒：多边形防线 |
| (0, 2) | `mech-quantum-radar` | 量子雷达：相位波纹天线 |
| (1, 2) | `mech-cognitive-jam` | 认知干扰：断裂敌方信号 |
| (2, 2) | `mech-predictive-lock` | 预测封锁：无人哨兵封航路 |

## 同源派系矩阵

| 坐标 | 科技 ID | 图标主题 |
| --- | --- | --- |
| (0, 0) | `lineage-verdant-spore-logistics` | 苔冠孢路：孢流环绕补给舰 |
| (1, 0) | `lineage-redline-formation` | 裂隙阵列学：红线三舰阵列 |
| (2, 0) | `lineage-stillness-null-signal` | 无声零讯号：静默舰群与黑环 |

## 验收约束

- 30 个 `technologyNodes` 必须各有一个唯一、边界合法的坐标。
- 运行时 WebP 必须有 4 个通道与 Alpha；矩阵背景在 UI 上保持透明。
- 图标只承担信息识别，科技节点本身仍是完整可点击按钮，不缩小触摸热区。
- `scripts/verify-strategy-tech.ts` 验证所有映射存在、不重叠、不过界。
