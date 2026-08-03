import { civilizationNodeIds, createGalaxyMap, galaxyNodeById, galaxyNodes, getCivilizationBundleForNode, galaxyIdealLabels } from './galaxyData'
import { createTechnologyState, migrateFleetComposition, migrateTechnologyState, opponentCombatProfile, resolveBattlegroupPower, fleetLabels, scenarioLabels } from './strategyTech'
import type {
  CampaignDifficulty,
  FleetComposition,
  GalaxyCampaignState,
  GalaxyCommand,
  GalaxyCommandResult,
  GalaxyCommandType,
  GalaxyIdeal,
  GalaxyNodeState,
  GalaxyOpponentPosture,
  GalaxyProgress,
  GalaxyResources,
  TechnologyState,
} from './types'

const STARTING_RESOURCES: GalaxyResources = { insight: 110, mandate: 110, force: 95 }
const ACTION_COSTS: Partial<Record<GalaxyCommandType, Partial<GalaxyResources>>> = {
  observe: { insight: 6 },
  negotiate: { mandate: 12 },
  project: { insight: 12, mandate: 5 },
  campaign: { force: 18, mandate: 4 },
  stabilize: { insight: 12, mandate: 8 },
}
const IDEALS = ['symbiosis', 'hegemony', 'transcendence', 'watch'] as const
const COMMANDS = ['commit', 'observe', 'negotiate', 'project', 'campaign', 'stabilize'] as const
const RESOLUTION_THRESHOLD = 75
const IDEAL_THRESHOLD = 70

export function createGalaxyState(
  seed = 0xa57ab155,
  difficulty: CampaignDifficulty = 'frontier',
  heritage?: { technology?: TechnologyState; fleetComposition?: FleetComposition; fleetPower?: number },
): GalaxyCampaignState {
  const modifier = difficulty === 'origin' ? 18 : difficulty === 'abyss' ? -18 : 0
  const map = createGalaxyMap(seed)
  const composition = migrateFleetComposition(heritage?.fleetComposition)
  const fleetScale = clamp((heritage?.fleetPower ?? 60) / 60, .75, 1.5)
  const technology = migrateTechnologyState(heritage?.technology, heritage?.technology?.doctrine ?? 'biological')
  const nodes = Object.fromEntries(galaxyNodes.map((definition) => {
    const discovered = definition.kind !== 'civilization'
    const node: GalaxyNodeState = {
      id: definition.id,
      discovered,
      stance: definition.kind === 'civilization' ? 'shadow' : 'known',
      alignment: definition.kind === 'player' ? 100 : 0,
      resistance: definition.kind === 'civilization' ? 48 + seededRoll(seed, definition.id) % 35 : 0,
    }
    return [definition.id, node]
  }))
  return withGalaxyStateHash({
    schemaVersion: 1,
    seed: seed >>> 0,
    mapId: map.mapId,
    difficulty,
    resources: { insight: STARTING_RESOURCES.insight + modifier, mandate: STARTING_RESOURCES.mandate + modifier, force: STARTING_RESOURCES.force + modifier },
    nodes,
    battlegroups: [
      { id: 'battlegroup-aurora', name: '极光突击群', nodeId: 'player-civilization', power: Math.round((44 + composition.assault * 4) * fleetScale), integrity: 100, archetype: 'assault' },
      { id: 'battlegroup-tide', name: '潮汐屏卫群', nodeId: 'player-civilization', power: Math.round((40 + composition.guard * 4) * fleetScale), integrity: 100, archetype: 'guard' },
      { id: 'battlegroup-veil', name: '帷幕干扰群', nodeId: 'player-civilization', power: Math.round((38 + composition.disruptor * 4) * fleetScale), integrity: 100, archetype: 'disruptor' },
    ],
    technology,
    commandCounts: { commit: 0, observe: 0, negotiate: 0, project: 0, campaign: 0, stabilize: 0 },
    idealScores: { symbiosis: 0, hegemony: 0, transcendence: 0, watch: 0 },
    commandSequence: 0,
    opponentSequence: 0,
    pressure: 0,
    playerIntegrity: difficulty === 'origin' ? 110 : difficulty === 'abyss' ? 88 : 100,
    coreProgress: 0,
    stateHash: '',
  })
}

