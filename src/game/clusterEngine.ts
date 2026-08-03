import { clusterEdges, clusterSystemById, clusterSystems, lineageCapitalIds, specializationLabels, unityRouteLabels } from './clusterData'
import {
  canAffordTechnology,
  createFleetComposition,
  createTechnologyState,
  doctrineLabels,
  lineageCombatProfiles,
  migrateFleetComposition,
  migrateTechnologyState,
  refitFleetComposition,
  resolveCompositionPower,
  scenarioLabels,
  spendTechnologyCost,
  technologyAvailability,
  technologyById,
} from './strategyTech'
import type {
  CampaignDifficulty,
  ClusterCampaignState,
  ClusterCommand,
  ClusterCommandResult,
  ClusterCommandType,
  ClusterProgress,
  ClusterResources,
  ClusterSpecialization,
  ClusterSystemState,
  DoctrineAxis,
  FleetArchetype,
  UnityRoute,
} from './types'

const STARTING_RESOURCES: ClusterResources = { energy: 105, materials: 95, knowledge: 78, influence: 68 }
export const CLUSTER_COMMAND_COSTS = {
  explore: { knowledge: 5 },
  expand: { energy: 10, materials: 12, influence: 4 },
  develop: { energy: 12, materials: 16 },
} satisfies Record<Exclude<ClusterCommandType, 'conquer'>, Partial<ClusterResources>>

export const UNITY_ROUTE_RULES: Record<UnityRoute, { resources: Partial<ClusterResources>; fleet: number; score: number; consequence: string }> = {
  federation: { resources: { influence: 18, knowledge: 8 }, fleet: 0, score: 3, consequence: '保留自治与血缘知识，成本偏向影响力。' },
  assimilation: { resources: { influence: 12, energy: 10 }, fleet: 0, score: 3, consequence: '快速统一制度，消耗能源与政治授权。' },
  hegemony: { resources: { energy: 8, materials: 14, influence: 5 }, fleet: 6, score: 3, consequence: '以舰阵换取服从，战团力量会永久受损。' },
  eradication: { resources: { energy: 12, materials: 20, influence: 3 }, fleet: 12, score: 4, consequence: '最快积累强权路线，但抹去同源遗产并重创舰队。' },
}

export const CLUSTER_VICTORY_REQUIREMENTS = { explored: 12, controlled: 7, developed: 4 } as const

const adjacency = new Map<string, string[]>()
for (const [from, to] of clusterEdges) {
  adjacency.set(from, [...(adjacency.get(from) ?? []), to])
  adjacency.set(to, [...(adjacency.get(to) ?? []), from])
}

export function createClusterState(seed = 0x5a17ab55, difficulty: CampaignDifficulty = 'frontier', doctrine: DoctrineAxis = 'biological'): ClusterCampaignState {
  const modifier = difficulty === 'origin' ? 20 : difficulty === 'abyss' ? -20 : 0
  const systems = Object.fromEntries(clusterSystems.map((system) => {
    const known = system.id === 'astraea' || system.id === 'pearl' || system.id === 'dawnforge' || system.id === 'redline'
    const capital = system.id === 'astraea'
    const value: ClusterSystemState = {
      id: system.id,
      owner: known ? system.revealOwner : 'unknown',
      status: capital ? 'developed' : known ? 'surveyed' : 'unknown',
      integrated: capital,
      specialization: capital ? 'heritage' : undefined,
      discoveredAtTick: known ? 0 : undefined,
      integratedAtTick: capital ? 0 : undefined,
      surveyRoll: seededRoll(seed, system.id) % 100,
    }
    return [system.id, value]
  }))
  return withStateHash({
    schemaVersion: 1,
    seed: seed >>> 0,
    difficulty,
    resources: {
      energy: STARTING_RESOURCES.energy + modifier,
      materials: STARTING_RESOURCES.materials + modifier,
      knowledge: STARTING_RESOURCES.knowledge + modifier,
      influence: STARTING_RESOURCES.influence + modifier,
    },
    fleetPower: 60 + (difficulty === 'origin' ? 10 : difficulty === 'abyss' ? -10 : 0),
    technology: createTechnologyState(doctrine),
    fleetComposition: createFleetComposition(),
    systems,
    commandCounts: { explore: 0, expand: 0, develop: 0, conquer: 0 },
    routeScores: { federation: 0, assimilation: 0, hegemony: 0, eradication: 0 },
    commandSequence: 0,
    stateHash: '',
  })
}

