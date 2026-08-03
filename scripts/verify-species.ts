import assert from 'node:assert/strict'
import { componentGroups, migrateComponentPicks } from '../src/game/data'
import { compileSpeciesBlueprint } from '../src/game/species'
import type { ComponentChoice } from '../src/game/types'

assert.equal(componentGroups.length, 9, 'the species forge must expose nine component slots')
assert.equal(componentGroups.flatMap((group) => group.choices).length, 36, 'the game must expose exactly 36 components')
assert.ok(componentGroups.every((group) => group.choices.length === 4), 'each slot must provide four alternatives')

const byId = new Map(componentGroups.flatMap((group) => group.choices).map((choice) => [choice.id, choice]))
const select = (...ids: string[]) => ids.map((id) => {
  const choice = byId.get(id)
  assert.ok(choice, `missing component ${id}`)
  return choice
})

const steamSpecies = select('liquid', 'manylegs', 'echo', 'photosynthesis', 'flamecore', 'symbiosis', 'lumenarmor', 'stillmind', 'sporelineage')
const blueprint = compileSpeciesBlueprint(steamSpecies)
const replayed = compileSpeciesBlueprint([...steamSpecies].reverse())

assert.equal(blueprint.componentIds.length, 9)
assert.equal(blueprint.checksum, replayed.checksum, 'selection order must not affect blueprint identity')
assert.equal(blueprint.identitySeed, replayed.identitySeed, 'selection order must not affect generated identity seed')
assert.ok(blueprint.rules.some((rule) => rule.id === 'steam-overdrive'), 'liquid + flame must produce the documented rare synergy')
assert.ok(blueprint.budgetUsed <= blueprint.budgetLimit, 'the golden-path blueprint must fit its construction budget')
assert.ok(Object.values(blueprint.stats).every(Number.isFinite), 'every derived stat must be finite')
assert.ok(blueprint.visualPrompt.includes('cohesive liquid body'))
assert.ok(blueprint.visualPrompt.includes('contained stellar flame core'))

const overloaded = compileSpeciesBlueprint(select('crystal', 'phase', 'distributed', 'memoryeater', 'flamecore', 'replication', 'mycelialveil', 'dreamcircuit', 'selfforge'))
assert.ok(overloaded.budgetUsed > overloaded.budgetLimit, 'high-cost builds must trigger a meaningful budget tradeoff')

const oldMist = { id: 'mist' } as ComponentChoice
const oldElectric = { id: 'electric' } as ComponentChoice
assert.deepEqual(migrateComponentPicks([oldMist, oldElectric]).map((choice) => choice.id), ['liquid', 'thundergland'])

process.stdout.write(`species rules verified: ${blueprint.blueprintId}, ${blueprint.rules.length} synergy, ${Object.keys(blueprint.stats).length} stats\n`)
