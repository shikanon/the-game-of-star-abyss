import { createHmac } from 'node:crypto'
import { getAvailableUnityRoutes, advanceClusterEconomy, applyClusterCommand, applyClusterTechnologyResearch, clusterStateHash, createClusterState, listLegalClusterTargets, refitClusterFleet } from '../src/game/clusterEngine'
import { canAffordTechnology, migrateFleetComposition, technologyAvailability, technologyNodes } from '../src/game/strategyTech'
import type { BrainActionType, BrainStrategyActionType, StrategicDirective } from '../src/brain/protocol'
import type { ChronicleFact } from '../src/brain/protocol'
import type { ClusterCampaignState, ClusterCommand, ClusterResources, ClusterSpecialization, Trait, UnityRoute } from '../src/game/types'

const TICKS_PER_SECOND = 10
const ECONOMY_INTERVAL_TICKS = 50
const ACTION_INTERVAL_TICKS = 100
const MAX_CARETAKER_SECONDS = 12 * 60 * 60

export type DelegationContract = {
  layer: 4
  requestedDurationSeconds: number
  allowedActions: BrainStrategyActionType[]
  allowIrreversible: boolean
  allowEradication: boolean
  reserve: ClusterResources
  maxCommands: number
  forbiddenTargetIds: string[]
}

export type CreateCaretakerSessionInput = {
  campaignId: string
  leaseVersion: number
  brainId: string
  tick: number
  state: ClusterCampaignState
  contract: DelegationContract
  directive?: StrategicDirective
}

export type CaretakerIncident = {
  tick: number
  code: 'command_executed' | 'plan_exhausted' | 'red_line_reached' | 'contract_expired'
  title: string
  detail: string
  commandId?: string
}

export type CaretakerSession = {
  sessionId: string
  campaignId: string
  leaseVersion: number
  brainId: string
  status: 'active' | 'awaiting_handoff' | 'released'
  startedAtMs: number
  expiresAtMs: number
  lastAdvancedAtMs: number
  initialTick: number
  tick: number
  state: ClusterCampaignState
  initialStateHash: string
  contract: DelegationContract
  directive?: StrategicDirective
  directiveSource: 'model-gateway' | 'local-fallback'
  directiveSummary: string
  commandLog: CaretakerActionLog[]
  incidents: CaretakerIncident[]
  receipt?: AuthorityReceipt
}

export type CaretakerActionLog = ClusterCommand | {
  commandId: string
  type: 'research' | 'refit'
  targetId: string
  source: 'brain'
  issuedAtTick: number
}

export type AuthorityReceipt = {
  receiptId: string
  subjectId: string
  stateHash: string
  issuedAtMs: number
  signature: string
}

export type CampaignArchiveInput = {
  campaignId: string
  speciesName: string
  finalStateHash: string
  eventManifestHash: string
  facts: ChronicleFact[]
}

export type CampaignArchive = CampaignArchiveInput & {
  archiveId: string
  sealedAtMs: number
  receipt: AuthorityReceipt
}

export type PvpReplayBundle = {
  schemaVersion: 1
  protocolVersion: 1
  contentVersion: string
  campaignId: string
  layer: 4
  civilizationName: string
  inheritedTraits: Trait[]
  doctrine: string
  brainId: string
  seed: number
  commands: ClusterCommand[]
  finalStateHash: string
  commandLogHash: string
  brainDecisionLogHash: string
}

export type ValidatedPvpBundle = Omit<PvpReplayBundle, 'commands'> & {
  validationId: string
  validatedAtMs: number
  commandCount: number
  serverSignature: string
}

export type AuthoritySnapshot = {
  schemaVersion: 1
  caretakerSessions: CaretakerSession[]
  caretakerLeases: Array<{ campaignId: string; sessionId: string; leaseVersion: number }>
  archives: CampaignArchive[]
  pvpBundles: ValidatedPvpBundle[]
}

export class AuthorityError extends Error {
  constructor(public readonly code: string, public readonly statusCode = 400, message = code) {
    super(message)
  }
}

