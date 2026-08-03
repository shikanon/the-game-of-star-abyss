import { strict as assert } from 'node:assert'
import { computeCommandLogHash, computeEventManifest, replayClusterCommands } from '../server/authority'
import { createClusterState } from '../src/game/clusterEngine'
import type { ChronicleFact } from '../src/brain/protocol'
import type { ClusterCommand } from '../src/game/types'

const baseUrl = process.env.AUTHORITY_API_URL ?? 'http://127.0.0.1:8787'
// PostgreSQL keeps authority records across test processes. Give every
// integration run isolated campaign identities so a schema upgrade cannot be
// mistaken for an archive conflict from a previous test run.
const runKey = process.env.AUTHORITY_TEST_RUN_ID ?? Date.now().toString(36)
const health = await request('/healthz') as { authorityStore: string }
assert.ok(health.authorityStore === 'memory-prototype' || health.authorityStore === 'postgresql')
if (process.env.REQUIRE_POSTGRES === 'true') assert.equal(health.authorityStore, 'postgresql', 'this run requires the real PostgreSQL authority adapter')

const state = createClusterState(777)
const caretaker = await request('/api/authority/caretaker-sessions', {
  method: 'POST',
  body: JSON.stringify({
    campaignId: `api-caretaker-${runKey}`, leaseVersion: 1, brainId: 'api-brain', tick: 0, state,
    contract: {
      layer: 4, requestedDurationSeconds: 60, allowedActions: ['explore', 'expand', 'develop'],
      allowIrreversible: false, allowEradication: false,
      reserve: { energy: 20, materials: 20, knowledge: 20, influence: 20 },
      maxCommands: 12, forbiddenTargetIds: ['redline'],
    },
  }),
}) as { session: { sessionId: string; directiveSource: string } }
assert(caretaker.session.sessionId.startsWith('caretaker-'))
const handoff = await request(`/api/authority/caretaker-sessions/${caretaker.session.sessionId}/handoff`, { method: 'POST' }) as { status: string; receipt: { signature: string } }
assert.equal(handoff.status, 'released')
assert(handoff.receipt.signature.length > 20)

const facts: ChronicleFact[] = [
  { eventId: `api-event-1-${runKey}`, sequence: 1, layer: 1, title: '构型锁定', detail: '抽象构型第一次具象化。', epochYear: 0, tick: 0 },
  { eventId: `api-event-2-${runKey}`, sequence: 2, layer: 5, title: '终局封存', detail: '全部文明事件进入不可变档案。', epochYear: 8, tick: 500 },
]
const archive = await request('/api/authority/archives', {
  method: 'POST',
  body: JSON.stringify({ campaignId: `api-archive-${runKey}`, speciesName: '潮契生', finalStateHash: 'api-terminal', eventManifestHash: computeEventManifest(facts), facts }),
}) as { archiveId: string; receipt: { signature: string } }
assert(archive.archiveId.startsWith('archive-'))
assert((await request(`/api/authority/archives/${archive.archiveId}`) as { receipt: { signature: string } }).receipt.signature === archive.receipt.signature)

const commands = goldenCommands()
const terminal = replayClusterCommands(777, commands)
const pvpInput = {
  schemaVersion: 1, protocolVersion: 1, contentVersion: 'campaign-1', campaignId: `api-pvp-${runKey}`, layer: 4,
  civilizationName: '潮契生共同体', inheritedTraits: [], doctrine: '机械飞升', brainId: 'api-brain', seed: 777,
  commands, finalStateHash: terminal.stateHash, commandLogHash: computeCommandLogHash(commands), brainDecisionLogHash: 'api-no-brain-log',
}
const validated = await request('/api/authority/pvp/bundles/validate', { method: 'POST', body: JSON.stringify(pvpInput) }) as { validationId: string; serverSignature: string }
assert(validated.validationId.startsWith('validation-'))
assert(validated.serverSignature.length > 20)
const forged = await fetch(`${baseUrl}/api/authority/pvp/bundles/validate`, {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...pvpInput, finalStateHash: 'forged-terminal' }),
})
assert.equal(forged.status, 409)
assert.equal((await forged.json() as { code: string }).code, 'pvp_replay_hash_mismatch')

console.log(`authority API verified: ${caretaker.session.sessionId}, ${archive.archiveId}, ${validated.validationId}`)

async function request(path: string, init?: RequestInit) {
  const response = await fetch(`${baseUrl}${path}`, { ...init, headers: init?.body ? { 'content-type': 'application/json' } : undefined })
  if (!response.ok) throw new Error(`${path} returned ${response.status}: ${await response.text()}`)
  return response.json()
}

function goldenCommands(): ClusterCommand[] {
  const steps: Array<Omit<ClusterCommand, 'commandId' | 'source' | 'issuedAtTick'>> = [
    { type: 'expand', targetId: 'pearl' },
    { type: 'develop', targetId: 'pearl', specialization: 'knowledge' },
    { type: 'explore', targetId: 'verdant' },
    { type: 'conquer', targetId: 'verdant', route: 'federation' },
    { type: 'conquer', targetId: 'redline', route: 'hegemony' },
  ]
  return steps.map((step, index) => ({ ...step, commandId: `api-pvp-${index + 1}`, source: 'player', issuedAtTick: (index + 1) * 10 }))
}