export function migrateGalaxyState(saved?: GalaxyCampaignState) {
  if (!saved || saved.schemaVersion !== 1 || typeof saved.nodes !== 'object') return createGalaxyState()
  const difficulty: CampaignDifficulty = saved.difficulty === 'origin' || saved.difficulty === 'abyss' ? saved.difficulty : 'frontier'
  const fallback = createGalaxyState(safeInt(saved.seed, 0xa57ab155), difficulty)
  const stances = new Set(['shadow', 'known', 'receptive', 'hostile', 'aligned', 'overwritten'])
  const postures = new Set<GalaxyOpponentPosture>(['translate', 'contest', 'escalate'])
  const nodes = Object.fromEntries(galaxyNodes.map((definition) => {
    const current = saved.nodes[definition.id]
    if (!current) return [definition.id, fallback.nodes[definition.id]]
    return [definition.id, {
      id: definition.id,
      discovered: definition.kind === 'civilization' ? Boolean(current.discovered) : true,
      stance: stances.has(current.stance) ? current.stance : fallback.nodes[definition.id].stance,
      alignment: clamp(safeInt(current.alignment, 0), 0, 100),
      resistance: clamp(safeInt(current.resistance, fallback.nodes[definition.id].resistance), 0, 100),
      opponentPosture: current.opponentPosture && postures.has(current.opponentPosture) ? current.opponentPosture : undefined,
      resolvedAtTick: safeOptionalInt(current.resolvedAtTick),
    } satisfies GalaxyNodeState]
  }))
  const selectedIdeal = IDEALS.includes(saved.selectedIdeal as GalaxyIdeal) ? saved.selectedIdeal : undefined
  const ending = saved.ending && IDEALS.includes(saved.ending.ideal)
    ? {
        ideal: saved.ending.ideal,
        title: String(saved.ending.title || endingFor(saved.ending.ideal).title),
        detail: String(saved.ending.detail || endingFor(saved.ending.ideal).detail),
        completedAtTick: safeInt(saved.ending.completedAtTick, 0),
      }
    : undefined
  return withGalaxyStateHash({
    schemaVersion: 1,
    seed: fallback.seed,
    mapId: fallback.mapId,
    difficulty,
    resources: sanitizeResources(saved.resources, fallback.resources),
    nodes,
    battlegroups: fallback.battlegroups.map((fallbackGroup) => {
      const group = saved.battlegroups?.find((candidate) => candidate.id === fallbackGroup.id)
      return group ? {
        ...fallbackGroup,
        nodeId: galaxyNodeById.has(group.nodeId) ? group.nodeId : fallbackGroup.nodeId,
        power: clamp(safeInt(group.power, fallbackGroup.power), 1, 999),
        integrity: clamp(safeInt(group.integrity, fallbackGroup.integrity), 0, 100),
        archetype: group.archetype ?? fallbackGroup.archetype,
      } : fallbackGroup
    }),
    technology: migrateTechnologyState(saved.technology, saved.technology?.doctrine ?? 'biological'),
    commandCounts: Object.fromEntries(COMMANDS.map((command) => [command, safeInt(saved.commandCounts?.[command], 0)])) as GalaxyCampaignState['commandCounts'],
    idealScores: Object.fromEntries(IDEALS.map((ideal) => [ideal, safeInt(saved.idealScores?.[ideal], 0)])) as GalaxyCampaignState['idealScores'],
    selectedIdeal,
    commandSequence: safeInt(saved.commandSequence, 0),
    opponentSequence: safeInt(saved.opponentSequence, 0),
    pressure: clamp(safeInt(saved.pressure, 0), 0, 100),
    playerIntegrity: clamp(safeInt(saved.playerIntegrity, fallback.playerIntegrity), 0, 110),
    coreProgress: clamp(safeInt(saved.coreProgress, 0), 0, 100),
    ending,
    stateHash: '',
  })
}

export function getLegalGalaxyActions(state: GalaxyCampaignState, targetId?: string): GalaxyCommandType[] {
  if (state.ending || state.playerIntegrity <= 0) return []
  if (!state.selectedIdeal) return ['commit']
  if (!targetId) return []
  const definition = galaxyNodeById.get(targetId)
  const target = state.nodes[targetId]
  if (!definition || !target) return []
  const actions: GalaxyCommandType[] = []
  if (definition.kind === 'player' && (state.pressure >= 30 || state.playerIntegrity <= 65) && canAfford(state.resources, ACTION_COSTS.stabilize)) actions.push('stabilize')
  if (definition.kind === 'civilization') {
    if (!target.discovered && canAfford(state.resources, ACTION_COSTS.observe)) actions.push('observe')
    if (target.discovered && !isResolved(target)) {
      if (canAfford(state.resources, ACTION_COSTS.negotiate)) actions.push('negotiate')
      if (canAfford(state.resources, ACTION_COSTS.project)) actions.push('project')
      if (canAfford(state.resources, ACTION_COSTS.campaign) && state.battlegroups.some((group) => group.integrity > 20)) actions.push('campaign')
    }
  }
  if (definition.kind === 'core' && getGalaxyProgress(state).resolvedCivilizations === civilizationNodeIds.length && state.coreProgress < 100 && canAfford(state.resources, ACTION_COSTS.project)) {
    actions.push('project')
  }
  return actions
}

