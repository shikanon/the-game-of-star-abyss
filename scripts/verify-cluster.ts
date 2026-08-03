import { strict as assert } from 'node:assert'
import { clusterSystems } from '../src/game/clusterData'
import {
  advanceClusterEconomy,
  applyClusterCommand,
  createClusterState,
  getClusterProgress,
  getAvailableUnityRoutes,
  getVisibleClusterSystemIds,
  migrateClusterState,
} from '../src/game/clusterEngine'
import type { ClusterCampaignState, ClusterCommand, ClusterCommandType, ClusterSpecialization, UnityRoute } from '../src/game/types'

type Step = { type: ClusterCommandType; targetId: string; specialization?: ClusterSpecialization; route?: UnityRoute }

const goldenPath: Step[] = [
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

assert.equal(clusterSystems.length, 24, 'cluster campaign must contain exactly 24 system definitions')

const initial = createClusterState(424242)
assert.equal(initial.systems.astraea.status, 'developed')
assert.equal(initial.systems.verdant.status, 'unknown')
assert(getVisibleClusterSystemIds(initial).includes('verdant'), 'an adjacent unknown system must be rendered as frontier')

const illegal = applyClusterCommand(initial, commandOf({ type: 'expand', targetId: 'verdant' }, 0))
assert.equal(illegal.accepted, false)
assert.equal(illegal.rejectionCode, 'illegal_state_transition')
assert.equal(illegal.state, initial, 'a rejected command must not mutate or clone the authoritative state')
assert.equal(illegal.state.stateHash, initial.stateHash)

const redlineRoutes = getAvailableUnityRoutes(initial, 'redline')
assert.deepEqual(redlineRoutes, ['assimilation', 'hegemony', 'eradication'], 'a hostile adjacent lineage must expose three mechanically distinct coercive routes')
const routeOutcomes = redlineRoutes.map((route, index) => applyClusterCommand(initial, commandOf({ type: 'conquer', targetId: 'redline', route }, index)).state)
assert.equal(new Set(routeOutcomes.map((state) => state.stateHash)).size, redlineRoutes.length, 'unity routes must produce distinct authoritative outcomes')
assert.ok(routeOutcomes[0].fleetPower > routeOutcomes[1].fleetPower && routeOutcomes[1].fleetPower > routeOutcomes[2].fleetPower, 'coercive routes must expose increasing permanent fleet cost')

const first = replay(createClusterState(424242), goldenPath)
const second = replay(createClusterState(424242), goldenPath)
assert.equal(first.stateHash, second.stateHash, 'same seed and command log must produce the same terminal hash')
assert.deepEqual(first, second)

const progress = getClusterProgress(first)
assert.equal(progress.victoryReady, true)
assert.equal(progress.loopComplete, true)
assert.equal(progress.integratedLineages, 3)
assert.equal(progress.coreControlled, true)
assert.equal(first.systems.verdant.integrated, true)
assert.equal(first.systems.redline.integrated, true)
assert.equal(first.systems.stillness.integrated, true)
assert.equal(first.routeScores.federation, 6)
assert.equal(first.routeScores.hegemony, 3)

const beforeEconomy = replay(createClusterState(424242), goldenPath.slice(0, 2))
assert.equal(advanceClusterEconomy(beforeEconomy, 49), beforeEconomy, 'economy must not advance outside the fixed boundary tick')
const afterEconomy = advanceClusterEconomy(beforeEconomy, 50)
assert.notEqual(afterEconomy.stateHash, beforeEconomy.stateHash)
assert(afterEconomy.resources.knowledge > beforeEconomy.resources.knowledge, 'developed knowledge world must add deterministic income')

const tampered = { ...first, stateHash: 'client-forged' }
const migrated = migrateClusterState(tampered)
assert.notEqual(migrated.stateHash, 'client-forged', 'migration must recompute the authoritative state hash')
assert.equal(migrated.stateHash, first.stateHash)

console.log(`cluster rules verified: ${clusterSystems.length} systems, ${goldenPath.length} commands, terminal ${first.stateHash}`)

function replay(initialState: ClusterCampaignState, steps: Step[]) {
  return steps.reduce((state, step, index) => {
    const result = applyClusterCommand(state, commandOf(step, index))
    assert.equal(result.accepted, true, `golden path command ${index + 1} (${step.type}:${step.targetId}) must be legal: ${result.text}`)
    return result.state
  }, initialState)
}

function commandOf(step: Step, index: number): ClusterCommand {
  return { ...step, commandId: `golden-${index + 1}`, source: 'player', issuedAtTick: (index + 1) * 10 }
}
