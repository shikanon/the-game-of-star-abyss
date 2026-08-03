import assert from 'node:assert/strict'
import { assessBalance, balancePaths, balanceScenarios, buildCombatProfile, comparePaths, defaultBalancePicks, describeRouteMatchup, simulateDuel } from '../src/game/balanceLab'
import { componentGroups } from '../src/game/data'

const picks = defaultBalancePicks()

for (const scenario of balanceScenarios) {
  for (const path of balancePaths) {
    const first = buildCombatProfile({ picks, path: path.id, level: 1, scenario: scenario.id })
    const fifth = buildCombatProfile({ picks, path: path.id, level: 5, scenario: scenario.id })
    assert.ok(Number.isFinite(first.combatScore) && Number.isFinite(first.effectiveHealth) && Number.isFinite(first.expectedDps), `${path.id} ${scenario.id} should produce finite metrics`)
    assert.ok(fifth.combatScore > first.combatScore, `${path.id} should grow between first and fifth tier`)
    assert.ok(fifth.effectiveHealth >= first.effectiveHealth, `${path.id} should not lose effective health while growing`)
    assert.ok(Object.values(first.dimensions).every((value) => value >= 0 && value <= 100), `${path.id} dimensions should be normalized`)
  }
}

const profiles = comparePaths({ picks, level: 3, scenario: 'skirmish' })
const duel = simulateDuel(profiles[0]!, profiles[1]!, 'skirmish')
const assessment = assessBalance({ profile: profiles[0]!, paths: profiles, duel })
assert.equal(profiles.length, 3)
assert.ok(assessment.pathVariance <= 18, `baseline path variance should remain inside the hard gate, got ${assessment.pathVariance}%`)
assert.ok(duel.events.length > 0 && duel.events.length <= 12, 'duel should produce a bounded deterministic timeline')
assert.ok(duel.expectedWinShareA >= 0 && duel.expectedWinShareA <= 1, 'duel share must remain normalized')

const mirrorDuel = simulateDuel(profiles[0]!, profiles[0]!, 'skirmish')
assert.equal(mirrorDuel.expectedWinShareA, .5, 'identical combat profiles must produce an even expected win share')
assert.equal(mirrorDuel.winner, 'draw', 'identical combat profiles should be recorded as a draw')

assert.equal(describeRouteMatchup('biological', 'psionic').state, 'advantage', 'biological should counter psionic')
assert.equal(describeRouteMatchup('psionic', 'mechanical').state, 'advantage', 'psionic should counter mechanical')
assert.equal(describeRouteMatchup('mechanical', 'biological').state, 'advantage', 'mechanical should counter biological')
assert.equal(describeRouteMatchup('psionic', 'biological').state, 'neutral', 'the reverse direction must not receive the same counter bonus')

for (const scenario of balanceScenarios) {
  const byPath = new Map(comparePaths({ picks, level: 3, scenario: scenario.id }).map((profile) => [profile.path, profile]))
  const biological = byPath.get('biological')!
  const psionic = byPath.get('psionic')!
  const mechanical = byPath.get('mechanical')!
  assert.ok(simulateDuel(biological, psionic, scenario.id).expectedWinShareA > .5, `${scenario.id}: biological should counter psionic`)
  assert.ok(simulateDuel(psionic, mechanical, scenario.id).expectedWinShareA > .5, `${scenario.id}: psionic should counter mechanical`)
  assert.ok(simulateDuel(biological, mechanical, scenario.id).expectedWinShareA < .5, `${scenario.id}: mechanical should counter biological`)
}

const extremeIds = ['energy', 'wings', 'thermal', 'chemosynthesis', 'frostmantle', 'replication', 'mistmantle', 'dreamcircuit', 'covenantbirth']
const choiceById = new Map(componentGroups.flatMap((group) => group.choices).map((choice) => [choice.id, choice]))
const extremePicks = extremeIds.map((id) => {
  const choice = choiceById.get(id)
  assert.ok(choice, `missing balance edge-case component: ${id}`)
  return choice
})

for (const scenario of balanceScenarios) {
  const edgeProfiles = balancePaths.map((path) => buildCombatProfile({ picks: extremePicks, path: path.id, level: 1, scenario: scenario.id }))
  for (const profile of edgeProfiles) {
    assert.ok(profile.effectiveHealth >= 24, `${pathFor(profile.path)} must retain the minimum effective-health floor`)
    assert.ok(profile.sustain >= 0, `${pathFor(profile.path)} must not produce negative sustain`)
    assert.ok(profile.expectedDps > 0, `${pathFor(profile.path)} must retain positive expected damage`)
  }
  for (let left = 0; left < edgeProfiles.length; left += 1) {
    for (let right = left + 1; right < edgeProfiles.length; right += 1) {
      const edgeDuel = simulateDuel(edgeProfiles[left]!, edgeProfiles[right]!, scenario.id)
      assert.ok(edgeDuel.expectedWinShareA >= 0 && edgeDuel.expectedWinShareA <= 1, 'edge-case duel share must remain normalized')
    }
  }
}

console.log(`balance verified: path variance ${assessment.pathVariance}%, dimension spread ${assessment.dimensionSpread}, duel ${duel.winner}`)

function pathFor(path: string) {
  return balancePaths.find((entry) => entry.id === path)?.label ?? path
}
