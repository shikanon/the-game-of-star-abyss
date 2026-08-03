import { getClusterProgress, listLegalClusterTargets } from '../game/clusterEngine'
import { getCivilizationBundleForNode } from '../game/galaxyData'
import { canAffordTechnology, fleetLabels, migrateFleetComposition, technologyAvailability, technologyNodes } from '../game/strategyTech'
import type { ClusterCampaignState, DomainEvent, GalaxyCampaignState, GalaxyCommandType, GalaxyOpponentPosture, Trait } from '../game/types'
import type { BrainDecisionResponse, BrainObservation, ChronicleRequest, ChronicleResponse, GalaxyOpponentDecisionResponse, GalaxyOpponentObservation, StrategicDirective } from './protocol'

type ClusterBrainInput = {
  tick: number
  cluster: ClusterCampaignState
  events: DomainEvent[]
  traits: Trait[]
}

const actions = ['research', 'develop', 'expand', 'explore', 'refit', 'conquer'] as const

export function buildClusterObservation({ tick, cluster, events, traits }: ClusterBrainInput): BrainObservation {
  const safeTick = Number.isInteger(tick) && tick >= 0 ? tick : 0
  const recentEventIds = events.slice(-8).map((event) => event.eventId)
  const history = traits.map((trait) => trait.id)
  const worldTargets = listLegalClusterTargets(cluster)
  const knownSystems = Object.values(cluster.systems).filter((system) => system.status !== 'unknown').map((system) => system.id)
  const hostileSystems = Object.values(cluster.systems).filter((system) => system.status !== 'unknown' && system.owner === 'rival').map((system) => system.id)
  const researchTargets = technologyNodes.filter((node) => technologyAvailability(node, cluster.technology ?? { schemaVersion: 1, doctrine: 'biological', researchedIds: [] }, cluster) === 'available' && canAffordTechnology(cluster.resources, node)).map((node) => node.id)
  const legalTargets = { ...worldTargets, research: researchTargets, refit: hostileSystems.length ? ['assault', 'guard', 'disruptor'] : [] }
  // The default caretaker contract excludes irreversible political and war
  // commitments. Players can still issue `conquer` manually from the map.
  const allowedActionTypes = actions.filter((action) => action !== 'conquer' && legalTargets[action].length > 0)
  const integratedLineages = getClusterProgress(cluster).integratedLineages
  const observationHash = compactHash(JSON.stringify({ tick: safeTick, stateHash: cluster.stateHash, recentEventIds, history }))
  return {
    requestId: `brain-${safeTick}-${observationHash}`,
    campaignId: 'local-campaign',
    brainId: 'glassborne-unified-brain',
    layer: 4,
    tick: safeTick,
    observationHash,
    visibleWorldDigest: { knownSystems, hostileSystems, legalTargets },
    ownedStateDigest: { ...cluster.resources, fleetPower: cluster.fleetPower, integratedLineages, researchedTechnologyIds: cluster.technology?.researchedIds ?? [], fleetComposition: migrateFleetComposition(cluster.fleetComposition) },
    recentEventIds,
    relevantHistoryFactIds: history,
    authority: 'caretaker',
    allowedActionTypes: allowedActionTypes.length ? allowedActionTypes : ['explore'],
    maxDirectiveHorizonTicks: 900,
  }
}

export async function requestStrategicDirective(observation: BrainObservation, signal?: AbortSignal): Promise<BrainDecisionResponse> {
  // An explicit feature flag prevents the offline game from making a failed
  // network request. Production uses a same-origin BFF or a configured gateway;
  // the browser never receives a model provider credential.
  if (import.meta.env.VITE_BRAIN_API_ENABLED !== 'true') return localFallback(observation)

  const endpoint = import.meta.env.VITE_BRAIN_API_URL || '/api/brain/decide'
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(observation),
      signal,
    })
    if (!response.ok) throw new Error(`brain request failed: ${response.status}`)
    const payload = await response.json() as BrainDecisionResponse
    if (!payload?.directive || payload.directive.observationHash !== observation.observationHash) throw new Error('brain response did not match observation')
    return payload
  } catch {
    return localFallback(observation, '模型网关不可用，继续执行已授权的低风险探索计划。')
  }
}