export function listLegalGalaxyTargets(state: GalaxyCampaignState) {
  const result: Record<Exclude<GalaxyCommandType, 'commit'>, string[]> = { observe: [], negotiate: [], project: [], campaign: [], stabilize: [] }
  for (const node of galaxyNodes) {
    for (const action of getLegalGalaxyActions(state, node.id)) {
      if (action !== 'commit') result[action].push(node.id)
    }
  }
  return result
}

export function applyGalaxyCommand(state: GalaxyCampaignState, command: GalaxyCommand): GalaxyCommandResult {
  const commandId = command.commandId ?? `galaxy-command-${state.commandSequence + 1}`
  if (state.ending) return rejection(state, commandId, '文明终局已经封存。', 'campaign_sealed')
  if (state.playerIntegrity <= 0) return rejection(state, commandId, '文明核心失去连续性，必须先从检查点恢复。', 'civilization_collapsed')

  if (command.type === 'commit') {
    if (state.selectedIdeal) return rejection(state, commandId, '星际理念已经进入不可逆实施阶段。', 'ideal_already_committed')
    if (!command.ideal || !IDEALS.includes(command.ideal)) return rejection(state, commandId, '请选择一个可执行的星际理念。', 'ideal_required')
    const next = cloneState(state)
    next.selectedIdeal = command.ideal
    next.idealScores[command.ideal] += 10
    next.commandCounts.commit += 1
    next.commandSequence += 1
    return acceptance(next, commandId, `理念定锚：${galaxyIdealLabels[command.ideal]}`, `文明统一大脑将以“${galaxyIdealLabels[command.ideal]}”评估此后的外交、理念工程与战团行动。`)
  }

  if (!state.selectedIdeal) return rejection(state, commandId, '文明尚未确定星际理念。', 'ideal_not_committed')
  const selectedIdeal = state.selectedIdeal
  const targetId = command.targetId
  const definition = targetId ? galaxyNodeById.get(targetId) : undefined
  if (!targetId || !definition) return rejection(state, commandId, '目标不存在。', 'target_not_found')
  if (!getLegalGalaxyActions(state, targetId).includes(command.type)) {
    return rejection(state, commandId, `${definition.name}当前无法执行该行动。`, 'illegal_state_transition')
  }

  const next = cloneState(state)
  next.resources = spend(next.resources, ACTION_COSTS[command.type])
  let title = ''
  let text = ''
  let opponentText: string | undefined
  if (command.type === 'stabilize') {
    next.pressure = Math.max(0, next.pressure - 45)
    next.playerIntegrity = Math.min(110, next.playerIntegrity + 20)
    addIdealScore(next, selectedIdeal, 5)
    title = '文明连续性修复'
    text = `首都节点重新编织制度、舰队与记忆备份；星系压力降至 ${next.pressure}，文明连续性恢复至 ${next.playerIntegrity}。`
  } else if (command.type === 'observe') {
    next.nodes[targetId] = { ...next.nodes[targetId], discovered: true, stance: 'known' }
    addIdealScore(next, 'watch', 7)
    addIdealScore(next, selectedIdeal, 3)
    title = `自传解密：${definition.name}`
    text = `${definition.name}公开了可核验的创世史摘要；它不再只是星图上的威胁轮廓。`
  } else if (definition.kind === 'core' && command.type === 'project') {
    next.coreProgress = Math.min(100, next.coreProgress + 50)
    addIdealScore(next, selectedIdeal, 15)
    title = `终局工程：${galaxyIdealLabels[selectedIdeal]}`
    text = `星系理念核完成 ${next.coreProgress}%；所有已回应的文明自传正在被写入同一份未来协议。`
  } else {
    const bundle = getCivilizationBundleForNode(targetId)!
    const target = next.nodes[targetId]
    if (command.type === 'negotiate') {
      const gain = 30 + Math.round(bundle.idealAffinity[selectedIdeal] / 10) + postureModifier(target.opponentPosture, command.type)
      target.alignment = Math.min(100, target.alignment + gain)
      target.stance = target.alignment >= RESOLUTION_THRESHOLD ? 'aligned' : 'receptive'
      addIdealScore(next, 'symbiosis', 15)
      addIdealScore(next, selectedIdeal, 12)
      title = `使团会谈：${bundle.civilizationName}`
      text = `${bundle.brainId}接受了边界条件交换；理念响应升至 ${target.alignment}%。`
    }
    if (command.type === 'project') {
      const gain = 42 + Math.round(bundle.idealAffinity[selectedIdeal] / 12) + postureModifier(target.opponentPosture, command.type)
      target.alignment = Math.min(100, target.alignment + gain)
      target.stance = target.alignment >= RESOLUTION_THRESHOLD ? 'aligned' : 'receptive'
      addIdealScore(next, 'transcendence', 10)
      addIdealScore(next, selectedIdeal, 18)
      title = `理念投射：${bundle.civilizationName}`
      text = `${galaxyIdealLabels[selectedIdeal]}被翻译成对方文明可执行的制度；理念响应升至 ${target.alignment}%。`
    }
    if (command.type === 'campaign') {
      const group = next.battlegroups.find((candidate) => candidate.id === command.battlegroupId && candidate.integrity > 20)
        ?? next.battlegroups.find((candidate) => candidate.integrity > 20)!
      const profile = opponentCombatProfile(bundle.bundleId)
      const archetype = group.archetype ?? 'assault'
      const combat = resolveBattlegroupPower({ basePower: group.power, archetype, opponent: profile.archetype, scenario: profile.scenario, technology: next.technology })
      const powerRatio = combat.effectivePower / Math.max(1, group.power)
      const loss = Math.max(4, Math.ceil(target.resistance / 8 / Math.max(.72, powerRatio)))
      const gain = Math.max(34, 52 - Math.floor(target.resistance / 5) + Math.floor(combat.effectivePower / 10) + postureModifier(target.opponentPosture, command.type))
      group.nodeId = targetId
      group.integrity = Math.max(0, group.integrity - loss)
      target.alignment = Math.min(100, target.alignment + gain)
      target.stance = target.alignment >= RESOLUTION_THRESHOLD ? 'overwritten' : 'hostile'
      addIdealScore(next, 'hegemony', 20)
      addIdealScore(next, selectedIdeal, selectedIdeal === 'hegemony' ? 10 : 4)
      title = `战团推进：${bundle.civilizationName}`
      const matchup = combat.counterMultiplier > 1 ? '形成克制' : combat.counterMultiplier < 1 ? '遭到克制' : '正面对等'
      text = `${group.name}以${fleetLabels[archetype]}在${scenarioLabels[profile.scenario]}对抗${profile.signatureTechnology}，${matchup}；有效战力 ${combat.effectivePower}，完整度降至 ${group.integrity}%，对方服从度升至 ${target.alignment}%。`
    }
    if (isResolved(target) && target.resolvedAtTick === undefined) {
      target.resolvedAtTick = command.issuedAtTick
      addIdealScore(next, selectedIdeal, 12)
      text += ` ${bundle.civilizationName}已进入不可逆结算，并公开“${bundle.teaching}”作为战后自传。`
    }
    const response = opponentResponse(next, targetId, command.type, selectedIdeal)
    next.pressure = response.pressure
    next.playerIntegrity = response.playerIntegrity
    opponentText = response.text
  }

  next.commandCounts[command.type] += 1
  next.commandSequence += 1
  const progress = getGalaxyProgress(next)
  if (next.coreProgress >= 100 && progress.resolvedCivilizations === progress.totalCivilizations && next.idealScores[selectedIdeal] >= IDEAL_THRESHOLD) {
    const ending = { ideal: selectedIdeal, ...endingFor(selectedIdeal), completedAtTick: command.issuedAtTick }
    next.ending = ending
    text += ` ${ending.title}已经不可逆地铺满星系。`
  }
  return acceptance(next, commandId, title, text, opponentText)
}