export class AuthorityService {
  private readonly caretakerSessions = new Map<string, CaretakerSession>()
  private readonly caretakerLeaseByCampaign = new Map<string, { sessionId: string; leaseVersion: number }>()
  private readonly archives = new Map<string, CampaignArchive>()
  private readonly archiveByCampaign = new Map<string, string>()
  private readonly pvpBundles = new Map<string, ValidatedPvpBundle>()

  constructor(private readonly signingSecret: string, snapshot?: AuthoritySnapshot) {
    if (!snapshot || snapshot.schemaVersion !== 1) return
    for (const session of snapshot.caretakerSessions) this.caretakerSessions.set(session.sessionId, cloneCaretakerSession(session))
    for (const lease of snapshot.caretakerLeases) this.caretakerLeaseByCampaign.set(lease.campaignId, { sessionId: lease.sessionId, leaseVersion: lease.leaseVersion })
    for (const archive of snapshot.archives) {
      const copy = cloneCampaignArchive(archive)
      this.archives.set(copy.archiveId, copy)
      this.archiveByCampaign.set(copy.campaignId, copy.archiveId)
    }
    for (const bundle of snapshot.pvpBundles) this.pvpBundles.set(bundle.validationId, cloneValidatedPvpBundle(bundle))
  }

  exportSnapshot(): AuthoritySnapshot {
    return {
      schemaVersion: 1,
      caretakerSessions: [...this.caretakerSessions.values()].map(cloneCaretakerSession),
      caretakerLeases: [...this.caretakerLeaseByCampaign.entries()].map(([campaignId, lease]) => ({ campaignId, ...lease })),
      archives: [...this.archives.values()].map(cloneCampaignArchive),
      pvpBundles: [...this.pvpBundles.values()].map(cloneValidatedPvpBundle),
    }
  }

  createCaretakerSession(input: CreateCaretakerSessionInput, nowMs = Date.now()) {
    validateDelegationInput(input)
    const canonicalStateHash = clusterStateHash(input.state)
    if (canonicalStateHash !== input.state.stateHash) {
      throw new AuthorityError('caretaker_state_hash_mismatch', 409)
    }
    const sessionId = `caretaker-${compactHash(`${input.campaignId}:${input.leaseVersion}:${input.tick}:${canonicalStateHash}`)}`
    const existing = this.caretakerSessions.get(sessionId)
    if (existing) return existing
    const previousLease = this.caretakerLeaseByCampaign.get(input.campaignId)
    if (previousLease) {
      const previousSession = this.caretakerSessions.get(previousLease.sessionId)
      if (previousSession && previousSession.status !== 'released') throw new AuthorityError('caretaker_lease_conflict', 409)
      if (input.leaseVersion <= previousLease.leaseVersion) throw new AuthorityError('caretaker_lease_version_stale', 409)
    }
    const expiresAtMs = nowMs + input.contract.requestedDurationSeconds * 1000
    const session: CaretakerSession = {
      sessionId,
      campaignId: input.campaignId,
      leaseVersion: input.leaseVersion,
      brainId: input.brainId,
      status: 'active',
      startedAtMs: nowMs,
      expiresAtMs,
      lastAdvancedAtMs: nowMs,
      initialTick: input.tick,
      tick: input.tick,
      state: cloneClusterState(input.state),
      initialStateHash: canonicalStateHash,
      contract: cloneContract(input.contract),
      directive: input.directive ? { ...input.directive, priorities: [...input.directive.priorities], operations: input.directive.operations.map((operation) => ({ ...operation, params: { ...operation.params } })), evidenceFactIds: [...input.directive.evidenceFactIds] } : undefined,
      directiveSource: input.directive?.source ?? 'local-fallback',
      directiveSummary: input.directive?.decisionSummary ?? '未配置模型计划；服务端使用确定性低风险规则大脑。',
      commandLog: [],
      incidents: [],
    }
    this.caretakerSessions.set(sessionId, session)
    this.caretakerLeaseByCampaign.set(input.campaignId, { sessionId, leaseVersion: input.leaseVersion })
    return session
  }