export function migrateClusterState(
  saved: ClusterCampaignState | undefined,
  legacy?: { influence?: number; insight?: number; fleet?: number },
  doctrine: DoctrineAxis = saved?.technology?.doctrine ?? 'biological',
): ClusterCampaignState {
  if (!saved || saved.schemaVersion !== 1 || typeof saved.systems !== 'object') {
    const initial = createClusterState(0x5a17ab55, 'frontier', doctrine)
    if (!legacy) return initial
    return withStateHash({
      ...initial,
      resources: {
        ...initial.resources,
        influence: safeInt(legacy.influence, initial.resources.influence),
        knowledge: safeInt(legacy.insight, initial.resources.knowledge),
      },
      fleetPower: safeInt(legacy.fleet, initial.fleetPower),
    })
  }

  const difficulty: CampaignDifficulty = saved.difficulty === 'origin' || saved.difficulty === 'abyss' ? saved.difficulty : 'frontier'
  const fallback = createClusterState(safeInt(saved.seed, 0x5a17ab55), difficulty, doctrine)
  const owners = new Set(['self', 'neutral', 'rival', 'unknown'])
  const statuses = new Set(['unknown', 'surveyed', 'outpost', 'colony', 'developed'])
  const specializations = new Set(['energy', 'materials', 'knowledge', 'shipyard', 'heritage'])
  const systems = Object.fromEntries(clusterSystems.map((definition) => {
    const current = saved.systems[definition.id]
    if (!current) return [definition.id, fallback.systems[definition.id]]
    const status = statuses.has(current.status) ? current.status : fallback.systems[definition.id].status
    const owner = status === 'unknown' ? 'unknown' : owners.has(current.owner) ? current.owner : fallback.systems[definition.id].owner
    return [definition.id, {
      id: definition.id,
      owner,
      status,
      integrated: Boolean(current.integrated && definition.lineageId),
      specialization: current.specialization && specializations.has(current.specialization) ? current.specialization : undefined,
      discoveredAtTick: safeOptionalInt(current.discoveredAtTick),
      integratedAtTick: safeOptionalInt(current.integratedAtTick),
      surveyRoll: safeInt(current.surveyRoll, fallback.systems[definition.id].surveyRoll) % 100,
    } satisfies ClusterSystemState]
  }))
  systems.astraea = { ...systems.astraea, owner: 'self', status: 'developed', integrated: true, specialization: 'heritage' }

  return withStateHash({
    schemaVersion: 1,
    seed: fallback.seed,
    difficulty,
    resources: sanitizeResources(saved.resources, fallback.resources),
    fleetPower: safeInt(saved.fleetPower, fallback.fleetPower),
    technology: migrateTechnologyState(saved.technology, doctrine),
    fleetComposition: migrateFleetComposition(saved.fleetComposition),
    systems,
    commandCounts: sanitizeCommandCounts(saved.commandCounts),
    routeScores: sanitizeRouteScores(saved.routeScores),
    commandSequence: safeInt(saved.commandSequence, 0),
    stateHash: '',
  })
}

export function getAdjacentSystemIds(systemId: string) {
  return adjacency.get(systemId) ?? []
}

export function isClusterFrontier(state: ClusterCampaignState, systemId: string) {
  const target = state.systems[systemId]
  return Boolean(target?.status === 'unknown' && getAdjacentSystemIds(systemId).some((id) => state.systems[id]?.status !== 'unknown'))
}