export function advanceGalaxyEconomy(state: GalaxyCampaignState, tick: number) {
  if (state.ending || tick <= 0 || tick % 50 !== 0) return state
  return withGalaxyStateHash({
    ...state,
    resources: {
      insight: Math.min(999, state.resources.insight + 3),
      mandate: Math.min(999, state.resources.mandate + 2),
      force: Math.min(999, state.resources.force + 2),
    },
    pressure: Math.max(0, state.pressure - 1),
  })
}

export function applyGalaxyOpponentDirective(
  state: GalaxyCampaignState,
  targetId: string,
  posture: GalaxyOpponentPosture,
  publicMessage: string,
  issuedAtTick: number,
): GalaxyCommandResult {
  const commandId = `galaxy-opponent-${state.opponentSequence + 1}`
  const target = state.nodes[targetId]
  const bundle = getCivilizationBundleForNode(targetId)
  if (!target || !bundle) return rejection(state, commandId, '对手文明镜像不存在。', 'opponent_not_found')
  if (!target.discovered) return rejection(state, commandId, '对手尚未公开足以形成统一大脑决策的事实。', 'opponent_not_observed')
  const next = cloneState(state)
  next.nodes[targetId].opponentPosture = posture
  next.opponentSequence += 1
  const pressureDelta = posture === 'translate' ? 1 : posture === 'contest' ? 4 : 8
  next.pressure = Math.min(100, next.pressure + pressureDelta)
  if (posture === 'escalate') next.playerIntegrity = Math.max(0, next.playerIntegrity - 3)
  const label = posture === 'translate' ? '翻译你的理念' : posture === 'contest' ? '争夺叙事解释权' : '升级对抗'
  const message = publicMessage.trim().slice(0, 360) || `${bundle.civilizationName}选择${label}。`
  return acceptance(next, commandId, `${bundle.civilizationName}统一大脑：${label}`, `${message} 该姿态将在下一次交锋中生效；决策时刻 T+${issuedAtTick}。`)
}

