import { componentGroups } from '../src/game/data'
import { compileSpeciesBlueprint } from '../src/game/species'
import { createSurvivalState, resolveSurvivalAction, survivalEncounters } from '../src/game/survivalEngine'

const choices = componentGroups.map((group) => group.choices[0])
const blueprint = compileSpeciesBlueprint(choices)
let state = createSurvivalState(blueprint)
state = { ...state, adaptation: 12 }

for (let index = 0; index < survivalEncounters.length; index += 1) {
  if (state.collapsed) break
  const encounter = survivalEncounters[state.encounter]
  const outcome = resolveSurvivalAction(state, blueprint, encounter.actions[0].id)
  if (!outcome.record) throw new Error(`missing_survival_record:${encounter.id}`)
  state = outcome.state
}

if (state.records.length < 1) throw new Error('survival_did_not_resolve')
if (state.vitality < 0 || state.vitality > state.maxVitality + 1) throw new Error('survival_vitality_out_of_range')
if (state.encounter !== survivalEncounters.length || state.collapsed) throw new Error('survival_completion_not_reachable')
console.log(`survival rules verified: ${state.records.length} decisions, vitality ${state.vitality}/${state.maxVitality}, adaptation ${state.adaptation}`)
