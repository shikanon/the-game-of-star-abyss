import { advanceClusterEconomy, applyClusterCommand, applyClusterTechnologyResearch, listLegalClusterTargets, refitClusterFleet } from '../game/clusterEngine'
import type { ClusterCampaignState, ClusterCommandType, ClusterSpecialization, FleetArchetype, UnityRoute } from '../game/types'

type DirectiveInput = {
  directiveId: string
  observationHash: string
  validFromTick: number
  validUntilTick: number
  operations: Array<{
    actionType: string
    targetRef?: string
    params?: Record<string, string | number | boolean>
  }>
}

type Incoming =
  | { type: 'init'; cluster: ClusterCampaignState; caretaker: boolean; tick: number }
  | { type: 'command'; command: ClusterCommandType; targetId: string; specialization?: ClusterSpecialization; route?: UnityRoute }
  | { type: 'research'; technologyId: string }
  | { type: 'refit'; archetype: FleetArchetype; delta: -1 | 1 }
  | { type: 'set-observation'; observationHash: string; stateHash: string }
  | { type: 'directive'; directive: DirectiveInput }
  | { type: 'set-caretaker'; value: boolean }

const commandTypes = new Set<ClusterCommandType>(['explore', 'expand', 'develop', 'conquer'])
const strategyTypes = new Set([...commandTypes, 'research', 'refit'])
const fleetArchetypes = new Set<FleetArchetype>(['assault', 'guard', 'disruptor'])
const specializations = new Set<ClusterSpecialization>(['energy', 'materials', 'knowledge', 'shipyard', 'heritage'])
const routes = new Set<UnityRoute>(['federation', 'assimilation', 'hegemony', 'eradication'])

let cluster: ClusterCampaignState
let caretaker = true
let tick = 0
let activeObservationHash = ''
let activeObservationStateHash = ''

function snapshot(reason: 'tick' | 'init' | 'command' | 'economy' | 'strategy') {
  postMessage({ type: 'snapshot', reason, tick, ...(reason === 'tick' ? {} : { cluster }) })
}

function advance() {
  if (!cluster) return
  tick += 1
  const next = advanceClusterEconomy(cluster, tick)
  if (next !== cluster) {
    const before = cluster.resources
    cluster = next
    const keys: Array<keyof ClusterCampaignState['resources']> = ['energy', 'materials', 'knowledge', 'influence']
    const delta = keys.map((key) => cluster.resources[key] - before[key])
    postMessage({
      type: 'event', kind: 'economy', tick, title: '自动物流结算',
      text: `权威后台完成周期结算：能源 ${signed(delta[0])}，材料 ${signed(delta[1])}，知识 ${signed(delta[2])}，影响 ${signed(delta[3])}；战力 ${cluster.fleetPower}。`,
      stateHash: cluster.stateHash,
    })
    snapshot('economy')
    return
  }
  snapshot('tick')
}

function applyCommand(
  command: ClusterCommandType,
  targetId: string,
  kind: 'command' | 'directive',
  options?: { specialization?: ClusterSpecialization; route?: UnityRoute },
) {
  const result = applyClusterCommand(cluster, {
    type: command,
    targetId,
    source: kind === 'directive' ? 'brain' : 'player',
    issuedAtTick: tick,
    specialization: options?.specialization,
    route: options?.route,
  })
  if (result.accepted) cluster = result.state
  postMessage({
    type: 'event', kind: result.accepted ? kind : 'command-rejected', tick,
    title: result.title, text: result.text, commandId: result.commandId,
    rejectionCode: result.rejectionCode, stateHash: cluster.stateHash,
  })
  if (result.accepted) snapshot('command')
}

function rejectDirective(text: string) {
  postMessage({ type: 'event', kind: 'directive-rejected', tick, title: '统一大脑指令被拒绝', text, stateHash: cluster.stateHash })
}