export async function requestChronicle(request: ChronicleRequest, signal?: AbortSignal): Promise<ChronicleResponse> {
  if (import.meta.env.VITE_BRAIN_API_ENABLED !== 'true') return localChronicle(request)
  const endpoint = import.meta.env.VITE_BRAIN_API_URL || '/api/brain/chronicle'
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(request),
      signal,
    })
    if (!response.ok) throw new Error(`chronicle request failed: ${response.status}`)
    const payload = await response.json() as ChronicleResponse
    if (!payload?.paragraphs?.length) throw new Error('chronicle response was empty')
    return payload
  } catch {
    return localChronicle(request)
  }
}

export function buildGalaxyOpponentObservation({
  tick,
  galaxy,
  targetId,
  triggeringAction,
  events,
}: {
  tick: number
  galaxy: GalaxyCampaignState
  targetId: string
  triggeringAction: Exclude<GalaxyCommandType, 'commit'>
  events: DomainEvent[]
}): GalaxyOpponentObservation | null {
  const bundle = getCivilizationBundleForNode(targetId)
  const target = galaxy.nodes[targetId]
  if (!bundle || !target?.discovered || !galaxy.selectedIdeal) return null
  const recentEventIds = events.slice(-8).map((event) => event.eventId)
  const observationHash = compactHash(JSON.stringify({ stateHash: galaxy.stateHash, targetId, triggeringAction, recentEventIds }))
  return {
    requestId: `opponent-${tick}-${observationHash}`,
    campaignId: 'local-campaign',
    tick,
    observationHash,
    stateHash: galaxy.stateHash,
    brainId: bundle.brainId,
    targetId,
    civilizationName: bundle.civilizationName,
    doctrine: bundle.doctrine,
    originTraits: bundle.originTraits,
    publicHistoryFacts: bundle.publicHistoryFacts,
    idealAffinity: bundle.idealAffinity,
    riskProfile: bundle.riskProfile,
    playerIdeal: galaxy.selectedIdeal,
    triggeringAction,
    alignment: target.alignment,
    pressure: galaxy.pressure,
    recentEventIds,
    allowedPostures: ['translate', 'contest', 'escalate'],
  }
}

export async function requestGalaxyOpponentDirective(observation: GalaxyOpponentObservation, signal?: AbortSignal): Promise<GalaxyOpponentDecisionResponse> {
  if (import.meta.env.VITE_BRAIN_API_ENABLED !== 'true') return localOpponentFallback(observation)
  const endpoint = import.meta.env.VITE_BRAIN_API_URL || '/api/brain/opponent'
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(observation),
      signal,
    })
    if (!response.ok) throw new Error(`opponent brain request failed: ${response.status}`)
    const payload = await response.json() as GalaxyOpponentDecisionResponse
    if (!payload?.directive || payload.directive.observationHash !== observation.observationHash) throw new Error('opponent directive did not match observation')
    return payload
  } catch {
    return localOpponentFallback(observation, '模型网关不可用；对手以已封存性格继续行动。')
  }
}

function localFallback(observation: BrainObservation, unavailableSummary?: string): BrainDecisionResponse {
  const legalTargets = observation.visibleWorldDigest.legalTargets
  const action = chooseFallbackAction(observation)
  const targetRef = legalTargets[action]?.[0]
  const priority = action === 'research' ? '把现有知识转化为场景科技优势' : action === 'refit' ? `增加${fleetLabels[targetRef as keyof typeof fleetLabels] ?? '优势舰种'}编队` : action === 'develop' ? '补强轨道科研与舰队生产' : action === 'conquer' ? '清除赤焰前哨的直接威胁' : action === 'expand' ? '把已勘探星域接入母星物流网' : '拓展已知边界并接触同源分支'
  const now = new Date().toISOString()
  return {
    directive: {
      directiveId: `local-${observation.requestId}`,
      requestId: observation.requestId,
      brainId: observation.brainId,
      promptVersion: 'local-policy-v1',
      modelAlias: 'deterministic-local-brain',
      source: 'local-fallback',
      observationHash: observation.observationHash,
      validFromTick: observation.tick,
      validUntilTick: observation.tick + Math.min(observation.maxDirectiveHorizonTicks, 600),
      priorities: [priority, '保留资源以应对危机通知'],
      operations: [{ operationId: `operation-${observation.tick}`, actionType: action, targetRef, params: { riskTolerance: 0.25 } }],
      decisionSummary: unavailableSummary ?? `根据当前资源与战术结构，先执行${action === 'research' ? '科技研究' : action === 'refit' ? '舰队改编' : action === 'develop' ? '开发' : action === 'conquer' ? '统一' : action === 'expand' ? '扩张' : '探索'}，再在 60 秒内复盘局势。`,
      evidenceFactIds: observation.recentEventIds,
    },
    audit: { schemaValid: true, ruleValid: true, rejectionCodes: [], requestedAt: now, receivedAt: now },
  }
}

