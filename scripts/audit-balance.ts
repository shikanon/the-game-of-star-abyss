import { balancePaths, balanceScenarios, buildCombatProfileFromBlueprint, simulateDuel } from '../src/game/balanceLab'
import { componentGroups } from '../src/game/data'
import { compileSpeciesBlueprint } from '../src/game/species'
import type { ComponentChoice } from '../src/game/types'

type Metric = { count: number; sum: number; minimum: number; maximum: number }
type DuelMetric = Metric & { lopsided: number }

const metric = (): Metric => ({ count: 0, sum: 0, minimum: Number.POSITIVE_INFINITY, maximum: Number.NEGATIVE_INFINITY })
const duelMetric = (): DuelMetric => ({ ...metric(), lopsided: 0 })

function record(target: Metric, value: number) {
  target.count += 1
  target.sum += value
  target.minimum = Math.min(target.minimum, value)
  target.maximum = Math.max(target.maximum, value)
}

function summarize(target: Metric) {
  return {
    mean: round(target.sum / Math.max(target.count, 1)),
    minimum: round(target.minimum),
    maximum: round(target.maximum),
    count: target.count,
  }
}

const totalBuilds = componentGroups.reduce((total, group) => total * group.choices.length, 1)
const scoreByPathScenarioTier = new Map<string, Metric>()
const varianceByScenarioTier = new Map<string, Metric>()
const dimensionSpread = metric()
const choiceScore = new Map<string, Metric>()
const duelByPairScenario = new Map<string, DuelMetric>()
let validBuilds = 0
let overBudgetBuilds = 0
let highest = { score: Number.NEGATIVE_INFINITY, build: '', path: '', scenario: '', tier: 0 }
let lowest = { score: Number.POSITIVE_INFINITY, build: '', path: '', scenario: '', tier: 0 }
let highestVariance = { value: Number.NEGATIVE_INFINITY, build: '', scenario: '', tier: 0 }

forEachBuild((picks) => {
  const blueprint = compileSpeciesBlueprint(picks)
  if (blueprint.budgetUsed > blueprint.budgetLimit) {
    overBudgetBuilds += 1
    return
  }
  validBuilds += 1
  const label = blueprint.componentIds.join('+')
  const canonicalScores: number[] = []

  for (const scenario of balanceScenarios) {
    for (let tier = 1; tier <= 5; tier += 1) {
      const profiles = balancePaths.map((path) => buildCombatProfileFromBlueprint({ blueprint, path: path.id, level: tier, scenario: scenario.id }))
      const scores = profiles.map((profile) => profile.combatScore)
      const variance = (Math.max(...scores) - Math.min(...scores)) / Math.max(scores.reduce((total, score) => total + score, 0) / scores.length, 1) * 100
      const caseKey = `${scenario.id}:T${tier}`
      record(varianceByScenarioTier.get(caseKey) ?? setMetric(varianceByScenarioTier, caseKey), variance)
      if (variance > highestVariance.value) highestVariance = { value: variance, build: label, scenario: scenario.id, tier }
      for (const profile of profiles) {
        const scoreKey = `${scenario.id}:T${tier}:${profile.path}`
        record(scoreByPathScenarioTier.get(scoreKey) ?? setMetric(scoreByPathScenarioTier, scoreKey), profile.combatScore)
        const values = Object.values(profile.dimensions)
        record(dimensionSpread, Math.max(...values) - Math.min(...values))
        if (profile.combatScore > highest.score) highest = { score: profile.combatScore, build: label, path: profile.path, scenario: scenario.id, tier }
        if (profile.combatScore < lowest.score) lowest = { score: profile.combatScore, build: label, path: profile.path, scenario: scenario.id, tier }
      }
      if (scenario.id === 'skirmish' && tier === 3) canonicalScores.push(scores.reduce((total, score) => total + score, 0) / scores.length)
      if (tier === 3) {
        for (let left = 0; left < profiles.length; left += 1) {
          for (let right = left + 1; right < profiles.length; right += 1) {
            const duel = simulateDuel(profiles[left]!, profiles[right]!, scenario.id)
            const duelKey = `${scenario.id}:${profiles[left]!.path}-${profiles[right]!.path}`
            const target = duelByPairScenario.get(duelKey) ?? setMetric(duelByPairScenario, duelKey, duelMetric())
            record(target, duel.expectedWinShareA)
            if (duel.expectedWinShareA <= .3 || duel.expectedWinShareA >= .7) target.lopsided += 1
          }
        }
      }
    }
  }

  const canonicalScore = canonicalScores[0] ?? 0
  for (const choice of picks) record(choiceScore.get(choice.id) ?? setMetric(choiceScore, choice.id), canonicalScore)
})