  getCaretakerSession(sessionId: string) {
    const session = this.caretakerSessions.get(sessionId)
    if (!session) throw new AuthorityError('caretaker_session_not_found', 404)
    return session
  }

  advanceCaretakerSession(sessionId: string, nowMs = Date.now()) {
    const session = this.getCaretakerSession(sessionId)
    if (session.status !== 'active') return session
    const effectiveNow = Math.min(Math.max(nowMs, session.lastAdvancedAtMs), session.expiresAtMs)
    const elapsedSeconds = Math.floor((effectiveNow - session.startedAtMs) / 1000)
    const targetTick = session.initialTick + elapsedSeconds * TICKS_PER_SECOND
    const preferredOperations = session.directive?.operations ?? []

    let nextEconomyTick = nextBoundary(session.tick, ECONOMY_INTERVAL_TICKS)
    let nextActionTick = nextBoundary(session.tick, ACTION_INTERVAL_TICKS)
    while (Math.min(nextEconomyTick, nextActionTick) <= targetTick) {
      const boundaryTick = Math.min(nextEconomyTick, nextActionTick)
      if (boundaryTick === nextEconomyTick) {
        session.state = advanceClusterEconomy(session.state, boundaryTick)
        nextEconomyTick += ECONOMY_INTERVAL_TICKS
      }
      if (boundaryTick === nextActionTick) {
        this.executeCaretakerAction(session, boundaryTick, preferredOperations)
        nextActionTick += ACTION_INTERVAL_TICKS
      }
      session.tick = boundaryTick
    }
    session.tick = targetTick
    session.lastAdvancedAtMs = effectiveNow
    if (effectiveNow >= session.expiresAtMs) {
      session.status = 'awaiting_handoff'
      appendIncidentOnce(session, {
        tick: session.tick,
        code: 'contract_expired',
        title: '托管合同到期',
        detail: '文明已切换到保全姿态，等待玩家接回控制权。',
      })
    }
    return session
  }

  releaseCaretakerSession(sessionId: string, nowMs = Date.now()) {
    const session = this.advanceCaretakerSession(sessionId, nowMs)
    if (!session.receipt) {
      session.receipt = this.issueReceipt(session.sessionId, session.state.stateHash, nowMs)
    }
    session.status = 'released'
    return session
  }

  sealArchive(input: CampaignArchiveInput, nowMs = Date.now()) {
    const computedManifest = computeEventManifest(input.facts)
    if (computedManifest !== input.eventManifestHash) throw new AuthorityError('archive_manifest_mismatch', 409)
    validateChronicleFacts(input.campaignId, input.facts)
    const archiveId = `archive-${compactHash(`${input.campaignId}:${input.finalStateHash}:${computedManifest}`)}`
    const campaignArchiveId = this.archiveByCampaign.get(input.campaignId)
    if (campaignArchiveId && campaignArchiveId !== archiveId) throw new AuthorityError('campaign_archive_already_sealed', 409)
    const existing = this.archives.get(archiveId)
    if (existing) return existing
    const archive: CampaignArchive = {
      ...input,
      facts: input.facts.map((fact) => ({ ...fact })),
      archiveId,
      sealedAtMs: nowMs,
      receipt: this.issueReceipt(archiveId, `${input.finalStateHash}:${computedManifest}`, nowMs),
    }
    this.archives.set(archiveId, archive)
    this.archiveByCampaign.set(input.campaignId, archiveId)
    return archive
  }

  getArchive(archiveId: string) {
    const archive = this.archives.get(archiveId)
    if (!archive) throw new AuthorityError('campaign_archive_not_found', 404)
    return archive
  }

