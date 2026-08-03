import assert from 'node:assert/strict'
import { civilizationBundles, civilizationNodeIds, createGalaxyMap, galaxyNodes } from '../src/game/galaxyData'
import { advanceGalaxyEconomy, applyGalaxyCommand, applyGalaxyOpponentDirective, createGalaxyState, getGalaxyProgress, getLegalGalaxyActions, migrateGalaxyState } from '../src/game/galaxyEngine'
import type { GalaxyCampaignState, GalaxyCommand, GalaxyCommandType, GalaxyIdeal } from '../src/game/types'

type Step = { type: GalaxyCommandType; targetId?: string; ideal?: GalaxyIdeal; battlegroupId?: string }

assert.equal(galaxyNodes.length, 21, 'the complete galaxy campaign must contain twenty-one strategic nodes')
assert.equal(civilizationBundles.length, 12, 'the complete galaxy campaign must ship twelve authored alien civilization mirrors')
assert.ok(civilizationBundles.some((bundle) => bundle.brainModel === 'model-gateway'), 'at least one opponent must be model-gateway capable')
assert.ok(civilizationBundles.every((bundle) => bundle.publicHistoryFacts.length >= 3 && bundle.checksum), 'every mirror needs a public autobiography and checksum')

const mapA = createGalaxyMap(77)
const mapB = createGalaxyMap(77)
const mapC = createGalaxyMap(78)
assert.equal(mapA.mapId, mapB.mapId, 'the same campaign seed must reproduce its star map for replays')
assert.deepEqual(mapA.nodes, mapB.nodes, 'replay placement must be deterministic')
assert.notEqual(mapA.mapId, mapC.mapId, 'a new campaign seed must generate a different galaxy map')
assert.equal(mapA.nodes.length, 21)
assert.ok(mapA.edges.length >= 24, 'every generated galaxy map must retain a connected strategic route graph')

const goldenPath: Step[] = [
  { type: 'commit', ideal: 'symbiosis' },
  ...civilizationNodeIds.flatMap((targetId) => [
    { type: 'observe' as const, targetId },
    { type: 'negotiate' as const, targetId },
    { type: 'project' as const, targetId },
  ]),
  { type: 'project', targetId: 'galactic-core' },
  { type: 'project', targetId: 'galactic-core' },
]

const first = replay(createGalaxyState(77), goldenPath)
const second = replay(createGalaxyState(77), goldenPath)
assert.equal(first.stateHash, second.stateHash, 'same seed and command log must reach the same terminal hash')
assert.deepEqual(first, second, 'deterministic replay must reproduce the complete terminal state')
assert.equal(first.ending?.ideal, 'symbiosis')
assert.equal(getGalaxyProgress(first).victoryReady, true)
assert.equal(first.coreProgress, 100)
assert.equal(getGalaxyProgress(first).resolvedCivilizations, 12)

const initial = createGalaxyState(91)
const illegal = applyGalaxyCommand(initial, commandOf({ type: 'project', targetId: 'choir' }, 0))
assert.equal(illegal.accepted, false)
assert.equal(illegal.state, initial, 'rejected commands must not mutate authoritative state')
assert.equal(illegal.state.stateHash, initial.stateHash)

const committed = applyGalaxyCommand(initial, commandOf({ type: 'commit', ideal: 'watch' }, 0)).state
const recommit = applyGalaxyCommand(committed, commandOf({ type: 'commit', ideal: 'hegemony' }, 1))
assert.equal(recommit.accepted, false, 'ideology commitment must be irreversible')
assert.equal(recommit.state.selectedIdeal, 'watch')

const strained = { ...committed, pressure: 66, playerIntegrity: 41 }
const repaired = applyGalaxyCommand(strained, commandOf({ type: 'stabilize', targetId: 'player-civilization' }, 1))
assert.equal(repaired.accepted, true, 'a pressured civilization must have a bounded recovery action')
assert.ok(repaired.state.pressure < strained.pressure)
assert.ok(repaired.state.playerIntegrity > strained.playerIntegrity)

