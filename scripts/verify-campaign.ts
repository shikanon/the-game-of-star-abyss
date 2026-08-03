import assert from 'node:assert/strict'
import { createClusterState } from '../src/game/clusterEngine'
import { createGalaxyState } from '../src/game/galaxyEngine'
import { componentGroups } from '../src/game/data'
import { compileSpeciesBlueprint } from '../src/game/species'
import { createSurvivalState } from '../src/game/survivalEngine'
import { createCouncilState } from '../src/game/turnEngine'

const blueprint = compileSpeciesBlueprint(componentGroups.map((group) => group.choices[0]))
const originLife = createSurvivalState(blueprint, 'origin')
const abyssLife = createSurvivalState(blueprint, 'abyss')
assert.ok(originLife.maxVitality > abyssLife.maxVitality, 'difficulty must alter the first-layer survival reserve')

const originTribe = createCouncilState(2, 'origin')
const abyssTribe = createCouncilState(2, 'abyss')
assert.ok(originTribe.resources.supply > abyssTribe.resources.supply)
assert.ok(originTribe.stability > abyssTribe.stability)

const originCluster = createClusterState(991, 'origin')
const abyssCluster = createClusterState(991, 'abyss')
assert.ok(originCluster.resources.energy > abyssCluster.resources.energy)
assert.notEqual(originCluster.stateHash, abyssCluster.stateHash, 'difficulty must enter the authority hash')

const originGalaxy = createGalaxyState(991, 'origin')
const abyssGalaxy = createGalaxyState(991, 'abyss')
assert.ok(originGalaxy.resources.force > abyssGalaxy.resources.force)
assert.ok(originGalaxy.playerIntegrity > abyssGalaxy.playerIntegrity)
assert.notEqual(originGalaxy.stateHash, abyssGalaxy.stateHash)

console.log(`campaign profile verified: origin ${originLife.maxVitality} vitality / ${originCluster.resources.energy} energy / ${originGalaxy.playerIntegrity} integrity`)