export function getVisibleClusterSystemIds(state: ClusterCampaignState) {
  return clusterSystems.flatMap((system) => state.systems[system.id].status !== 'unknown' || isClusterFrontier(state, system.id) ? [system.id] : [])
}

export function getAvailableUnityRoutes(state: ClusterCampaignState, targetId: string): UnityRoute[] {
  const definition = clusterSystemById.get(targetId)
  const target = state.systems[targetId]
  if (!definition?.major || !definition.lineageId || !target || target.status === 'unknown' || target.owner === 'self') return []
  const adjacentToSelf = getAdjacentSystemIds(targetId).some((id) => state.systems[id]?.owner === 'self')
  const candidates: UnityRoute[] = target.owner === 'neutral'
    ? ['federation', 'assimilation', 'hegemony']
    : ['assimilation', 'hegemony', 'eradication']
  return candidates.filter((route) => {
    const cost = UNITY_ROUTE_RULES[route]
    if (!hasResources(state.resources, cost.resources)) return false
    if ((route === 'hegemony' || route === 'eradication') && !adjacentToSelf) return false
    if (route === 'hegemony' && state.fleetPower < 35) return false
    if (route === 'eradication' && state.fleetPower < 50) return false
    return true
  })
}

export function getLegalClusterActions(state: ClusterCampaignState, targetId: string): ClusterCommandType[] {
  const definition = clusterSystemById.get(targetId)
  const target = state.systems[targetId]
  if (!definition || !target) return []
  const actions: ClusterCommandType[] = []
  if (target.status === 'unknown' && isClusterFrontier(state, targetId) && hasResources(state.resources, CLUSTER_COMMAND_COSTS.explore)) actions.push('explore')
  if (
    target.status === 'surveyed'
    && target.owner === 'neutral'
    && !definition.lineageId
    && getAdjacentSystemIds(targetId).some((id) => state.systems[id]?.owner === 'self')
    && hasResources(state.resources, CLUSTER_COMMAND_COSTS.expand)
  ) actions.push('expand')
  if (
    target.owner === 'self'
    && (target.status === 'outpost' || target.status === 'colony')
    && hasResources(state.resources, CLUSTER_COMMAND_COSTS.develop)
  ) actions.push('develop')
  if (getAvailableUnityRoutes(state, targetId).length > 0) actions.push('conquer')
  return actions
}

export function listLegalClusterTargets(state: ClusterCampaignState): Record<ClusterCommandType, string[]> {
  const result: Record<ClusterCommandType, string[]> = { explore: [], expand: [], develop: [], conquer: [] }
  for (const system of clusterSystems) {
    for (const action of getLegalClusterActions(state, system.id)) result[action].push(system.id)
  }
  return result
}