const components = componentGroups.map((group) => {
  const choices = group.choices.map((choice) => ({ choice, summary: summarize(choiceScore.get(choice.id)!) }))
  const mean = choices.reduce((total, entry) => total + entry.summary.mean, 0) / choices.length
  return {
    slot: group.title,
    spread: round(Math.max(...choices.map((entry) => entry.summary.mean)) - Math.min(...choices.map((entry) => entry.summary.mean))),
    choices: choices.map(({ choice, summary }) => ({ id: choice.id, name: choice.name, averageCombatScore: summary.mean, deltaFromSlotMean: round(summary.mean - mean) })),
  }
})

const variance = Object.fromEntries([...varianceByScenarioTier.entries()].map(([key, value]) => [key, summarize(value)]))
const scoreMatrix = Object.fromEntries([...scoreByPathScenarioTier.entries()].map(([key, value]) => [key, summarize(value)]))
const duels = Object.fromEntries([...duelByPairScenario.entries()].map(([key, value]) => [key, { ...summarize(value), lopsidedRate: round(value.lopsided / Math.max(value.count, 1) * 100) }]))
const rpsCycle = Object.fromEntries(balanceScenarios.map((scenario) => [scenario.id, {
  biologicalOverPsionic: duels[`${scenario.id}:biological-psionic`],
  psionicOverMechanical: duels[`${scenario.id}:psionic-mechanical`],
  mechanicalOverBiological: invertDuelSummary(duels[`${scenario.id}:biological-mechanical`]),
}]))
const report = {
  totalBuilds,
  validBuilds,
  overBudgetBuilds,
  scoreMatrix,
  pathVariance: variance,
  dimensionSpread: summarize(dimensionSpread),
  sameBlueprintDuels: duels,
  rpsCycle,
  componentMarginalScore: components,
  outliers: { highest, lowest, highestPathVariance: { ...highestVariance, value: round(highestVariance.value) } },
}

const policy = {
  maximumMeanPathVariance: 13,
  maximumSingleBuildPathVariance: 18,
  expectedRouteWinShareRange: [.35, .65],
  cyclicAdvantageWinShareRange: [.53, .60],
  maximumLopsidedRouteDuelRate: 5,
  maximumComponentSlotSpread: 16,
}
const violations: string[] = []
for (const [key, value] of Object.entries(variance)) {
  if (value.mean > policy.maximumMeanPathVariance) violations.push(`${key} 平均路线差异 ${value.mean}% 超过 ${policy.maximumMeanPathVariance}%`)
  if (value.maximum > policy.maximumSingleBuildPathVariance) violations.push(`${key} 单构型路线差异 ${value.maximum}% 超过 ${policy.maximumSingleBuildPathVariance}%`)
}
for (const [key, value] of Object.entries(duels)) {
  if (value.mean < policy.expectedRouteWinShareRange[0] || value.mean > policy.expectedRouteWinShareRange[1]) {
    violations.push(`${key} 路线胜率 ${value.mean} 超出 ${policy.expectedRouteWinShareRange.join('–')}`)
  }
  if (value.lopsidedRate > policy.maximumLopsidedRouteDuelRate) violations.push(`${key} 存在 ${value.lopsidedRate}% 的极端碾压对局`)
}
for (const [scenario, cycle] of Object.entries(rpsCycle)) {
  const advantagedShares = [cycle.biologicalOverPsionic.mean, cycle.psionicOverMechanical.mean, cycle.mechanicalOverBiological.mean]
  for (const share of advantagedShares) {
    if (share < policy.cyclicAdvantageWinShareRange[0] || share > policy.cyclicAdvantageWinShareRange[1]) {
      violations.push(`${scenario} 循环克制胜率 ${round(share)} 超出 ${policy.cyclicAdvantageWinShareRange.join('–')}`)
    }
  }
}
for (const component of components) {
  if (component.spread > policy.maximumComponentSlotSpread) violations.push(`${component.slot} 组件边际战力跨度 ${component.spread} 超过 ${policy.maximumComponentSlotSpread}`)
}

console.log(JSON.stringify({ ...report, policy, violations }, null, 2))
if (violations.length > 0) {
  console.error(`balance audit failed:\n${violations.map((violation) => `- ${violation}`).join('\n')}`)
  process.exitCode = 1
}

function forEachBuild(callback: (picks: ComponentChoice[]) => void, index = 0, choices: ComponentChoice[] = []) {
  if (index === componentGroups.length) {
    callback(choices)
    return
  }
  for (const choice of componentGroups[index]!.choices) forEachBuild(callback, index + 1, [...choices, choice])
}

function setMetric<T extends Metric>(map: Map<string, T>, key: string, initial: T = metric() as T) {
  map.set(key, initial)
  return initial
}

function invertDuelSummary(summary: { mean: number; minimum: number; maximum: number; count: number; lopsidedRate: number }) {
  return {
    mean: round(1 - summary.mean),
    minimum: round(1 - summary.maximum),
    maximum: round(1 - summary.minimum),
    count: summary.count,
    lopsidedRate: summary.lopsidedRate,
  }
}

function round(value: number) { return Number(value.toFixed(2)) }
