import type { ComponentChoice, LayerId } from './types'

export const layerMeta: Record<LayerId, { name: string; question: string; noun: string }> = {
  1: { name: '生物', question: '你是什么造的？', noun: '个体' },
  2: { name: '部落', question: '你和同类怎么相处？', noun: '族群' },
  3: { name: '母星', question: '你靠什么力量崛起？', noun: '行星' },
  4: { name: '星团', question: '你如何对待同族？', noun: '文明' },
  5: { name: '星系', question: '你要世界变成什么样？', noun: '星系' },
}

export const componentGroups: { title: string; choices: ComponentChoice[] }[] = [
  {
    title: '存在形态',
    choices: [
      { id: 'flesh', slot: '存在形态', name: '温血肉身', quote: '疼痛提醒你：这具身体仍属于你。', effect: { power: 2, vitality: 2, recovery: 1, abnormalResistance: -1 }, tag: '血肉', cost: 2, tradeoff: '容易积累异常，但恢复迅速', generationCue: 'warm translucent flesh, visible pulse lines' },
      { id: 'crystal', slot: '存在形态', name: '硅晶骨架', quote: '在压强之下，身体会记住形状。', effect: { vitality: 3, resistance: 2, physicalResistance: 3, elementalResistance: 2, agility: -1 }, tag: '矿质', cost: 3, tradeoff: '坚硬而迟缓，转向能力较弱', generationCue: 'faceted crystalline anatomy, luminous mineral joints' },
      { id: 'liquid', slot: '存在形态', name: '液态聚合', quote: '边界不是皮肤，而是暂时达成的共识。', effect: { agility: 2, evasion: 2, physicalResistance: 2, vitality: -1, frost: -2 }, tag: '流体', cost: 2, tradeoff: '畏惧冻结，难以维持固定器官', generationCue: 'cohesive liquid body, suspended inner organ-lights' },
      { id: 'energy', slot: '存在形态', name: '电磁灵体', quote: '你没有肉身，只有不肯熄灭的回路。', effect: { agility: 3, anomaly: 2, lightning: 2, void: 1, physicalResistance: 3, vitality: -3 }, tag: '能量', cost: 3, tradeoff: '生命上限很低，依赖能量环境', generationCue: 'non-corporeal electromagnetic silhouette, plasma filaments' },
    ],
  },
  {
    title: '结构与运动',
    choices: [
      { id: 'manylegs', slot: '结构与运动', name: '环节多足', quote: '每一只足都知道下一块地面在哪里。', effect: { agility: 2, speed: 3, evasion: 1, control: -1 }, tag: '疾行', cost: 2, tradeoff: '高速但难以精确协调复杂动作', generationCue: 'radial articulated legs, low stable gait' },
      { id: 'wings', slot: '结构与运动', name: '星帆翼膜', quote: '风还没有名字时，你已懂得借它离地。', effect: { agility: 3, evasion: 2, speed: 1, vitality: -1 }, tag: '翼膜', cost: 2, tradeoff: '轻盈但结构脆弱', generationCue: 'wide translucent sail wings, bioluminescent veins' },
      { id: 'tentacles', slot: '结构与运动', name: '编织触须', quote: '抓握、书写与猎杀，本就是同一种动作。', effect: { power: 1, accuracy: 2, control: 3, armorPierce: 1, speed: -1 }, tag: '触须', cost: 2, tradeoff: '控制优秀，直线移动较慢', generationCue: 'precise braided tentacles, tool-like tips' },
      { id: 'phase', slot: '结构与运动', name: '相位漂移', quote: '你不穿过障碍，只短暂离开它所在的世界。', effect: { agility: 2, evasion: 4, void: 2, anomaly: 2, vitality: -2 }, tag: '相位', cost: 3, tradeoff: '相位错位会损耗生命稳定性', generationCue: 'offset ghost contours, spatial afterimages' },
    ],
  },
  {
    title: '感官与认知',
    choices: [
      { id: 'echo', slot: '感官与认知', name: '回声感知', quote: '黑暗把一切声音交还给你。', effect: { intellect: 2, accuracy: 3, mentalResistance: 1 }, tag: '声呐', cost: 2, tradeoff: '无声环境会削弱感知', generationCue: 'concentric sensory ridges, resonant facial cavities' },
      { id: 'thermal', slot: '感官与认知', name: '热谱凝视', quote: '所有活物都在黑暗里承认自己的温度。', effect: { accuracy: 2, critical: 3, intellect: 1, mentalResistance: -1 }, tag: '热感', cost: 1, tradeoff: '容易被高热背景误导', generationCue: 'clustered infrared eyes, heat-sensing crown' },
      { id: 'magnetic', slot: '感官与认知', name: '磁场罗盘', quote: '世界的方向，写在不可见的力线上。', effect: { intellect: 2, lightning: 1, armorPierce: 2, resistance: 1 }, tag: '磁感', cost: 2, tradeoff: '强磁暴会造成认知噪声', generationCue: 'floating magnetite antennae, polarized halos' },
      { id: 'distributed', slot: '感官与认知', name: '分布式思维', quote: '没有任何一部分能独自说“我”。', effect: { intellect: 4, mentalResistance: 3, control: 1, critical: -1 }, tag: '群智', cost: 3, tradeoff: '决断慢，瞬时爆发能力较低', generationCue: 'multiple synchronized neural nodes, no central face' },
    ],
  },
  {
    title: '摄取与延续',
    choices: [
      { id: 'predation', slot: '摄取与延续', name: '猎食循环', quote: '其他生命，是尚未被你吸收的力量。', effect: { power: 2, critical: 2, recovery: 1, mentalResistance: -1 }, tag: '捕食', cost: 2, tradeoff: '高效但容易激化生态敌意', generationCue: 'specialized predatory maw, nutrient channels' },
      { id: 'photosynthesis', slot: '摄取与延续', name: '星光合成', quote: '只要恒星还亮着，你就不必乞求血肉。', effect: { vitality: 2, recovery: 2, fire: 1, speed: -1 }, tag: '光合', cost: 1, tradeoff: '黑暗环境中恢复显著下降', generationCue: 'solar leaf membranes, light-catching dorsal fins' },
      { id: 'chemosynthesis', slot: '摄取与延续', name: '化能胃囊', quote: '毒与酸，不过是还未整理的食谱。', effect: { resistance: 2, toxin: 4, corrosion: 4, armorPierce: 1, abnormalResistance: 2 }, tag: '化能', cost: 2, tradeoff: '爆发输出有限', generationCue: 'mineral digestion chambers, vent-like organs' },
      { id: 'memoryeater', slot: '摄取与延续', name: '吞噬记忆', quote: '你吃下的不是身体，而是它曾经知道的世界。', effect: { intellect: 3, anomaly: 3, control: 2, mentalResistance: -3 }, tag: '噬忆', cost: 3, tradeoff: '外来人格会侵蚀自我边界', generationCue: 'psychic feeding tendrils, memory motes inside body' },
    ],
  },
  {
    title: '元素与异常',
    choices: [
      { id: 'flamecore', slot: '元素与异常', name: '火焰核心', quote: '体内燃烧的不是器官，是一场被驯服的灾难。', effect: { power: 2, fire: 5, critical: 1, elementalResistance: -1, recovery: -1 }, tag: '火', cost: 3, tradeoff: '持续散热，恢复能力下降', generationCue: 'contained stellar flame core, ember cracks' },
      { id: 'frostmantle', slot: '元素与异常', name: '寒霜外套', quote: '缓慢不是迟钝，而是让敌人先被冻结。', effect: { frost: 5, control: 3, elementalResistance: 2, speed: -2 }, tag: '冰', cost: 2, tradeoff: '行动速度降低', generationCue: 'layered frost mantle, crystalline vapor' },
      { id: 'thundergland', slot: '元素与异常', name: '雷鸣腺体', quote: '疼痛沿着电光，变成了命令。', effect: { lightning: 5, speed: 2, anomaly: 2, accuracy: -1 }, tag: '雷', cost: 2, tradeoff: '放电会干扰自身精确感知', generationCue: 'arcing electric glands, luminous conductive spines' },
      { id: 'voidmembrane', slot: '元素与异常', name: '虚空薄膜', quote: '世界碰到你时，会忘记自己原本的边界。', effect: { void: 5, anomaly: 3, evasion: 2, physicalResistance: -2 }, tag: '虚空', cost: 3, tradeoff: '对实体冲击缺乏缓冲', generationCue: 'black iridescent membrane, starless apertures' },
    ],
  },
  {
    title: '原初冲动',
    choices: [
      { id: 'flocking', slot: '原初冲动', name: '趋群本能', quote: '先靠近彼此，意义才开始发生。', effect: { mentalResistance: 2, control: 1, recovery: 1, power: -1 }, tag: '趋群', cost: 1, tradeoff: '离群时战斗力下降', generationCue: 'paired signal organs, welcoming posture' },
      { id: 'territorial', slot: '原初冲动', name: '领地烙印', quote: '被你守住的边界，才配拥有名字。', effect: { power: 2, physicalResistance: 2, accuracy: 1, intellect: -1 }, tag: '领地', cost: 2, tradeoff: '面对陌生者时更难妥协', generationCue: 'territorial display crest, defensive stance' },
      { id: 'symbiosis', slot: '原初冲动', name: '共生渴望', quote: '真正完整的身体，可能由两个物种共同完成。', effect: { intellect: 2, recovery: 1, abnormalResistance: 2, vitality: 1 }, tag: '共生', cost: 2, tradeoff: '依赖伙伴维持最佳状态', generationCue: 'symbiotic companion organisms, interlocked anatomy' },
      { id: 'replication', slot: '原初冲动', name: '复制冲动', quote: '存在的唯一证明，是让世界到处都像你。', effect: { vitality: 2, speed: 1, anomaly: 2, abnormalResistance: -2 }, tag: '复制', cost: 3, tradeoff: '快速复制会积累结构错误', generationCue: 'budding duplicate forms, recursive body pattern' },
    ],
  },
  {
    title: '外壳与表征',
    choices: [
      { id: 'lumenarmor', slot: '外壳与表征', name: '辉甲鳞幕', quote: '每一片鳞都把恒星的余温藏成护符。', effect: { physicalResistance: 3, elementalResistance: 1, vitality: 1, evasion: -1 }, tag: '辉甲', cost: 1, tradeoff: '外壳反光，难以完全隐蔽', generationCue: 'layered luminous armor scales, warm starlight reflections' },
      { id: 'mycelialveil', slot: '外壳与表征', name: '菌丝披覆', quote: '你穿着一座会思考的微型森林。', effect: { recovery: 2, abnormalResistance: 2, toxin: 1, fire: -1 }, tag: '菌幕', cost: 2, tradeoff: '害怕持续高温与干燥', generationCue: 'soft mycelial mantle, drifting spores, living moss textures' },
      { id: 'mirrordermis', slot: '外壳与表征', name: '镜像真皮', quote: '敌人看见的，永远比你慢半拍。', effect: { evasion: 3, mentalResistance: 1, critical: 1, physicalResistance: -1 }, tag: '镜肤', cost: 2, tradeoff: '实体冲击更容易穿透表层', generationCue: 'prismatic mirror dermis, fractured reflected silhouettes' },
      { id: 'mistmantle', slot: '外壳与表征', name: '雾化伪装', quote: '你不是藏起来，而是成为背景的一部分。', effect: { evasion: 2, void: 1, anomaly: 2, accuracy: -1 }, tag: '雾幕', cost: 2, tradeoff: '高速行动会扰乱自身感知', generationCue: 'vapor mantle, dissolving silhouette, cold luminous fog' },
    ],
  },
  {
    title: '神经与意志',
    choices: [
      { id: 'stillmind', slot: '神经与意志', name: '静虑神经', quote: '在恐惧抵达之前，你已替它留出位置。', effect: { intellect: 2, control: 2, mentalResistance: 2, speed: -1 }, tag: '静虑', cost: 1, tradeoff: '决断之前需要更长的观察', generationCue: 'calm neural crown, slow pulsing thought rings' },
      { id: 'dreamcircuit', slot: '神经与意志', name: '梦潮回路', quote: '你的清醒只是漫长梦境的一种表面。', effect: { anomaly: 3, mentalResistance: 2, void: 1, accuracy: -1 }, tag: '梦潮', cost: 2, tradeoff: '现实细节偶尔会被梦境覆盖', generationCue: 'dreamlike neural filaments, floating memory constellations' },
      { id: 'painvow', slot: '神经与意志', name: '痛觉誓约', quote: '疼痛不是警报，而是下一次变强的证词。', effect: { power: 2, recovery: 1, abnormalResistance: 2, mentalResistance: -1 }, tag: '痛誓', cost: 2, tradeoff: '容易把退让误读成背叛', generationCue: 'ritual scar patterns, glowing vow sigils, resolute posture' },
      { id: 'archivebrain', slot: '神经与意志', name: '档案脑室', quote: '每一次失误都获得了永远不被遗忘的座位。', effect: { intellect: 3, accuracy: 2, control: 1, agility: -1 }, tag: '档案', cost: 2, tradeoff: '新刺激会被旧记忆拖慢', generationCue: 'transparent archive cranial chambers, orderly memory tablets' },
    ],
  },
  {
    title: '繁衍与传承',
    choices: [
      { id: 'sporelineage', slot: '繁衍与传承', name: '孢子星群', quote: '后代离开你时，会带走一小片完整的天空。', effect: { vitality: 2, recovery: 1, abnormalResistance: 1, speed: -1 }, tag: '孢群', cost: 1, tradeoff: '个体成长速度较慢', generationCue: 'orbiting spore satellites, tiny luminous offspring drifting nearby' },
      { id: 'covenantbirth', slot: '繁衍与传承', name: '盟约育成', quote: '生命不是复制，而是一场彼此许可的相遇。', effect: { mentalResistance: 2, control: 2, recovery: 1, power: -1 }, tag: '盟育', cost: 2, tradeoff: '孤立环境中延续效率下降', generationCue: 'paired ceremonial brood forms, shared light between organisms' },
      { id: 'moltmemory', slot: '繁衍与传承', name: '蜕壳遗传', quote: '旧身体留下来，替下一代解释何为代价。', effect: { physicalResistance: 2, resistance: 2, recovery: 1, speed: -1 }, tag: '蜕遗', cost: 2, tradeoff: '每次蜕变都暴露一段脆弱期', generationCue: 'shed ancestral shells, layered generational exoskeleton remnants' },
      { id: 'selfforge', slot: '繁衍与传承', name: '自举造体', quote: '你把自身拆成说明书，再从灰烬中重新阅读。', effect: { anomaly: 2, intellect: 2, void: 2, abnormalResistance: -1 }, tag: '自举', cost: 2, tradeoff: '复制失配会积累未知偏差', generationCue: 'self-assembling body fragments, recursive blueprint glyphs' },
    ],
  },
]

const currentComponents = new Map(componentGroups.flatMap((group) => group.choices).map((choice) => [choice.id, choice]))
const legacyComponentIds: Record<string, string> = {
  mist: 'liquid',
  mycelium: 'flesh',
  hive: 'distributed',
  predator: 'thermal',
  abyss: 'frostmantle',
  electric: 'thundergland',
  solar: 'flamecore',
}

export function migrateComponentPicks(savedPicks: ComponentChoice[] | undefined) {
  if (!Array.isArray(savedPicks)) return []
  const migrated = savedPicks.flatMap((saved) => {
    const current = currentComponents.get(saved.id) ?? currentComponents.get(legacyComponentIds[saved.id])
    return current ? [current] : []
  })
  return migrated.filter((choice, index) => migrated.findIndex((candidate) => candidate.slot === choice.slot) === index)
}