const observed = applyGalaxyCommand(committed, commandOf({ type: 'observe', targetId: 'continuum' }, 1)).state
const battleOne = applyGalaxyCommand(observed, commandOf({ type: 'campaign', targetId: 'continuum', battlegroupId: 'battlegroup-aurora' }, 2))
const battleTwo = applyGalaxyCommand(observed, commandOf({ type: 'campaign', targetId: 'continuum', battlegroupId: 'battlegroup-aurora' }, 2))
assert.equal(battleOne.accepted, true)
assert.equal(battleOne.state.battlegroups[0].nodeId, 'continuum', 'campaigns must move a battlegroup chess piece')
assert.ok(battleOne.state.battlegroups[0].integrity < 100)
assert.equal(battleOne.opponentText, battleTwo.opponentText, 'opponent response must be reproducible at the same decision point')
assert.equal(battleOne.state.stateHash, battleTwo.state.stateHash)
const tideCampaign = applyGalaxyCommand(observed, commandOf({ type: 'campaign', targetId: 'continuum', battlegroupId: 'battlegroup-tide' }, 2))
assert.equal(tideCampaign.state.battlegroups[1].nodeId, 'continuum', 'the selected battlegroup chess piece must move')
assert.equal(tideCampaign.state.battlegroups[0].nodeId, observed.battlegroups[0].nodeId, 'an unselected battlegroup must remain in place')
assert.notEqual(tideCampaign.state.stateHash, battleOne.state.stateHash, 'different battlegroup choices must create different authoritative outcomes')

const directiveOne = applyGalaxyOpponentDirective(observed, 'continuum', 'escalate', '连续体拒绝退让。', 31)
const directiveTwo = applyGalaxyOpponentDirective(observed, 'continuum', 'escalate', '连续体拒绝退让。', 31)
assert.equal(directiveOne.accepted, true)
assert.equal(directiveOne.state.nodes.continuum.opponentPosture, 'escalate')
assert.ok(directiveOne.state.playerIntegrity < observed.playerIntegrity, 'opponent escalation must have a bounded mechanical consequence')
assert.equal(directiveOne.state.stateHash, directiveTwo.state.stateHash, 'accepted model posture must be replayable like any other authoritative directive')

const beforeEconomy = createGalaxyState(12)
assert.equal(advanceGalaxyEconomy(beforeEconomy, 49), beforeEconomy)
const afterEconomy = advanceGalaxyEconomy(beforeEconomy, 50)
assert.ok(afterEconomy.resources.insight > beforeEconomy.resources.insight)

const tampered = { ...first, stateHash: 'forged-client-hash' }
const migrated = migrateGalaxyState(tampered)
assert.notEqual(migrated.stateHash, 'forged-client-hash')
assert.equal(migrated.stateHash, first.stateHash)

process.stdout.write(`galaxy rules verified: ${galaxyNodes.length} nodes, ${goldenPath.length} commands, terminal ${first.stateHash}\n`)

function replay(initial: GalaxyCampaignState, steps: Step[]) {
  let state = initial
  let tick = 0
  for (const [index, step] of steps.entries()) {
    for (let wait = 0; step.type !== 'commit' && !getLegalGalaxyActions(state, step.targetId).includes(step.type) && wait < 400; wait += 1) {
      tick += 50
      state = advanceGalaxyEconomy(state, tick)
    }
    const result = applyGalaxyCommand(state, { ...commandOf(step, index), issuedAtTick: tick + index + 1 })
    assert.equal(result.accepted, true, `golden command ${index + 1} (${step.type}:${step.targetId ?? step.ideal}) must be legal: ${result.text}`)
    state = result.state
  }
  return state
}

function commandOf(step: Step, index: number): GalaxyCommand {
  return { ...step, commandId: `galaxy-golden-${index + 1}`, source: 'player', issuedAtTick: (index + 1) * 10 }
}
