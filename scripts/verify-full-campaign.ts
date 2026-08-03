import assert from 'node:assert/strict'
import { componentGroups } from '../src/game/data'
import { appendDomainEvent, eventManifestHash } from '../src/game/eventLog'
import { compileSpeciesBlueprint } from '../src/game/species'
import { createSurvivalState, recoverSurvivalState, resolveSurvivalAction, survivalEncounters } from '../src/game/survivalEngine'
import { canCompleteCouncil, createCouncilState, resolveCouncilTurn, toggleCouncilOrder } from '../src/game/turnEngine'
import { applyClusterCommand, createClusterState, getClusterProgress } from '../src/game/clusterEngine'
import { advanceGalaxyEconomy, applyGalaxyCommand, createGalaxyState, getGalaxyProgress, getLegalGalaxyActions } from '../src/game/galaxyEngine'
import { civilizationNodeIds } from '../src/game/galaxyData'
import type { ClusterCommand, DomainEvent, GalaxyCommand, SpeciesBlueprint } from '../src/game/types'

const campaignId = 'campaign-full-regression'
const blueprint = compileSpeciesBlueprint(componentGroups.map((group) => group.choices[0]))
assert.equal(blueprint.componentIds.length, componentGroups.length)
assert.ok(blueprint.budgetUsed <= blueprint.budgetLimit)

let events: DomainEvent[] = []
const record = (layer: 1 | 2 | 3 | 4 | 5, title: string, detail: string, tick = 0) => {
  events = appendDomainEvent(events, { layer, title, detail, tick, time: '00:00' }, campaignId)
}

record(1, '构型锁定', `${blueprint.speciesName}以 ${blueprint.checksum} 封存。`)
let survival = createSurvivalState(blueprint, 'frontier')
for (let guard = 0; guard < 48 && survival.encounter < survivalEncounters.length; guard += 1) {
  if (survival.collapsed) {
    survival = recoverSurvivalState(survival, blueprint)
    record(1, '构型复原', `适应 ${survival.adaptation}，伤痕 ${survival.scars}。`)
    continue
  }
  const encounter = survivalEncounters[survival.encounter]
  const action = bestSurvivalAction(blueprint, encounter.actions)
  const result = resolveSurvivalAction(survival, blueprint, action.id)
  assert.ok(result.record)
  survival = result.state
  record(1, result.record.passed ? `生存成功：${result.record.title}` : `生存受挫：${result.record.title}`, result.record.detail)
}
assert.equal(survival.encounter, survivalEncounters.length, 'L1 must reach successful reproduction')
record(1, '第一次繁殖', `${blueprint.speciesName}形成稳定后代。`)

let tribe = createCouncilState(2, 'frontier')
const tribePlans = [
  ['scout', 'forage'], ['scout', 'forage'], ['scout', 'forage'], ['scout', 'forage'],
  ['scout', 'share'], ['scout', 'forage'], ['scout', 'forage'], ['scout', 'share'],
  ['scout', 'share'], ['scout', 'share'], ['scout', 'share'], ['share', 'alliance'],
]
for (const plan of tribePlans) {
  for (const order of plan) tribe = toggleCouncilOrder(tribe, order)
  assert.equal(tribe.selectedOrderIds.length, 2, `L2 live campaign could not fund ${plan.join(' + ')}`)
  tribe = resolveCouncilTurn(tribe, blueprint)
  const report = tribe.reports.at(-1)!
  record(2, report.title, report.lines.join(' '))
}
assert.ok(canCompleteCouncil(tribe, ''), 'L2 must form a complete social order')
record(2, '部落合一', '十二季共同议事形成可继承社会人格。')

let homeworld = createCouncilState(3, 'frontier')
const homeworldPlans = [
  ['industry', 'research'], ['industry', 'gene-project'], ['industry', 'gene-project'],
  ['industry', 'research'], ['industry', 'research'], ['research', 'reform'],
  ['industry', 'research'], ['industry', 'research'], ['research', 'reform'],
  ['industry', 'gene-project'], ['industry', 'gene-project'], ['research', 'gene-project'],
]
for (const plan of homeworldPlans) {
  for (const order of plan) homeworld = toggleCouncilOrder(homeworld, order)
  assert.equal(homeworld.selectedOrderIds.length, 2, `L3 live campaign could not fund ${plan.join(' + ')}`)
  homeworld = resolveCouncilTurn(homeworld, blueprint)
  const report = homeworld.reports.at(-1)!
  record(3, report.title, report.lines.join(' '))
}
assert.ok(canCompleteCouncil(homeworld, '肉体飞升'), 'L3 must launch with an evidenced doctrine')
record(3, '挣脱重力', '肉体飞升的第一艘活体飞船进入轨道。')