function chooseFallbackAction(observation: BrainObservation): typeof actions[number] {
  const legalTargets = observation.visibleWorldDigest.legalTargets
  if (legalTargets.research?.length) return 'research'
  if (legalTargets.develop?.length) return 'develop'
  if (legalTargets.expand?.length) return 'expand'
  if (legalTargets.explore?.length) return 'explore'
  if (legalTargets.refit?.length) return 'refit'
  return observation.allowedActionTypes[0] ?? 'explore'
}

function localOpponentFallback(observation: GalaxyOpponentObservation, unavailableSummary?: string): GalaxyOpponentDecisionResponse {
  const affinity = observation.idealAffinity[observation.playerIdeal]
  const posture: GalaxyOpponentPosture = affinity >= 65 ? 'translate' : observation.riskProfile >= 70 || observation.triggeringAction === 'campaign' ? 'escalate' : 'contest'
  const action = posture === 'translate' ? '尝试把你的理念翻译进自己的制度' : posture === 'contest' ? '拒绝让你的版本成为唯一历史' : '调动全部风险预算升级对抗'
  return {
    directive: {
      directiveId: `local-${observation.requestId}`,
      requestId: observation.requestId,
      brainId: observation.brainId,
      source: 'local-fallback',
      observationHash: observation.observationHash,
      posture,
      decisionSummary: unavailableSummary ?? `依据理念亲和 ${affinity} 与风险偏好 ${observation.riskProfile} 选择${posture}。`,
      publicMessage: `“我们读过你们的来路，也知道这不是宇宙唯一的来路。”${observation.civilizationName}${action}。`,
    },
    audit: { schemaValid: true, ruleValid: true, rejectionCodes: [] },
  }
}

function compactHash(input: string) {
  let hash = 2166136261
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(36)
}

function localChronicle(request: ChronicleRequest): ChronicleResponse {
  const first = request.facts.find((fact) => fact.layer === 1)
  const tribe = request.facts.find((fact) => fact.layer === 2)
  const homeworld = request.facts.find((fact) => fact.layer === 3)
  const cluster = request.facts.find((fact) => fact.layer === 4 && fact.title.includes('星团归一')) ?? request.facts.find((fact) => fact.layer === 4)
  const ending = request.facts.filter((fact) => fact.layer === 5)
  const defaultAnchor = request.facts[0]?.eventId ?? 'unsealed-local-fallback'
  const storyChapters = [
    `最初，${request.speciesName || '无名生命'}以“${first?.title ?? '构型锁定'}”回答了世界。它们第一次把抽象构型变成可以繁衍的身体，也把代价一同写入血脉。`,
    `后来，${tribe?.title ?? '共同节律'}让孤立的个体拥有了共同的时间。它们选择${request.doctrine || '尚未命名的飞升范式'}，并把母星的重力改写成向外的愿望。`,
    `${homeworld?.title ?? '挣脱重力'}之后，母星不再是世界的全部，而成为文明持续供能的第一个遗产节点。`,
    `当${cluster?.title ?? '星团归一'}发生时，旧日疆域缩成一点蓝白色的光；${request.inheritedTraitLabels.join('、') || '那些传承'}从此成为更大尺度的证据。`,
    `最终，“${request.finalIdeal || '未命名理念'}”铺满星系。终态 ${request.finalStateHash.toUpperCase()} 与事件档案 ${request.eventManifestHash.toUpperCase()} 证明：这不是事后杜撰的神话，而是一部能够回放的文明自传。`,
  ]
  const chronologicalFacts = request.facts.map((fact) => ({
    text: `纪元${String(fact.epochYear).padStart(4, '0')}年，第${fact.layer}层的“${fact.title}”：${fact.detail}`,
    eventIds: [fact.eventId],
  }))
  return {
    source: 'local-fallback',
    title: `《${request.speciesName || '无名文明'}创世史》`,
    paragraphs: [
      ...storyChapters.map((text, index) => ({ text, eventIds: index === 4 && ending.length ? ending.map((fact) => fact.eventId) : [request.facts[index]?.eventId ?? defaultAnchor] })),
      ...chronologicalFacts,
    ],
  }
}
