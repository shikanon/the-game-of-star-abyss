import assert from 'node:assert/strict'
import { buildClusterObservation } from '../src/brain/client'
import { civilizationBundles } from '../src/game/galaxyData'
import { applyGalaxyCommand, createGalaxyState } from '../src/game/galaxyEngine'
import { applyClusterTechnologyResearch, createClusterState, refitClusterFleet } from '../src/game/clusterEngine'
import { fleetIconAtlases, hasFleetIconCoordinate, opponentFleetIconCoordinates, playerFleetIconCoordinates } from '../src/game/fleetIconAtlas'
import { hasTechnologyIconCoordinate, technologyIconAtlases, technologyIconCoordinates } from '../src/game/techIconAtlas'
import {
  FLEET_COUNTER_TARGET,
  createTechnologyState,
  fleetMatchupMultiplier,
  migrateFleetComposition,
  opponentCombatProfiles,
  resolveBattlegroupPower,
  technologyAvailability,
  technologyById,
  technologyCombatBonuses,
  technologyNodes,
} from '../src/game/strategyTech'
import type { DoctrineAxis, FleetArchetype, GalaxyCommand } from '../src/game/types'

assert.equal(technologyNodes.filter((node) => node.doctrine !== 'lineage').length, 27, 'three doctrines need three branches with three tiers')
assert.equal(technologyNodes.filter((node) => node.doctrine === 'lineage').length, 3, 'each same-origin faction needs a signature technology')
assert.equal(new Set(technologyNodes.map((node) => node.id)).size, technologyNodes.length, 'technology ids must be unique')
assert.equal(Object.keys(technologyIconCoordinates).length, technologyNodes.length, 'every technology node must have exactly one icon matrix coordinate')
for (const node of technologyNodes) assert(hasTechnologyIconCoordinate(node.id), `${node.id} needs an in-bounds icon matrix coordinate`)
for (const [atlasId, atlas] of Object.entries(technologyIconAtlases)) {
  const coordinates = Object.values(technologyIconCoordinates).filter((coordinate) => coordinate.atlas === atlasId)
  assert(coordinates.length > 0, `${atlasId} icon matrix must be used by at least one technology`)
  assert.equal(new Set(coordinates.map((coordinate) => `${coordinate.column}:${coordinate.row}`)).size, coordinates.length, `${atlasId} coordinates must not duplicate an icon cell`)
  assert(coordinates.every((coordinate) => coordinate.column < atlas.columns && coordinate.row < atlas.rows), `${atlasId} coordinates must stay within its grid`)
}

for (const node of technologyNodes) {
  for (const prerequisite of node.prerequisites) assert(technologyById.has(prerequisite), `${node.id} prerequisite ${prerequisite} must exist`)
}
assertAcyclicTechnologyGraph()

const cluster = createClusterState(73, 'origin', 'biological')
const brainObservation = buildClusterObservation({ tick: 0, cluster, events: [], traits: [] })
assert(brainObservation.allowedActionTypes.includes('research'), 'the unified brain must be allowed to propose affordable technology research')
assert(brainObservation.visibleWorldDigest.legalTargets.research?.includes('bio-gene-weave'), 'the model may only choose from rule-derived research targets')
assert.deepEqual(brainObservation.ownedStateDigest.fleetComposition, { assault: 4, guard: 4, disruptor: 4 }, 'the unified brain must see the current fleet doctrine')
const lockedTierTwo = technologyById.get('bio-regenerative-hull')!
assert.equal(technologyAvailability(lockedTierTwo, cluster.technology!, cluster), 'locked', 'tier two cannot skip its prerequisite')
const firstResearch = applyClusterTechnologyResearch(cluster, 'bio-gene-weave')
assert.equal(firstResearch.accepted, true)
assert.equal(technologyAvailability(lockedTierTwo, firstResearch.state.technology!, firstResearch.state), 'available')
assert(firstResearch.state.resources.knowledge < cluster.resources.knowledge, 'research must spend authoritative resources')
assert.notEqual(firstResearch.state.stateHash, cluster.stateHash, 'research must enter the deterministic state hash')

const foreign = technologyById.get('psi-omen-array')!
assert.equal(technologyAvailability(foreign, cluster.technology!, cluster), 'foreign', 'a committed doctrine cannot buy a foreign tree')
const lineage = technologyById.get('lineage-verdant-spore-logistics')!
assert.equal(technologyAvailability(lineage, cluster.technology!, cluster), 'locked', 'faction technology needs political integration')
const integrated = { ...cluster, systems: { ...cluster.systems, verdant: { ...cluster.systems.verdant, owner: 'self' as const, integrated: true } } }
assert.equal(technologyAvailability(lineage, integrated.technology!, integrated), 'available')

let abundant = { ...createClusterState(101, 'origin', 'biological'), resources: { energy: 999, materials: 999, knowledge: 999, influence: 999 } }
for (const id of ['bio-gene-weave', 'bio-regenerative-hull', 'bio-spore-sense', 'bio-eternal-metabolism']) abundant = successfulResearch(abundant, id)
assert.equal(technologyAvailability(technologyById.get('bio-pack-ambush')!, abundant.technology!, abundant), 'excluded', 'researching one capstone must exclude the other two')

const doctrines: DoctrineAxis[] = ['biological', 'psionic', 'mechanical']
for (const doctrine of doctrines) {
  const ids = technologyNodes.filter((node) => node.doctrine === doctrine).map((node) => node.id)
  const tech = { ...createTechnologyState(doctrine), researchedIds: ids }
  const peak = Math.max(...(['skirmish', 'rift', 'siege'] as const).map((scenario) => technologyCombatBonuses(tech, scenario, 'assault').scenarioBonus))
  assert(peak <= .24, `${doctrine} scenario stacking must respect the 24% ceiling`)
}

