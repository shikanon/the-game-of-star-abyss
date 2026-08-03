import assert from 'node:assert/strict'
import { componentGroups } from '../src/game/data'
import { compileSpeciesBlueprint } from '../src/game/species'
import { canCompleteCouncil, createCouncilState, dominantSocialAxis, resolveCouncilTurn, toggleCouncilOrder } from '../src/game/turnEngine'

const byId = new Map(componentGroups.flatMap((group) => group.choices).map((choice) => [choice.id, choice]))
const blueprint = compileSpeciesBlueprint(['liquid', 'manylegs', 'echo', 'photosynthesis', 'flamecore', 'symbiosis'].map((id) => {
  const choice = byId.get(id)
  assert.ok(choice)
  return choice
}))

let tribe = createCouncilState(2)
tribe = toggleCouncilOrder(tribe, 'scout')
tribe = toggleCouncilOrder(tribe, 'forage')
const firstResolution = resolveCouncilTurn(tribe, blueprint)
assert.deepEqual(firstResolution, resolveCouncilTurn(tribe, blueprint), 'same plan and blueprint must resolve deterministically')
assert.equal(firstResolution.turn, 1)
assert.equal(firstResolution.selectedOrderIds.length, 0)
assert.ok(firstResolution.reports[0].inheritedProof?.includes(blueprint.speciesName), 'the inherited species build must visibly affect the report')

tribe = firstResolution
const tribePlan = [
  ['scout', 'forage'], ['scout', 'forage'], ['scout', 'forage'], ['scout', 'share'],
  ['scout', 'forage'], ['scout', 'forage'], ['scout', 'share'], ['scout', 'share'],
  ['scout', 'share'], ['scout', 'share'], ['share', 'alliance'],
]
for (const plan of tribePlan) {
  for (const order of plan) tribe = toggleCouncilOrder(tribe, order)
  assert.equal(tribe.selectedOrderIds.length, 2, `frontier tribe plan could not fund ${plan.join(' + ')}`)
  tribe = resolveCouncilTurn(tribe, blueprint)
}
assert.ok(canCompleteCouncil(tribe, ''))
assert.equal(dominantSocialAxis(tribe), 'lawful')
assert.ok(Object.values(tribe.resources).every((value) => Number.isInteger(value) && value >= 0))

const constrained = { ...createCouncilState(2), resources: { supply: 5, unity: 5, knowledge: 1 } }
const oneKnowledgeCost = toggleCouncilOrder(constrained, 'alliance')
assert.deepEqual(toggleCouncilOrder(oneKnowledgeCost, 'ritual'), oneKnowledgeCost, 'a two-order plan must not overcommit the same resource twice')

let homeworld = createCouncilState(3)
const homeworldPlan = [
  ['industry', 'research'], ['industry', 'gene-project'], ['industry', 'gene-project'],
  ['industry', 'research'], ['industry', 'research'], ['research', 'reform'],
  ['industry', 'research'], ['industry', 'research'], ['research', 'reform'],
  ['industry', 'gene-project'], ['industry', 'gene-project'], ['research', 'gene-project'],
]
for (const plan of homeworldPlan) {
  for (const order of plan) homeworld = toggleCouncilOrder(homeworld, order)
  assert.equal(homeworld.selectedOrderIds.length, 2, `frontier homeworld plan could not fund ${plan.join(' + ')}`)
  homeworld = resolveCouncilTurn(homeworld, blueprint)
}
assert.ok(homeworld.doctrineProgress.biological >= 6)
assert.ok(homeworld.doctrineProgress.biological > homeworld.doctrineProgress.mechanical, 'the chosen biological doctrine must have the strongest accumulated evidence')
assert.equal(canCompleteCouncil(homeworld, ''), false, 'homeworld completion must require a locked ascension doctrine')
assert.equal(canCompleteCouncil(homeworld, '肉体飞升'), true)

process.stdout.write(`turn engine verified: ${tribe.reports.length} tribe reports, ${homeworld.reports.length} homeworld reports\n`)