self.onmessage = ({ data }: MessageEvent<Incoming>) => {
  switch (data.type) {
    case 'init':
      cluster = data.cluster
      caretaker = data.caretaker
      tick = data.tick
      snapshot('init')
      break
    case 'set-caretaker':
      caretaker = data.value
      break
    case 'set-observation':
      activeObservationHash = data.observationHash
      activeObservationStateHash = data.stateHash
      break
    case 'command':
      applyCommand(data.command, data.targetId, 'command', { specialization: data.specialization, route: data.route })
      break
    case 'research': {
      const result = applyClusterTechnologyResearch(cluster, data.technologyId)
      if (result.accepted) cluster = result.state
      postMessage({ type: 'event', kind: result.accepted ? 'strategy' : 'command-rejected', tick, title: result.title, text: result.text, rejectionCode: result.rejectionCode, stateHash: cluster.stateHash })
      if (result.accepted) snapshot('strategy')
      break
    }
    case 'refit': {
      const result = refitClusterFleet(cluster, data.archetype, data.delta)
      if (result.accepted) cluster = result.state
      postMessage({ type: 'event', kind: result.accepted ? 'strategy' : 'command-rejected', tick, title: result.title, text: result.text, rejectionCode: result.rejectionCode, stateHash: cluster.stateHash })
      if (result.accepted) snapshot('strategy')
      break
    }
    case 'directive': {
      if (!caretaker) return rejectDirective('托管授权已经被玩家收回。')
      const directive = data.directive
      if (directive.observationHash !== activeObservationHash || activeObservationStateHash !== cluster.stateHash) {
        return rejectDirective('观察摘要与当前权威星图不一致。')
      }
      if (tick < directive.validFromTick || tick > directive.validUntilTick) {
        return rejectDirective('指令超出授权时间窗。')
      }
      const operation = directive.operations.find((item) => strategyTypes.has(item.actionType))
      if (!operation) return rejectDirective('计划不包含允许的领域行动。')
      if (operation.actionType === 'research') {
        if (!operation.targetRef) return rejectDirective('研究计划没有指定科技节点。')
        const result = applyClusterTechnologyResearch(cluster, operation.targetRef)
        if (!result.accepted) return rejectDirective(result.text)
        cluster = result.state
        postMessage({ type: 'event', kind: 'directive', tick, title: result.title, text: result.text, commandId: result.commandId, stateHash: cluster.stateHash })
        snapshot('strategy')
        break
      }
      if (operation.actionType === 'refit') {
        if (!operation.targetRef || !fleetArchetypes.has(operation.targetRef as FleetArchetype)) return rejectDirective('改编计划没有指定合法舰种。')
        const delta = operation.params?.delta === -1 ? -1 : 1
        const result = refitClusterFleet(cluster, operation.targetRef as FleetArchetype, delta)
        if (!result.accepted) return rejectDirective(result.text)
        cluster = result.state
        postMessage({ type: 'event', kind: 'directive', tick, title: result.title, text: result.text, stateHash: cluster.stateHash })
        snapshot('strategy')
        break
      }
      const worldAction = operation.actionType as ClusterCommandType
      const legalTargets = listLegalClusterTargets(cluster)[worldAction]
      const targetId = operation.targetRef ?? legalTargets[0]
      if (!targetId || !legalTargets.includes(targetId)) return rejectDirective('计划目标不可见或不满足行动前置条件。')
      const specializationValue = operation.params?.specialization
      const routeValue = operation.params?.route
      const specialization = typeof specializationValue === 'string' && specializations.has(specializationValue as ClusterSpecialization)
        ? specializationValue as ClusterSpecialization : undefined
      const route = typeof routeValue === 'string' && routes.has(routeValue as UnityRoute) ? routeValue as UnityRoute : undefined
      applyCommand(worldAction, targetId, 'directive', { specialization, route })
      break
    }
  }
}

setInterval(advance, 100)

function signed(value: number) {
  return `${value >= 0 ? '+' : ''}${value}`
}
