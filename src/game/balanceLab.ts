import { componentGroups } from './data'
import { SPECIES_BUDGET, compileSpeciesBlueprint } from './species'
import type { ComponentChoice, DoctrineAxis, SpeciesBlueprint, Stats } from './types'

export type BalancePathId = DoctrineAxis
export type BalanceScenarioId = 'skirmish' | 'rift' | 'siege'

export type RouteMatchup = {
  attacker: BalancePathId
  defender: BalancePathId
  state: 'advantage' | 'neutral'
  damageMultiplier: number
  summary: string
}

export const balancePaths: Array<{
  id: BalancePathId
  label: string
  shortLabel: string
  tone: 'gold' | 'violet' | 'cyan'
  base: Partial<Stats>
  perTier: Partial<Stats>
  strength: string
  pressure: string
}> = [
  {
    id: 'biological', label: '肉体飞升', shortLabel: '肉体', tone: 'gold',
    base: { vitality: 1, recovery: 1, power: 1, toxin: 1, abnormalResistance: 1 },
    perTier: { vitality: .7, recovery: .3, power: .75, resistance: .25 },
    strength: '续航与近距压制', pressure: '被控与精神压迫',
  },
  {
    id: 'psionic', label: '灵能飞升', shortLabel: '灵能', tone: 'violet',
    base: { intellect: 2, control: 2, mentalResistance: 2, anomaly: 2, accuracy: 1, void: 1, critical: 1 },
    perTier: { intellect: 1.1, control: .75, anomaly: .7, accuracy: .55, mentalResistance: .45 },
    strength: '先手控制与精确爆发', pressure: '实体承伤与持久消耗',
  },
  {
    id: 'mechanical', label: '机械飞升', shortLabel: '机械', tone: 'cyan',
    base: { resistance: 1.5, physicalResistance: 1.5, accuracy: 2, armorPierce: 1, vitality: 1, abnormalResistance: 1, speed: -1 },
    perTier: { resistance: .84, physicalResistance: .63, accuracy: .7, armorPierce: .64, vitality: .6, recovery: .1, elementalResistance: .35 },
    strength: '稳定命中与抗性结构', pressure: '异常渗透与转向迟滞',
  },
]

const routeCounterRules: Array<Omit<RouteMatchup, 'state'>> = [
  {
    attacker: 'biological', defender: 'psionic', damageMultiplier: 1.18,
    summary: '肉体以适应性代谢扰乱灵能锁定，压制灵能。',
  },
  {
    attacker: 'psionic', defender: 'mechanical', damageMultiplier: 1.42,
    summary: '灵能越过装甲直击控制中枢，压制机械。',
  },
  {
    attacker: 'mechanical', defender: 'biological', damageMultiplier: 1.1,
    summary: '机械以净化协议切断再生窗口，压制肉体。',
  },
]

export function describeRouteMatchup(attacker: BalancePathId, defender: BalancePathId): RouteMatchup {
  const rule = routeCounterRules.find((candidate) => candidate.attacker === attacker && candidate.defender === defender)
  return rule ? { ...rule, state: 'advantage' } : {
    attacker,
    defender,
    state: 'neutral',
    damageMultiplier: 1,
    summary: attacker === defender ? '同路线对局：由构型、阶位与操作策略决定胜势。' : '此方向不享受克制增幅；观察对手的反制窗口。',
  }
}

export const balanceScenarios: Array<{
  id: BalanceScenarioId
  label: string
  description: string
  rounds: number
  enemyEvasion: number
  enemyMitigation: number
  controlWeight: number
  recoveryWeight: number
}> = [
  { id: 'skirmish', label: '遭遇战', description: '6 回合内验证先手、命中与爆发。', rounds: 6, enemyEvasion: 5, enemyMitigation: .16, controlWeight: 1, recoveryWeight: .6 },
  { id: 'rift', label: '裂隙异常', description: '异常与精神抗性被放大，实体护甲收益下降。', rounds: 7, enemyEvasion: 7, enemyMitigation: .11, controlWeight: 1.45, recoveryWeight: .55 },
  { id: 'siege', label: '持久围城', description: '10 回合验证有效生命、恢复与长期伤害。', rounds: 10, enemyEvasion: 4, enemyMitigation: .23, controlWeight: .7, recoveryWeight: 1.35 },
]