const fleets: FleetArchetype[] = ['assault', 'guard', 'disruptor']
for (const attacker of fleets) {
  const defender = FLEET_COUNTER_TARGET[attacker]
  assert(fleetMatchupMultiplier(attacker, defender) > 1, `${attacker} must counter ${defender}`)
  assert(fleetMatchupMultiplier(defender, attacker) < 1, `${defender} must lose the reverse matchup`)
  assert.equal(fleetMatchupMultiplier(attacker, attacker), 1)
}
assert.deepEqual(FLEET_COUNTER_TARGET, { assault: 'disruptor', guard: 'assault', disruptor: 'guard' })

for (const doctrine of doctrines) {
  const coordinates = fleets.map((archetype) => playerFleetIconCoordinates[doctrine][archetype])
  assert(coordinates.every(hasFleetIconCoordinate), `${doctrine} must provide an in-bounds fleet icon for every counter archetype`)
  assert.equal(new Set(coordinates.map((coordinate) => `${coordinate.column}:${coordinate.row}`)).size, fleets.length, `${doctrine} fleet icons must not duplicate a sprite cell`)
}
assert.equal(Object.keys(opponentFleetIconCoordinates).length, civilizationBundles.length, 'each alien CivilizationBundle must own one warband icon')
for (const bundle of civilizationBundles) assert(hasFleetIconCoordinate(opponentFleetIconCoordinates[bundle.bundleId]), `${bundle.bundleId} needs an in-bounds warband icon`)
const alienCoordinates = Object.values(opponentFleetIconCoordinates)
assert.equal(new Set(alienCoordinates.map((coordinate) => `${coordinate.column}:${coordinate.row}`)).size, alienCoordinates.length, 'alien warband icon cells must not duplicate')
assert.equal(alienCoordinates.length, fleetIconAtlases.alien.columns * fleetIconAtlases.alien.rows, 'the 12-cell alien atlas must be fully authored')

const skirmishTech = { ...createTechnologyState('biological'), researchedIds: ['bio-living-thruster', 'bio-hunter-nerve'] }
const skirmish = resolveBattlegroupPower({ basePower: 60, archetype: 'assault', opponent: 'guard', scenario: 'skirmish', technology: skirmishTech })
const rift = resolveBattlegroupPower({ basePower: 60, archetype: 'assault', opponent: 'guard', scenario: 'rift', technology: skirmishTech })
assert(skirmish.effectivePower > rift.effectivePower, 'scenario research must improve its authored battle context instead of every context')

let refitted = createClusterState(99)
for (let index = 0; index < 3; index += 1) refitted = refitClusterFleet(refitted, 'assault', 1).state
const composition = migrateFleetComposition(refitted.fleetComposition)
assert.equal(composition.assault, 7, 'three refits must move three formations into assault')
assert(Math.min(composition.guard, composition.disruptor) >= 2, 'the donor algorithm must keep both counter options viable')
assert.equal(Object.values(composition).reduce((sum, value) => sum + value, 0), 12, 'refitting must conserve formation count')

assert(civilizationBundles.every((bundle) => opponentCombatProfiles[bundle.bundleId]), 'every alien faction needs a fleet, scenario and signature technology profile')

const committed = applyGalaxyCommand(createGalaxyState(118), galaxyCommand({ type: 'commit', ideal: 'hegemony' }, 1)).state
const observed = applyGalaxyCommand(committed, galaxyCommand({ type: 'observe', targetId: 'continuum' }, 2)).state
const equalized = { ...observed, battlegroups: observed.battlegroups.map((group) => ({ ...group, power: 60 })) }
const assault = applyGalaxyCommand(equalized, galaxyCommand({ type: 'campaign', targetId: 'continuum', battlegroupId: 'battlegroup-aurora' }, 3)).state.nodes.continuum.alignment
const disruptor = applyGalaxyCommand(equalized, galaxyCommand({ type: 'campaign', targetId: 'continuum', battlegroupId: 'battlegroup-veil' }, 3)).state.nodes.continuum.alignment
assert(disruptor > assault, 'the countering disruptor group must outperform assault against a guard faction at equal base power')

process.stdout.write(`strategy tech verified: ${technologyNodes.length} nodes, 3 doctrine trees, 3 fleet counters, 12 faction profiles\n`)

function successfulResearch(state: ReturnType<typeof createClusterState>, id: string) {
  const result = applyClusterTechnologyResearch(state, id)
  assert.equal(result.accepted, true, `${id} should be researchable: ${result.text}`)
  return result.state
}

function assertAcyclicTechnologyGraph() {
  const visiting = new Set<string>()
  const visited = new Set<string>()
  const visit = (id: string) => {
    if (visiting.has(id)) throw new Error(`technology dependency cycle at ${id}`)
    if (visited.has(id)) return
    visiting.add(id)
    for (const dependency of technologyById.get(id)?.prerequisites ?? []) visit(dependency)
    visiting.delete(id)
    visited.add(id)
  }
  for (const node of technologyNodes) visit(node.id)
}

function galaxyCommand(input: Partial<GalaxyCommand> & Pick<GalaxyCommand, 'type'>, sequence: number): GalaxyCommand {
  return { source: 'player', issuedAtTick: sequence * 10, commandId: `strategy-${sequence}`, ...input }
}