  validatePvpBundle(bundle: PvpReplayBundle, nowMs = Date.now()) {
    if (bundle.layer !== 4) throw new AuthorityError('pvp_layer_not_allowed', 400)
    if (bundle.protocolVersion !== 1 || bundle.schemaVersion !== 1) throw new AuthorityError('pvp_protocol_mismatch', 409)
    const computedCommandHash = computeCommandLogHash(bundle.commands)
    if (computedCommandHash !== bundle.commandLogHash) throw new AuthorityError('pvp_command_log_hash_mismatch', 409)
    const replayed = replayClusterCommands(bundle.seed, bundle.commands)
    if (replayed.stateHash !== bundle.finalStateHash) throw new AuthorityError('pvp_replay_hash_mismatch', 409)
    const validationId = `validation-${compactHash(`${bundle.campaignId}:${bundle.finalStateHash}:${computedCommandHash}:${bundle.brainDecisionLogHash}`)}`
    const existing = this.pvpBundles.get(validationId)
    if (existing) return existing
    const publicBundle: ValidatedPvpBundle = {
      ...bundle,
      inheritedTraits: bundle.inheritedTraits.map((trait) => ({ ...trait })),
      validationId,
      validatedAtMs: nowMs,
      commandCount: bundle.commands.length,
      serverSignature: this.sign(`${validationId}:${bundle.finalStateHash}:${computedCommandHash}`),
    }
    delete (publicBundle as Partial<PvpReplayBundle>).commands
    this.pvpBundles.set(validationId, publicBundle)
    return publicBundle
  }

  getValidatedPvpBundle(validationId: string) {
    const bundle = this.pvpBundles.get(validationId)
    if (!bundle) throw new AuthorityError('pvp_bundle_not_found', 404)
    return bundle
  }

  private executeCaretakerAction(session: CaretakerSession, tick: number, preferredOperations: StrategicDirective['operations']) {
    if (session.commandLog.length >= session.contract.maxCommands) {
      appendIncidentOnce(session, { tick, code: 'red_line_reached', title: '达到指令预算上限', detail: '规则大脑停止扩张性行动，只维持已有节点产能。' })
      return
    }

    const legalTargets = listCaretakerStrategicTargets(session.state)
    const forbiddenTargets = new Set(session.contract.forbiddenTargetIds)
    const allowedActions = new Set(session.contract.allowedActions)
    const planned = preferredOperations.find((operation) => {
      if (!allowedActions.has(operation.actionType)) return false
      if (!operation.targetRef || forbiddenTargets.has(operation.targetRef)) return false
      return legalTargets[operation.actionType].includes(operation.targetRef)
    })
    const actionOrder: BrainStrategyActionType[] = planned
      ? [planned.actionType]
      : ['research', 'develop', 'expand', 'explore', 'refit', 'conquer']
    let accepted: { state: ClusterCampaignState; title: string; text: string } | undefined
    let logEntry: CaretakerActionLog | undefined
    for (const action of actionOrder) {
      if (!allowedActions.has(action)) continue
      if (action === 'conquer' && !session.contract.allowIrreversible) continue
      const targetId = planned?.actionType === action ? planned.targetRef : legalTargets[action].find((target) => !forbiddenTargets.has(target))
      if (!targetId) continue
      const commandId = `${session.sessionId}-${session.commandLog.length + 1}`
      if (action === 'research') {
        const result = applyClusterTechnologyResearch(session.state, targetId)
        if (!result.accepted) continue
        accepted = result
        logEntry = { commandId, type: 'research', targetId, source: 'brain', issuedAtTick: tick }
        break
      }
      if (action === 'refit') {
        const result = refitClusterFleet(session.state, targetId as 'assault' | 'guard' | 'disruptor', 1)
        if (!result.accepted) continue
        accepted = result
        logEntry = { commandId, type: 'refit', targetId, source: 'brain', issuedAtTick: tick }
        break
      }
      const candidate = makeCaretakerCommand(session, action, targetId, tick)
      if (!candidate) continue
      const result = applyClusterCommand(session.state, candidate)
      if (!result.accepted) continue
      accepted = result
      logEntry = candidate
      break
    }
    if (!accepted || !logEntry) {
      appendIncidentOnce(session, { tick, code: 'plan_exhausted', title: '没有合规的下一步', detail: '当前可执行行动均触及合同红线，文明保持现状并继续积累资源。' })
      return
    }

    if (!respectsReserve(accepted.state.resources, session.contract.reserve)) {
      appendIncidentOnce(session, { tick, code: 'red_line_reached', title: '资源底线阻止行动', detail: `${logEntry.type}:${logEntry.targetId} 会突破玩家设定的资源储备。` })
      return
    }
    session.state = accepted.state
    session.commandLog.push(logEntry)
    session.incidents.push({ tick, code: 'command_executed', title: accepted.title, detail: accepted.text, commandId: logEntry.commandId })
  }