export function applyClusterCommand(state: ClusterCampaignState, command: ClusterCommand): ClusterCommandResult {
  const sequence = state.commandSequence + 1
  const commandId = command.commandId ?? `cluster-command-${sequence}`
  const target = state.systems[command.targetId]
  const definition = clusterSystemById.get(command.targetId)
  if (!target || !definition) return rejection(state, commandId, '目标不存在。', 'target_not_found')
  if (!getLegalClusterActions(state, command.targetId).includes(command.type)) {
    return rejection(state, commandId, `${definition.name}尚不满足“${commandName(command.type)}”的前置条件。`, 'illegal_state_transition')
  }

  let next = cloneState(state)
  let title = ''
  let text = ''
  if (command.type === 'explore') {
    next.resources = spendResources(next.resources, CLUSTER_COMMAND_COSTS.explore)
    const lineageIntegrated = Boolean(definition.lineageId && isLineageIntegrated(next, definition.lineageId))
    const reward = surveyReward(target.surveyRoll)
    next.resources = addResources(next.resources, reward.delta)
    next.systems[command.targetId] = {
      ...target,
      owner: lineageIntegrated ? 'self' : definition.revealOwner,
      status: lineageIntegrated ? 'colony' : 'surveyed',
      integrated: lineageIntegrated,
      discoveredAtTick: command.issuedAtTick,
      integratedAtTick: lineageIntegrated ? command.issuedAtTick : target.integratedAtTick,
    }
    title = `探索完成：${definition.name}`
    text = `${definition.name}从战争迷雾中显现；${reward.text}${definition.lineageId ? ' 血缘谱系已被确认。' : ''}`
  }
  if (command.type === 'expand') {
    next.resources = spendResources(next.resources, CLUSTER_COMMAND_COSTS.expand)
    next.systems[command.targetId] = { ...target, owner: 'self', status: 'outpost' }
    title = `建立前哨：${definition.name}`
    text = `${definition.name}接入母星物流网；前哨取得航道控制，但尚未形成稳定产能。`
  }
  if (command.type === 'develop') {
    const specialization = command.specialization ?? definition.suggestedSpecialization
    next.resources = spendResources(next.resources, CLUSTER_COMMAND_COSTS.develop)
    next.systems[command.targetId] = { ...target, owner: 'self', status: 'developed', specialization }
    const immediate = specializationImmediateYield(specialization)
    next.resources = addResources(next.resources, immediate.resources)
    next.fleetPower += immediate.fleetPower
    title = `专业化完成：${definition.name}`
    text = `${definition.name}被塑造成${specializationLabels[specialization]}；新的产能已进入自动物流。`
  }
  if (command.type === 'conquer') {
    const available = getAvailableUnityRoutes(state, command.targetId)
    const route = command.route && available.includes(command.route) ? command.route : available[0]
    if (!route) return rejection(state, commandId, `${definition.name}没有可执行的统一路线。`, 'route_not_available')
    const cost = UNITY_ROUTE_RULES[route]
    const profile = definition.lineageId ? lineageCombatProfiles[definition.lineageId as keyof typeof lineageCombatProfiles] : undefined
    const combatPower = profile ? resolveCompositionPower({
      basePower: next.fleetPower,
      composition: next.fleetComposition,
      opponent: profile.archetype,
      scenario: profile.scenario,
      technology: next.technology,
    }) : next.fleetPower
    const fleetCost = cost.fleet ? Math.max(1, Math.round(cost.fleet * next.fleetPower / Math.max(1, combatPower))) : 0
    next.resources = spendResources(next.resources, cost.resources)
    next.fleetPower = Math.max(0, next.fleetPower - fleetCost)
    next.routeScores[route] += cost.score
    next = integrateKnownLineage(next, definition.lineageId!, command.issuedAtTick)
    title = `${unityRouteLabels[route]}统一：${definition.name}`
    text = unityOutcomeText(route, definition.name)
    if (profile && fleetCost) text += ` ${scenarioLabels[profile.scenario]}中，舰队编成对抗${profile.signatureTechnology}，折损战力 ${fleetCost}。`
  }

  next.commandCounts[command.type] += 1
  next.commandSequence = sequence
  next = withStateHash(next)
  return { accepted: true, state: next, commandId, title, text }
}

export function advanceClusterEconomy(state: ClusterCampaignState, tick: number) {
  if (tick <= 0 || tick % 50 !== 0) return state
  let income: Partial<ClusterResources> = {}
  let fleetPower = state.fleetPower
  for (const definition of clusterSystems) {
    const system = state.systems[definition.id]
    if (system.owner !== 'self' || system.status !== 'developed') continue
    income = addPartialResources(income, definition.yields)
    if (system.specialization === 'energy') income.energy = (income.energy ?? 0) + 1
    if (system.specialization === 'materials') income.materials = (income.materials ?? 0) + 1
    if (system.specialization === 'knowledge') income.knowledge = (income.knowledge ?? 0) + 1
    if (system.specialization === 'heritage') income.influence = (income.influence ?? 0) + 1
    if (system.specialization === 'shipyard') fleetPower = Math.min(999, fleetPower + 1)
  }
  return withStateHash({ ...state, resources: addResources(state.resources, income), fleetPower })
}