export const adjustableStats: Array<{ key: keyof Stats; label: string; minimum: number; maximum: number; step: number }> = [
  { key: 'power', label: '力量', minimum: -3, maximum: 20, step: 1 },
  { key: 'agility', label: '敏捷', minimum: -3, maximum: 20, step: 1 },
  { key: 'intellect', label: '智力', minimum: -3, maximum: 20, step: 1 },
  { key: 'vitality', label: '生命', minimum: 0, maximum: 24, step: 1 },
  { key: 'resistance', label: '抗性', minimum: -3, maximum: 20, step: 1 },
  { key: 'anomaly', label: '异常', minimum: -3, maximum: 20, step: 1 },
  { key: 'accuracy', label: '命中', minimum: -3, maximum: 20, step: 1 },
  { key: 'evasion', label: '闪避', minimum: -3, maximum: 20, step: 1 },
  { key: 'critical', label: '暴击', minimum: -3, maximum: 20, step: 1 },
  { key: 'control', label: '控制', minimum: -3, maximum: 20, step: 1 },
]

export type CombatProfile = {
  blueprint: SpeciesBlueprint
  path: BalancePathId
  level: number
  stats: Stats
  dimensions: Record<'body' | 'mind' | 'mobility' | 'elemental' | 'resilience', number>
  baseDamage: number
  expectedDps: number
  effectiveHealth: number
  mitigation: number
  hitChance: number
  criticalChance: number
  initiative: number
  controlChance: number
  sustain: number
  combatScore: number
}

export type DuelEvent = {
  round: number
  actor: 'A' | 'B'
  damage: number
  remaining: number
  control: number
}

export type DuelResult = {
  events: DuelEvent[]
  healthA: number
  healthB: number
  winner: 'A' | 'B' | 'draw'
  expectedWinShareA: number
}

export type BalanceAssessment = {
  budget: { used: number; limit: number; delta: number }
  dimensionSpread: number
  pathVariance: number
  rating: 'stable' | 'watch' | 'critical'
  notes: string[]
}

export function defaultBalancePicks() {
  return componentGroups.map((group) => group.choices[0])
}

export function normalizeBalancePicks(picks: ComponentChoice[]) {
  const bySlot = new Map(picks.map((choice) => [choice.slot, choice]))
  return componentGroups.map((group) => bySlot.get(group.title) ?? group.choices[0])
}

export function pathForDoctrine(doctrine?: string): BalancePathId {
  if (doctrine === '灵能飞升') return 'psionic'
  if (doctrine === '机械飞升') return 'mechanical'
  return 'biological'
}

export function buildCombatProfile(input: {
  picks: ComponentChoice[]
  path: BalancePathId
  level: number
  scenario: BalanceScenarioId
  adjustments?: Partial<Stats>
}): CombatProfile {
  const blueprint = compileSpeciesBlueprint(normalizeBalancePicks(input.picks))
  return buildCombatProfileFromBlueprint({ ...input, blueprint })
}

export function buildCombatProfileFromBlueprint(input: {
  blueprint: SpeciesBlueprint
  path: BalancePathId
  level: number
  scenario: BalanceScenarioId
  adjustments?: Partial<Stats>
}): CombatProfile {
  const level = clamp(Math.round(input.level), 1, 5)
  const path = findPath(input.path)
  const scenario = findScenario(input.scenario)
  const stats = applyStats(input.blueprint.stats, path.base, scaleEffect(path.perTier, level - 1), input.adjustments)
  const elementalPeak = Math.max(stats.fire, stats.frost, stats.lightning, stats.toxin, stats.corrosion, stats.radiation, stats.void, 0)
  const mitigation = clamp(.045 + (stats.resistance * .016) + (stats.physicalResistance * .011) + (stats.elementalResistance * .008), .04, .58)
  const hitChance = clamp(.62 + (stats.accuracy * .026) + (stats.agility * .007) - (scenario.enemyEvasion * .015), .35, .96)
  const criticalChance = clamp(.05 + stats.critical * .027 + stats.anomaly * .006, .02, .62)
  const initiative = Math.round(20 + stats.speed * 3 + stats.agility * 2 + stats.control * .55)
  const controlChance = clamp(.02 + stats.control * .029 + stats.anomaly * .009, .02, .54)
  const baseDamage = Math.max(4, 13 + stats.power * 3.4 + stats.intellect * 2.05 + stats.agility * .9 + elementalPeak * 1.5 + stats.armorPierce * 1.35)
  const expectedDps = baseDamage * hitChance * (1 + criticalChance * .55) * (1 - scenario.enemyMitigation) * (1 + controlChance * scenario.controlWeight * .12)
  const sustain = Math.max(0, stats.recovery * (2.25 + scenario.recoveryWeight) + stats.abnormalResistance * .6 + stats.mentalResistance * .35)
  const effectiveHealth = Math.max(24, (42 + stats.vitality * 10 + level * 8) * (1 + mitigation) + sustain * scenario.rounds * .7)
  const dimensions = dimensionScores(stats, elementalPeak)
  const combatScore = Math.round(expectedDps * 1.75 + effectiveHealth * .14 + initiative * .25 + sustain * 1.1)
  return { blueprint: input.blueprint, path: input.path, level, stats, dimensions, baseDamage, expectedDps, effectiveHealth, mitigation, hitChance, criticalChance, initiative, controlChance, sustain, combatScore }
}