  private issueReceipt(subjectId: string, stateHash: string, nowMs: number): AuthorityReceipt {
    const receiptId = `receipt-${compactHash(`${subjectId}:${stateHash}:${nowMs}`)}`
    return { receiptId, subjectId, stateHash, issuedAtMs: nowMs, signature: this.sign(`${receiptId}:${subjectId}:${stateHash}:${nowMs}`) }
  }

  private sign(value: string) {
    return createHmac('sha256', this.signingSecret).update(value).digest('base64url')
  }
}

export function computeCommandLogHash(commands: ClusterCommand[]) {
  return compactHash(JSON.stringify(commands.map((command) => ({
    commandId: command.commandId,
    type: command.type,
    targetId: command.targetId,
    source: command.source,
    issuedAtTick: command.issuedAtTick,
    specialization: command.specialization,
    route: command.route,
  }))))
}

export function computeEventManifest(facts: ChronicleFact[]) {
  return compactHash(JSON.stringify(facts.map((fact) => ({
    eventId: fact.eventId,
    sequence: fact.sequence,
    layer: fact.layer,
    title: fact.title,
    detail: fact.detail,
    epochYear: fact.epochYear,
    tick: fact.tick,
  }))))
}

export function replayClusterCommands(seed: number, commands: ClusterCommand[]) {
  let state = createClusterState(seed)
  let previousTick = 0
  const commandIds = new Set<string>()
  for (const command of commands) {
    if (!Number.isInteger(command.issuedAtTick) || command.issuedAtTick < previousTick) throw new AuthorityError('pvp_command_tick_order_invalid', 409)
    if (!command.commandId || commandIds.has(command.commandId)) throw new AuthorityError('pvp_command_id_invalid', 409)
    commandIds.add(command.commandId)
    for (let tick = nextBoundary(previousTick, ECONOMY_INTERVAL_TICKS); tick <= command.issuedAtTick; tick += ECONOMY_INTERVAL_TICKS) {
      state = advanceClusterEconomy(state, tick)
    }
    const result = applyClusterCommand(state, command)
    if (!result.accepted) throw new AuthorityError(`pvp_illegal_command:${command.commandId}`, 409)
    state = result.state
    previousTick = command.issuedAtTick
  }
  return state
}

function validateDelegationInput(input: CreateCaretakerSessionInput) {
  if (input.contract.layer !== 4) throw new AuthorityError('caretaker_layer_not_allowed')
  if (input.contract.requestedDurationSeconds < 60 || input.contract.requestedDurationSeconds > MAX_CARETAKER_SECONDS) throw new AuthorityError('caretaker_duration_out_of_range')
  if (input.contract.maxCommands < 1 || input.contract.maxCommands > 512) throw new AuthorityError('caretaker_command_budget_out_of_range')
  if (input.contract.allowedActions.includes('conquer') && !input.contract.allowIrreversible) throw new AuthorityError('caretaker_irreversible_authority_required')
  if (input.contract.allowEradication && !input.contract.allowIrreversible) throw new AuthorityError('caretaker_eradication_authority_required')
  if (!Number.isInteger(input.tick) || input.tick < 0) throw new AuthorityError('caretaker_tick_invalid')
}

function makeCaretakerCommand(session: CaretakerSession, action: BrainActionType, targetId: string, tick: number): ClusterCommand | undefined {
  let specialization: ClusterSpecialization | undefined
  let route: UnityRoute | undefined
  if (action === 'develop') specialization = 'knowledge'
  if (action === 'conquer') {
    const available = getAvailableUnityRoutes(session.state, targetId)
    const routeOrder: UnityRoute[] = session.contract.allowEradication
      ? ['federation', 'assimilation', 'hegemony', 'eradication']
      : ['federation', 'assimilation', 'hegemony']
    route = routeOrder.find((candidate) => available.includes(candidate))
    if (!route) return undefined
  }
  return {
    commandId: `${session.sessionId}-${session.commandLog.length + 1}`,
    type: action,
    targetId,
    source: 'brain',
    issuedAtTick: tick,
    specialization,
    route,
  }
}