export function getClusterProgress(state: ClusterCampaignState): ClusterProgress {
  const values = Object.values(state.systems)
  const explored = values.filter((system) => system.status !== 'unknown').length
  const controlled = values.filter((system) => system.owner === 'self').length
  const developed = values.filter((system) => system.owner === 'self' && system.status === 'developed').length
  const integratedLineages = lineageCapitalIds.filter((id) => state.systems[id].owner === 'self' && state.systems[id].integrated).length
  const core = state.systems['cluster-heart']
  const coreControlled = core.owner === 'self' && core.status === 'developed'
  const loopComplete = Object.values(state.commandCounts).every((count) => count > 0)
  const scaleReady = explored >= CLUSTER_VICTORY_REQUIREMENTS.explored
    && controlled >= CLUSTER_VICTORY_REQUIREMENTS.controlled
    && developed >= CLUSTER_VICTORY_REQUIREMENTS.developed
  const victoryReady = loopComplete && scaleReady && integratedLineages === lineageCapitalIds.length && coreControlled
  const overall = victoryReady ? 100 : Math.min(99, Math.round(
    Math.min(1, explored / CLUSTER_VICTORY_REQUIREMENTS.explored) * 20
    + Math.min(1, controlled / CLUSTER_VICTORY_REQUIREMENTS.controlled) * 20
    + Math.min(1, developed / CLUSTER_VICTORY_REQUIREMENTS.developed) * 20
    + (integratedLineages / lineageCapitalIds.length) * 30
    + (coreControlled ? 10 : 0),
  ))
  return { explored, total: clusterSystems.length, controlled, developed, integratedLineages, totalLineages: lineageCapitalIds.length, coreControlled, loopComplete, victoryReady, overall }
}

export function dominantUnityRoute(state: ClusterCampaignState): UnityRoute {
  const order: UnityRoute[] = ['federation', 'assimilation', 'hegemony', 'eradication']
  return order.reduce((best, route) => state.routeScores[route] > state.routeScores[best] ? route : best, 'federation')
}

export function applyClusterTechnologyResearch(state: ClusterCampaignState, technologyId: string) {
  const node = technologyById.get(technologyId)
  const commandId = `technology-${state.commandSequence}-${technologyId}`
  if (!node) return { accepted: false, state, commandId, title: '研究未执行', text: '科技节点不存在。', rejectionCode: 'technology_not_found' }
  const technology = migrateTechnologyState(state.technology, state.technology?.doctrine ?? 'biological')
  const availability = technologyAvailability(node, technology, state)
  if (availability !== 'available') {
    const reasons = {
      researched: '该科技已经完成。', locked: '前置科技或同源文明尚未满足。', excluded: '另一项终极科技已经锁定了文明路径。', foreign: `该节点属于${node.doctrine === 'lineage' ? '同源' : doctrineLabels[node.doctrine]}科技树。`,
    }
    return { accepted: false, state, commandId, title: '研究未执行', text: reasons[availability], rejectionCode: `technology_${availability}` }
  }
  if (!canAffordTechnology(state.resources, node)) return { accepted: false, state, commandId, title: '研究未执行', text: '知识或战略资源不足。', rejectionCode: 'technology_resources' }
  const next = cloneState(state)
  next.resources = spendTechnologyCost(next.resources, node)
  next.technology = { ...technology, researchedIds: [...technology.researchedIds, node.id].sort() }
  const bonuses = [
    ...Object.entries(node.scenarioBonus ?? {}).map(([scenario, value]) => `${scenarioLabels[scenario as keyof typeof scenarioLabels]} +${Math.round(value * 100)}%`),
    ...Object.entries(node.fleetBonus ?? {}).map(([, value]) => `舰种效率 +${Math.round(value * 100)}%`),
    ...(node.counterBonus ? [`克制增幅 +${Math.round(node.counterBonus * 100)}%`] : []),
  ]
  const sealed = withStateHash(next)
  return { accepted: true, state: sealed, commandId, title: `科技完成：${node.name}`, text: `${node.detail}${bonuses.length ? ` 战术效果：${bonuses.join('，')}。` : ''}` }
}