export function getGalaxyProgress(state: GalaxyCampaignState): GalaxyProgress {
  const civilizations = civilizationNodeIds.map((id) => state.nodes[id])
  const discoveredCivilizations = civilizations.filter((node) => node.discovered).length
  const resolvedCivilizations = civilizations.filter(isResolved).length
  const idealThreshold = state.selectedIdeal ? Math.min(100, Math.round(state.idealScores[state.selectedIdeal] / IDEAL_THRESHOLD * 100)) : 0
  const victoryReady = resolvedCivilizations === civilizations.length && state.coreProgress >= 100 && idealThreshold >= 100
  return {
    discoveredCivilizations,
    totalCivilizations: civilizations.length,
    resolvedCivilizations,
    coreProgress: state.coreProgress,
    idealThreshold,
    victoryReady,
    overall: Math.round((discoveredCivilizations / civilizations.length * 20) + (resolvedCivilizations / civilizations.length * 45) + state.coreProgress * .25 + idealThreshold * .1),
  }
}

export function dominantGalaxyIdeal(state: GalaxyCampaignState): GalaxyIdeal {
  return IDEALS.reduce((best, ideal) => state.idealScores[ideal] > state.idealScores[best] ? ideal : best, state.selectedIdeal ?? 'symbiosis')
}

export function isGalaxyCivilizationResolved(state: GalaxyCampaignState, nodeId: string) {
  return isResolved(state.nodes[nodeId])
}

export function galaxyStateHash(state: GalaxyCampaignState) {
  return compactHash(stableStringify({ ...state, stateHash: undefined }))
}

function opponentResponse(state: GalaxyCampaignState, targetId: string, action: GalaxyCommandType, selectedIdeal: GalaxyIdeal) {
  const bundle = getCivilizationBundleForNode(targetId)!
  const delta = Math.max(1, Math.round(bundle.riskProfile / 18)) + seededRoll(state.seed + state.commandSequence, `${targetId}:${action}`) % 3
  let pressure = Math.min(100, state.pressure + delta)
  let playerIntegrity = state.playerIntegrity
  let crisis = ''
  if (pressure >= 100) {
    pressure = 42
    playerIntegrity = Math.max(0, playerIntegrity - 12)
    crisis = ' 对手诱发了一次跨文明信任危机，文明连续性受损 12。'
  }
  const posture = action === 'campaign' ? '重排防御战团' : bundle.idealAffinity[selectedIdeal] >= 60 ? '尝试翻译你的理念' : '发布反叙事并质疑你的历史合法性'
  return { pressure, playerIntegrity, text: `规则裁判记录：${bundle.civilizationName}${posture}；星系压力 +${delta}。${crisis}` }
}