const clusterSteps: Array<Omit<ClusterCommand, 'commandId' | 'source' | 'issuedAtTick'>> = [
  { type: 'expand', targetId: 'pearl' },
  { type: 'develop', targetId: 'pearl', specialization: 'materials' },
  { type: 'explore', targetId: 'verdant' },
  { type: 'conquer', targetId: 'verdant', route: 'federation' },
  { type: 'conquer', targetId: 'redline', route: 'hegemony' },
  { type: 'explore', targetId: 'lull' },
  { type: 'explore', targetId: 'stillness' },
  { type: 'conquer', targetId: 'stillness', route: 'federation' },
  { type: 'explore', targetId: 'glassway' },
  { type: 'expand', targetId: 'glassway' },
  { type: 'develop', targetId: 'glassway', specialization: 'knowledge' },
  { type: 'explore', targetId: 'cluster-heart' },
  { type: 'expand', targetId: 'cluster-heart' },
  { type: 'develop', targetId: 'cluster-heart', specialization: 'heritage' },
  { type: 'explore', targetId: 'marrow' },
  { type: 'explore', targetId: 'cobalt' },
  { type: 'explore', targetId: 'mycelium' },
]
let cluster = createClusterState(0x51a4, 'frontier')
for (const step of clusterSteps) {
  const result = applyClusterCommand(cluster, { ...step, source: 'player', issuedAtTick: (cluster.commandSequence + 1) * 10 })
  assert.ok(result.accepted, result.text)
  cluster = result.state
  record(4, result.title, result.text, cluster.commandSequence * 10)
}
assert.ok(getClusterProgress(cluster).victoryReady, 'L4 must complete the full 4X scale requirements')
record(4, '星团归一', `终态 ${cluster.stateHash}。`, cluster.commandSequence * 10)

let galaxy = createGalaxyState(0x51a5, 'frontier')
let galaxyEconomyTick = 0
galaxy = galaxyStep(galaxy, { type: 'commit', ideal: 'symbiosis' })
for (const targetId of civilizationNodeIds) {
  galaxy = galaxyStep(galaxy, { type: 'observe', targetId })
  galaxy = galaxyStep(galaxy, { type: 'negotiate', targetId })
  galaxy = galaxyStep(galaxy, { type: 'project', targetId })
}
galaxy = galaxyStep(galaxy, { type: 'project', targetId: 'galactic-core' })
galaxy = galaxyStep(galaxy, { type: 'project', targetId: 'galactic-core' })
assert.ok(getGalaxyProgress(galaxy).victoryReady && galaxy.ending, 'L5 must seal a galaxy ending')
record(5, galaxy.ending.title, galaxy.ending.detail, galaxy.ending.completedAtTick)
record(5, '文明事件档案封存', `终态 ${galaxy.stateHash} 已与五层事实共同封存。`, galaxy.ending.completedAtTick)

assert.deepEqual([...new Set(events.map((event) => event.layer))], [1, 2, 3, 4, 5])
assert.ok(events.every((event, index) => event.sequence === index + 1 && event.campaignId === campaignId))
assert.ok(events.every((event) => Number.isInteger(event.epochYear) && event.epochYear >= 0), 'every five-layer fact must carry a sealed civilization year')
const manifest = eventManifestHash(events)
assert.equal(manifest, eventManifestHash(events), 'the full campaign transcript must seal deterministically')
assert.ok(manifest && cluster.stateHash && galaxy.stateHash)

console.log(JSON.stringify({
  layers: 5,
  species: blueprint.speciesName,
  survivalAttempts: survival.records.length,
  councilTurns: tribe.turn + homeworld.turn,
  clusterCommands: cluster.commandSequence,
  galaxyCommands: galaxy.commandSequence,
  events: events.length,
  clusterHash: cluster.stateHash,
  galaxyHash: galaxy.stateHash,
  eventManifest: manifest,
}, null, 2))

function bestSurvivalAction(blueprintValue: SpeciesBlueprint, actions: typeof survivalEncounters[number]['actions']) {
  return actions.reduce((best, candidate) => blueprintValue.stats[candidate.stat] - candidate.difficulty > blueprintValue.stats[best.stat] - best.difficulty ? candidate : best, actions[0])
}

function galaxyStep(state: ReturnType<typeof createGalaxyState>, step: Omit<GalaxyCommand, 'commandId' | 'source' | 'issuedAtTick'>) {
  let prepared = state
  for (let wait = 0; step.type !== 'commit' && !getLegalGalaxyActions(prepared, step.targetId).includes(step.type) && wait < 400; wait += 1) {
    galaxyEconomyTick += 50
    prepared = advanceGalaxyEconomy(prepared, galaxyEconomyTick)
  }
  const issuedAtTick = Math.max(galaxyEconomyTick, (prepared.commandSequence + 1) * 10)
  const result = applyGalaxyCommand(prepared, { ...step, source: 'player', issuedAtTick })
  assert.ok(result.accepted, result.text)
  record(5, result.title, [result.text, result.opponentText].filter(Boolean).join(' '), issuedAtTick)
  return result.state
}