export function refitClusterFleet(state: ClusterCampaignState, archetype: FleetArchetype, delta: -1 | 1) {
  const current = migrateFleetComposition(state.fleetComposition)
  const fleetComposition = refitFleetComposition(current, archetype, delta)
  if (fleetComposition.assault === current.assault && fleetComposition.guard === current.guard && fleetComposition.disruptor === current.disruptor) {
    return { accepted: false, state, title: '编成未变化', text: '单一舰种至少保留 1 个编队，最多部署 10 个编队。', rejectionCode: 'fleet_refit_limit' }
  }
  const next = withStateHash({ ...state, fleetComposition })
  return { accepted: true, state: next, title: '舰队编成更新', text: `十二支分舰队现按突击 ${fleetComposition.assault}、屏卫 ${fleetComposition.guard}、干扰 ${fleetComposition.disruptor} 部署。` }
}

export function clusterStateHash(state: ClusterCampaignState) {
  const canonical = {
    schemaVersion: state.schemaVersion,
    seed: state.seed,
    difficulty: state.difficulty,
    resources: state.resources,
    fleetPower: state.fleetPower,
    technology: migrateTechnologyState(state.technology, state.technology?.doctrine ?? 'biological'),
    fleetComposition: migrateFleetComposition(state.fleetComposition),
    commandCounts: state.commandCounts,
    routeScores: state.routeScores,
    commandSequence: state.commandSequence,
    systems: clusterSystems.map(({ id }) => state.systems[id]),
  }
  return compactHash(JSON.stringify(canonical))
}

function isLineageIntegrated(state: ClusterCampaignState, lineageId: string) {
  const capital = clusterSystems.find((system) => system.lineageId === lineageId && system.major)
  return Boolean(capital && state.systems[capital.id].owner === 'self' && state.systems[capital.id].integrated)
}

function integrateKnownLineage(state: ClusterCampaignState, lineageId: string, tick: number) {
  const systems = { ...state.systems }
  for (const definition of clusterSystems) {
    if (definition.lineageId !== lineageId) continue
    const current = systems[definition.id]
    if (current.status === 'unknown') continue
    systems[definition.id] = {
      ...current,
      owner: 'self',
      status: current.status === 'surveyed' ? 'colony' : current.status,
      integrated: true,
      integratedAtTick: tick,
    }
  }
  return { ...state, systems }
}

function cloneState(state: ClusterCampaignState): ClusterCampaignState {
  return {
    ...state,
    resources: { ...state.resources },
    technology: state.technology ? { ...state.technology, researchedIds: [...state.technology.researchedIds] } : undefined,
    fleetComposition: state.fleetComposition ? { ...state.fleetComposition } : undefined,
    systems: { ...state.systems },
    commandCounts: { ...state.commandCounts },
    routeScores: { ...state.routeScores },
  }
}

function withStateHash(state: ClusterCampaignState): ClusterCampaignState {
  return { ...state, stateHash: clusterStateHash(state) }
}

function hasResources(resources: ClusterResources, cost: Partial<ClusterResources>) {
  return Object.entries(cost).every(([key, value]) => resources[key as keyof ClusterResources] >= (value ?? 0))
}

function spendResources(resources: ClusterResources, cost: Partial<ClusterResources>) {
  return {
    energy: resources.energy - (cost.energy ?? 0),
    materials: resources.materials - (cost.materials ?? 0),
    knowledge: resources.knowledge - (cost.knowledge ?? 0),
    influence: resources.influence - (cost.influence ?? 0),
  }
}

function addResources(resources: ClusterResources, delta: Partial<ClusterResources>) {
  return {
    energy: Math.min(999, resources.energy + (delta.energy ?? 0)),
    materials: Math.min(999, resources.materials + (delta.materials ?? 0)),
    knowledge: Math.min(999, resources.knowledge + (delta.knowledge ?? 0)),
    influence: Math.min(999, resources.influence + (delta.influence ?? 0)),
  }
}