function postureModifier(posture: GalaxyOpponentPosture | undefined, action: GalaxyCommandType) {
  if (!posture) return 0
  if (posture === 'translate') return action === 'campaign' ? -3 : 7
  if (posture === 'contest') return action === 'campaign' ? 2 : -7
  return action === 'campaign' ? -5 : -11
}

function isResolved(node?: GalaxyNodeState) {
  return Boolean(node && (node.stance === 'aligned' || node.stance === 'overwritten'))
}

function endingFor(ideal: GalaxyIdeal) {
  const endings: Record<GalaxyIdeal, { title: string; detail: string }> = {
    symbiosis: { title: '万种共生宪章', detail: '每一部文明自传都保留署名，并以互惠协议组成星系共同体。' },
    hegemony: { title: '唯一航道法', detail: '战团把冲突压缩成一种秩序，和平与服从从此共享同一个名字。' },
    transcendence: { title: '群星合意层', detail: '异源心智越过肉体、机械与灵能边界，在共同意识中继续分歧。' },
    watch: { title: '群星守望誓约', detail: '文明保持边界与自传，只把对抗灭绝风险写成共同义务。' },
  }
  return endings[ideal]
}

function acceptance(state: GalaxyCampaignState, commandId: string, title: string, text: string, opponentText?: string): GalaxyCommandResult {
  const sealed = withGalaxyStateHash(state)
  return { accepted: true, state: sealed, commandId, title, text, opponentText }
}

function rejection(state: GalaxyCampaignState, commandId: string, text: string, rejectionCode: string): GalaxyCommandResult {
  return { accepted: false, state, commandId, title: '指令未执行', text, rejectionCode }
}

function cloneState(state: GalaxyCampaignState): GalaxyCampaignState {
  return {
    ...state,
    resources: { ...state.resources },
    nodes: Object.fromEntries(Object.entries(state.nodes).map(([id, node]) => [id, { ...node }])),
    battlegroups: state.battlegroups.map((group) => ({ ...group })),
    technology: state.technology ? { ...state.technology, researchedIds: [...state.technology.researchedIds] } : undefined,
    commandCounts: { ...state.commandCounts },
    idealScores: { ...state.idealScores },
    ending: state.ending ? { ...state.ending } : undefined,
  }
}

function withGalaxyStateHash(state: GalaxyCampaignState): GalaxyCampaignState {
  const next = { ...state, stateHash: '' }
  return { ...next, stateHash: galaxyStateHash(next) }
}

function addIdealScore(state: GalaxyCampaignState, ideal: GalaxyIdeal, amount: number) {
  state.idealScores[ideal] = Math.min(999, state.idealScores[ideal] + amount)
}

function canAfford(resources: GalaxyResources, cost?: Partial<GalaxyResources>) {
  return Object.entries(cost ?? {}).every(([key, amount]) => resources[key as keyof GalaxyResources] >= (amount ?? 0))
}

function spend(resources: GalaxyResources, cost?: Partial<GalaxyResources>): GalaxyResources {
  return {
    insight: resources.insight - (cost?.insight ?? 0),
    mandate: resources.mandate - (cost?.mandate ?? 0),
    force: resources.force - (cost?.force ?? 0),
  }
}

function sanitizeResources(resources: GalaxyResources | undefined, fallback: GalaxyResources): GalaxyResources {
  return {
    insight: safeInt(resources?.insight, fallback.insight),
    mandate: safeInt(resources?.mandate, fallback.mandate),
    force: safeInt(resources?.force, fallback.force),
  }
}

function safeInt(value: unknown, fallback: number) {
  return Number.isFinite(value) ? Math.max(0, Math.floor(Number(value))) : fallback
}

function safeOptionalInt(value: unknown) {
  return Number.isFinite(value) ? Math.max(0, Math.floor(Number(value))) : undefined
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

function seededRoll(seed: number, salt: string) {
  let value = seed >>> 0
  for (let index = 0; index < salt.length; index += 1) value = Math.imul(value ^ salt.charCodeAt(index), 2654435761) >>> 0
  value ^= value << 13
  value ^= value >>> 17
  value ^= value << 5
  return value >>> 0
}

function compactHash(input: string) {
  let hash = 2166136261
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(36)
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value)
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`
  return `{${Object.entries(value as Record<string, unknown>)
    .filter(([, entry]) => entry !== undefined)
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, entry]) => `${JSON.stringify(key)}:${stableStringify(entry)}`)
    .join(',')}}`
}