export function comparePaths(input: Omit<Parameters<typeof buildCombatProfile>[0], 'path'>) {
  return balancePaths.map((path) => buildCombatProfile({ ...input, path: path.id }))
}

export function simulateDuel(profileA: CombatProfile, profileB: CombatProfile, scenarioId: BalanceScenarioId): DuelResult {
  const scenario = findScenario(scenarioId)
  let healthA = profileA.effectiveHealth
  let healthB = profileB.effectiveHealth
  let penaltyA = 0
  let penaltyB = 0
  const events: DuelEvent[] = []
  const order: Array<'A' | 'B'> = profileA.initiative >= profileB.initiative ? ['A', 'B'] : ['B', 'A']
  const profiles = { A: profileA, B: profileB }
  for (let round = 1; round <= scenario.rounds && healthA > 0 && healthB > 0; round += 1) {
    for (const actor of order) {
      if (healthA <= 0 || healthB <= 0) break
      const target = actor === 'A' ? 'B' : 'A'
      const attacker = profiles[actor]
      const defender = profiles[target]
      const outgoingPenalty = actor === 'A' ? penaltyA : penaltyB
      const matchup = describeRouteMatchup(attacker.path, defender.path)
      const hitChance = clamp(attacker.hitChance + (attacker.stats.accuracy - defender.stats.evasion) * .006, .28, .96)
      const rawDamage = attacker.baseDamage * hitChance * (1 + attacker.criticalChance * .55) * (1 - defender.mitigation) * matchup.damageMultiplier * (1 - outgoingPenalty)
      const damage = Math.max(1, Math.round(rawDamage * 10) / 10)
      const appliedControl = clamp(attacker.controlChance * scenario.controlWeight * .28, 0, .18)
      if (target === 'A') {
        healthA = Math.max(0, healthA - damage)
        penaltyA = appliedControl
      } else {
        healthB = Math.max(0, healthB - damage)
        penaltyB = appliedControl
      }
      events.push({ round, actor, damage, remaining: target === 'A' ? healthA : healthB, control: appliedControl })
    }
    if (healthA > 0) healthA = Math.min(profileA.effectiveHealth, healthA + profileA.sustain * .25)
    if (healthB > 0) healthB = Math.min(profileB.effectiveHealth, healthB + profileB.sustain * .25)
  }
  // The visible timeline is capped once one side is defeated, but balance
  // judgement must remain continuous. A binary surviving-health ratio makes
  // near-equal six-round fights look like 100/0 outcomes. Compare the two
  // expected times-to-defeat instead, including recovery and control pressure.
  const timeA = expectedSurvivalTime(profileA, profileB, scenario)
  const timeB = expectedSurvivalTime(profileB, profileA, scenario)
  const expectedWinShareA = Number((timeA / Math.max(timeA + timeB, .001)).toFixed(3))
  const winner = Math.abs(expectedWinShareA - .5) < .03 ? 'draw' : expectedWinShareA > .5 ? 'A' : 'B'
  return { events, healthA: Number(healthA.toFixed(1)), healthB: Number(healthB.toFixed(1)), winner, expectedWinShareA }
}