function listCaretakerStrategicTargets(state: ClusterCampaignState): Record<BrainStrategyActionType, string[]> {
  const world = listLegalClusterTargets(state)
  const technology = state.technology ?? { schemaVersion: 1 as const, doctrine: 'biological' as const, researchedIds: [] }
  const research = technologyNodes.filter((node) => technologyAvailability(node, technology, state) === 'available' && canAffordTechnology(state.resources, node)).map((node) => node.id)
  const fleet = migrateFleetComposition(state.fleetComposition)
  const hasKnownHostile = Object.values(state.systems).some((system) => system.status !== 'unknown' && system.owner === 'rival')
  const refit = hasKnownHostile ? (['assault', 'guard', 'disruptor'] as const).filter((archetype) => fleet[archetype] < 5) : []
  return { ...world, research, refit: [...refit] }
}

function respectsReserve(resources: ClusterResources, reserve: ClusterResources) {
  return Object.keys(resources).every((key) => resources[key as keyof ClusterResources] >= reserve[key as keyof ClusterResources])
}

function appendIncidentOnce(session: CaretakerSession, incident: CaretakerIncident) {
  const last = session.incidents[session.incidents.length - 1]
  if (last?.code === incident.code && last.detail === incident.detail) return
  session.incidents.push(incident)
}

function validateChronicleFacts(campaignId: string, facts: ChronicleFact[]) {
  const ids = new Set<string>()
  for (let index = 0; index < facts.length; index += 1) {
    const fact = facts[index]
    if (fact.sequence !== index + 1 || ids.has(fact.eventId)) throw new AuthorityError('archive_event_chain_invalid', 409)
    ids.add(fact.eventId)
  }
  if (!campaignId) throw new AuthorityError('archive_campaign_invalid')
}

function nextBoundary(tick: number, interval: number) {
  return Math.floor(tick / interval + 1) * interval
}

function cloneClusterState(state: ClusterCampaignState): ClusterCampaignState {
  return {
    ...state,
    resources: { ...state.resources },
    technology: state.technology ? { ...state.technology, researchedIds: [...state.technology.researchedIds] } : undefined,
    fleetComposition: state.fleetComposition ? { ...state.fleetComposition } : undefined,
    systems: Object.fromEntries(Object.entries(state.systems).map(([id, system]) => [id, { ...system }])),
    commandCounts: { ...state.commandCounts },
    routeScores: { ...state.routeScores },
  }
}

function cloneContract(contract: DelegationContract): DelegationContract {
  return { ...contract, allowedActions: [...contract.allowedActions], reserve: { ...contract.reserve }, forbiddenTargetIds: [...contract.forbiddenTargetIds] }
}

function cloneCaretakerSession(session: CaretakerSession): CaretakerSession {
  return {
    ...session,
    state: cloneClusterState(session.state),
    contract: cloneContract(session.contract),
    directive: session.directive ? {
      ...session.directive,
      priorities: [...session.directive.priorities],
      operations: session.directive.operations.map((operation) => ({ ...operation, params: { ...operation.params } })),
      evidenceFactIds: [...session.directive.evidenceFactIds],
    } : undefined,
    commandLog: session.commandLog.map((command) => ({ ...command })),
    incidents: session.incidents.map((incident) => ({ ...incident })),
    receipt: session.receipt ? { ...session.receipt } : undefined,
  }
}

function cloneCampaignArchive(archive: CampaignArchive): CampaignArchive {
  return {
    ...archive,
    facts: archive.facts.map((fact) => ({ ...fact })),
    receipt: { ...archive.receipt },
  }
}

function cloneValidatedPvpBundle(bundle: ValidatedPvpBundle): ValidatedPvpBundle {
  return {
    ...bundle,
    inheritedTraits: bundle.inheritedTraits.map((trait) => ({ ...trait })),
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
