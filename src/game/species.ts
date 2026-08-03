import type { ComponentChoice, SpeciesBlueprint, SpeciesRule, Stats } from './types'

export const SPECIES_BLUEPRINT_VERSION = 2 as const
export const SPECIES_BUDGET = 19

export const baseSpeciesStats: Stats = {
  power: 4,
  agility: 4,
  intellect: 4,
  vitality: 6,
  resistance: 2,
  anomaly: 0,
  physicalResistance: 1,
  elementalResistance: 1,
  mentalResistance: 1,
  abnormalResistance: 1,
  fire: 0,
  frost: 0,
  lightning: 0,
  toxin: 0,
  corrosion: 0,
  radiation: 0,
  void: 0,
  accuracy: 4,
  evasion: 4,
  critical: 2,
  speed: 4,
  armorPierce: 0,
  control: 0,
  recovery: 1,
}

const slotOrder = ['存在形态', '结构与运动', '感官与认知', '摄取与延续', '元素与异常', '原初冲动', '外壳与表征', '神经与意志', '繁衍与传承']

const ruleDefinitions: SpeciesRule[] = [
  { id: 'steam-overdrive', title: '蒸汽暴走', kind: 'synergy', componentIds: ['liquid', 'flamecore'], detail: '液态躯体把高蒸发代价换成瞬时爆发。', effect: { fire: 2, speed: 2, critical: 2, vitality: -1, recovery: -1 } },
  { id: 'phase-armor', title: '相变甲胄', kind: 'synergy', componentIds: ['liquid', 'frostmantle'], detail: '冻结与流动交替形成可自我修复的护层。', effect: { physicalResistance: 2, recovery: 1, speed: -1 } },
  { id: 'magneto-crystal', title: '磁晶阵列', kind: 'synergy', componentIds: ['crystal', 'magnetic'], detail: '晶格成为天然计算阵列，也更容易被强磁场锁定。', effect: { intellect: 2, accuracy: 2, lightning: 2, evasion: -1 } },
  { id: 'memory-weave', title: '记忆编织', kind: 'synergy', componentIds: ['tentacles', 'memoryeater'], detail: '触须能筛选吞入的记忆，但外来人格仍会残留。', effect: { intellect: 1, control: 3, mentalResistance: -1 } },
  { id: 'event-horizon-skin', title: '视界皮肤', kind: 'synergy', componentIds: ['phase', 'voidmembrane'], detail: '相位与虚空共振，使身体边界变成难以命中的事件视界。', effect: { void: 3, evasion: 2, anomaly: 1, abnormalResistance: -1 } },
  { id: 'solar-circuit', title: '恒星回路', kind: 'synergy', componentIds: ['energy', 'photosynthesis'], detail: '光能直接维持电磁灵体，缓解无实体生命的脆弱。', effect: { vitality: 2, recovery: 2, lightning: 1 } },
  { id: 'resonant-collective', title: '共鸣群智', kind: 'synergy', componentIds: ['distributed', 'flocking'], detail: '趋群本能让分布式节点更快达成共同决策。', effect: { control: 2, speed: 1, mentalResistance: 1 } },
  { id: 'heavy-flight-frame', title: '重载翼架', kind: 'tension', componentIds: ['crystal', 'wings'], detail: '晶体重量撕扯翼膜；能离地，但很难敏捷转向。', effect: { agility: -2, speed: -2, physicalResistance: 1 } },
  { id: 'metabolic-void', title: '无实体代谢', kind: 'tension', componentIds: ['energy', 'chemosynthesis'], detail: '化能器官缺少稳定载体，摄取效率被持续损耗。', effect: { recovery: -2, vitality: -1, corrosion: 1 } },
  { id: 'shared-hunger', title: '共享饥饿', kind: 'tension', componentIds: ['memoryeater', 'flocking'], detail: '被吞噬的外来记忆会沿群体连接扩散。', effect: { anomaly: 2, mentalResistance: -2, control: 1 } },
  { id: 'crystal-vow', title: '晶誓堡垒', kind: 'synergy', componentIds: ['crystal', 'lumenarmor', 'painvow'], detail: '骨架、辉甲与痛觉誓约共同把受击转化为稳定意志。', effect: { physicalResistance: 2, control: 2, recovery: 1, speed: -1 } },
  { id: 'dream-spores', title: '梦孢远航', kind: 'synergy', componentIds: ['dreamcircuit', 'sporelineage'], detail: '孢子携带微型梦潮离开母体，把陌生地貌先写成可居之梦。', effect: { anomaly: 2, intellect: 1, void: 1 } },
  { id: 'archive-echo', title: '回声档案', kind: 'synergy', componentIds: ['echo', 'archivebrain'], detail: '每一次回声都被写入脑室，令黑暗成为可检索的地图。', effect: { accuracy: 2, intellect: 2, control: 1 } },
]

const existenceNames: Record<string, string> = { flesh: '血', crystal: '晶', liquid: '潮', energy: '辉' }
const impulseNames: Record<string, string> = { flocking: '鸣裔', territorial: '疆族', symbiosis: '契生', replication: '复相' }

export function compileSpeciesBlueprint(picks: ComponentChoice[]): SpeciesBlueprint {
  const ordered = [...picks].sort((left, right) => slotOrder.indexOf(left.slot) - slotOrder.indexOf(right.slot))
  const chosenIds = new Set(ordered.map((pick) => pick.id))
  const rules = ruleDefinitions.filter((rule) => rule.componentIds.every((componentId) => chosenIds.has(componentId)))
  const stats = applyEffects([...ordered.map((pick) => pick.effect), ...rules.map((rule) => rule.effect)])
  const budgetUsed = ordered.reduce((total, pick) => total + pick.cost, 0)
  const componentIds = ordered.map((pick) => pick.id)
  const identityText = JSON.stringify({ version: SPECIES_BLUEPRINT_VERSION, componentIds, stats, rules: rules.map((rule) => rule.id) })
  const identitySeed = fnv1a(identityText)
  const checksum = identitySeed.toString(36)
  const existence = ordered.find((pick) => pick.slot === '存在形态')?.id ?? ''
  const impulse = ordered.find((pick) => pick.slot === '原初冲动')?.id ?? ''
  const speciesName = `${existenceNames[existence] ?? '无名'}${impulseNames[impulse] ?? '存在'}`
  const visualPrompt = [
    `Star Abyss civilization founder ${speciesName}`,
    ...ordered.map((pick) => pick.generationCue),
    'stylized 2D dark cosmic biology, full body identity portrait, consistent silhouette, transparent background',
  ].join(', ')

  return {
    schemaVersion: SPECIES_BLUEPRINT_VERSION,
    blueprintId: `species-${checksum}`,
    speciesName,
    componentIds,
    budgetUsed,
    budgetLimit: SPECIES_BUDGET,
    stats,
    rules,
    tags: ordered.map((pick) => pick.tag),
    visualPrompt,
    identitySeed,
    checksum,
  }
}

function applyEffects(effects: Partial<Stats>[]) {
  const stats = { ...baseSpeciesStats }
  for (const effect of effects) {
    for (const [key, value] of Object.entries(effect) as Array<[keyof Stats, number]>) {
      stats[key] = clamp(stats[key] + value, -5, 20)
    }
  }
  return stats
}

function fnv1a(input: string) {
  let hash = 2166136261
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

function clamp(value: number, minimum: number, maximum: number) {
  return Math.min(maximum, Math.max(minimum, value))
}