export function assessBalance(input: {
  profile: CombatProfile
  paths: CombatProfile[]
  duel: DuelResult
}): BalanceAssessment {
  const values = Object.values(input.profile.dimensions)
  const dimensionSpread = Math.max(...values) - Math.min(...values)
  const scores = input.paths.map((path) => path.combatScore)
  const mean = scores.reduce((total, score) => total + score, 0) / scores.length
  const pathVariance = Math.round(((Math.max(...scores) - Math.min(...scores)) / Math.max(mean, 1)) * 100)
  const budget = { used: input.profile.blueprint.budgetUsed, limit: SPECIES_BUDGET, delta: input.profile.blueprint.budgetLimit - input.profile.blueprint.budgetUsed }
  const notes: string[] = []
  if (budget.delta < 0) notes.push(`构型超出预算 ${Math.abs(budget.delta)} 点；不能拿它作为正式平衡样本。`)
  if (dimensionSpread >= 34) notes.push('维度离散度过高：这是强烈的打法取舍，需在不利场景验证是否仍有可玩回合。')
  else if (dimensionSpread <= 13) notes.push('维度高度均衡：容错良好，但需要确认没有因此覆盖专精路线的特色。')
  else notes.push('维度分布保留了可读的长板与短板，适合继续看对局而非只看总分。')
  if (pathVariance > 13) notes.push(`三条飞升路线的同构型战力差为 ${pathVariance}%：超过 13% 警戒线，应调整成长系数或场景克制。`)
  else notes.push(`三条飞升路线的同构型战力差为 ${pathVariance}%：仍在 13% 警戒线内。`)
  const duelDelta = Math.abs(input.duel.expectedWinShareA - .5)
  if (duelDelta > .2) notes.push('当前对局预期胜率偏向超过 70/30；检查先手、减伤与控制链是否叠乘过强。')
  else notes.push('当前对局未出现单边碾压；再切换裂隙和围城场景检验克制关系。')
  const rating: BalanceAssessment['rating'] = budget.delta < 0 || pathVariance > 18 || duelDelta > .32 ? 'critical' : pathVariance > 13 || dimensionSpread > 34 || duelDelta > .2 ? 'watch' : 'stable'
  return { budget, dimensionSpread, pathVariance, rating, notes }
}

function dimensionScores(stats: Stats, elementalPeak: number) {
  return {
    body: clamp(Math.round(37 + stats.power * 3 + stats.vitality * 3 + stats.physicalResistance * 3), 0, 100),
    mind: clamp(Math.round(36 + stats.intellect * 4 + stats.mentalResistance * 3 + stats.control * 3), 0, 100),
    mobility: clamp(Math.round(34 + stats.agility * 3 + stats.speed * 3 + stats.evasion * 2 + stats.accuracy), 0, 100),
    elemental: clamp(Math.round(35 + elementalPeak * 5 + stats.anomaly * 3 + stats.armorPierce * 1.5), 0, 100),
    resilience: clamp(Math.round(32 + stats.resistance * 4 + stats.elementalResistance * 2 + stats.abnormalResistance * 2 + stats.recovery * 2 + stats.vitality * 1.5), 0, 100),
  }
}

function applyStats(base: Stats, ...effects: Array<Partial<Stats> | undefined>) {
  const next = { ...base }
  for (const effect of effects) {
    if (!effect) continue
    for (const [key, value] of Object.entries(effect) as Array<[keyof Stats, number]>) next[key] += value
  }
  return next
}

function scaleEffect(effect: Partial<Stats>, multiplier: number) {
  return Object.fromEntries(Object.entries(effect).map(([key, value]) => [key, Number((value * multiplier).toFixed(2))])) as Partial<Stats>
}

function findPath(id: BalancePathId) {
  return balancePaths.find((path) => path.id === id) ?? balancePaths[0]
}

function findScenario(id: BalanceScenarioId) {
  return balanceScenarios.find((scenario) => scenario.id === id) ?? balanceScenarios[0]
}

function expectedSurvivalTime(defender: CombatProfile, attacker: CombatProfile, scenario: ReturnType<typeof findScenario>) {
  const matchup = describeRouteMatchup(attacker.path, defender.path)
  const baseIncoming = attacker.baseDamage
    * clamp(attacker.hitChance + (attacker.stats.accuracy - defender.stats.evasion) * .006, .28, .96)
    * (1 + attacker.criticalChance * .55)
    * (1 - defender.mitigation)
    * matchup.damageMultiplier
  const controlledIncoming = baseIncoming * (1 - defender.controlChance * scenario.controlWeight * .28)
  const netIncoming = Math.max(1, controlledIncoming - defender.sustain * .25)
  return defender.effectiveHealth / netIncoming
}

function clamp(value: number, minimum: number, maximum: number) {
  return Math.min(maximum, Math.max(minimum, value))
}