function addPartialResources(a: Partial<ClusterResources>, b: Partial<ClusterResources>) {
  return {
    energy: (a.energy ?? 0) + (b.energy ?? 0),
    materials: (a.materials ?? 0) + (b.materials ?? 0),
    knowledge: (a.knowledge ?? 0) + (b.knowledge ?? 0),
    influence: (a.influence ?? 0) + (b.influence ?? 0),
  }
}

function specializationImmediateYield(specialization: ClusterSpecialization) {
  if (specialization === 'energy') return { resources: { energy: 10 }, fleetPower: 0 }
  if (specialization === 'materials') return { resources: { materials: 10 }, fleetPower: 0 }
  if (specialization === 'knowledge') return { resources: { knowledge: 10 }, fleetPower: 0 }
  if (specialization === 'heritage') return { resources: { influence: 7 }, fleetPower: 0 }
  return { resources: { materials: 4 }, fleetPower: 12 }
}

function surveyReward(roll: number) {
  if (roll < 25) return { delta: { energy: 4 }, text: '探针捕获了一股可用能量潮。' }
  if (roll < 50) return { delta: { materials: 4 }, text: '小行星带暴露出可采集材料。' }
  if (roll < 75) return { delta: { knowledge: 4 }, text: '异常谱线补全了一段先驱知识。' }
  return { delta: { influence: 3 }, text: '一份血缘残片增强了文明叙事的可信度。' }
}

function unityOutcomeText(route: UnityRoute, name: string) {
  if (route === 'federation') return `${name}在共同祖先的证据前加入联邦；他们保留否决权，也承诺共同防卫。`
  if (route === 'assimilation') return `${name}的制度被缓慢改写，航道与人口开始使用同一套文明语言。`
  if (route === 'hegemony') return `${name}在舰阵威慑下接受保护与贡赋；秩序迅速建立，反抗也被埋入历史。`
  return `${name}的抵抗被彻底抹除；星图变得安静，但同源遗产永久缺席。`
}

function commandName(command: ClusterCommandType) {
  return ({ explore: '探索', expand: '扩张', develop: '开发', conquer: '统一' })[command]
}

function rejection(state: ClusterCampaignState, commandId: string, text: string, rejectionCode: string): ClusterCommandResult {
  return { accepted: false, state, commandId, title: '指令未执行', text, rejectionCode }
}

function sanitizeResources(value: Partial<ClusterResources> | undefined, fallback: ClusterResources): ClusterResources {
  return {
    energy: safeInt(value?.energy, fallback.energy),
    materials: safeInt(value?.materials, fallback.materials),
    knowledge: safeInt(value?.knowledge, fallback.knowledge),
    influence: safeInt(value?.influence, fallback.influence),
  }
}

function sanitizeCommandCounts(value: Partial<ClusterCampaignState['commandCounts']> | undefined) {
  return {
    explore: safeInt(value?.explore, 0), expand: safeInt(value?.expand, 0),
    develop: safeInt(value?.develop, 0), conquer: safeInt(value?.conquer, 0),
  }
}

function sanitizeRouteScores(value: Partial<ClusterCampaignState['routeScores']> | undefined) {
  return {
    federation: safeInt(value?.federation, 0), assimilation: safeInt(value?.assimilation, 0),
    hegemony: safeInt(value?.hegemony, 0), eradication: safeInt(value?.eradication, 0),
  }
}

function safeInt(value: unknown, fallback: number) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.floor(value) : fallback
}

function safeOptionalInt(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.floor(value) : undefined
}

function seededRoll(seed: number, id: string) {
  return Number.parseInt(compactHash(`${seed >>> 0}:${id}`), 36) >>> 0
}

function compactHash(input: string) {
  let hash = 2166136261
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(36)
}
