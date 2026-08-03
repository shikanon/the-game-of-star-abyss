import { strict as assert } from 'node:assert'
import { AuthorityError, AuthorityService, computeCommandLogHash, computeEventManifest, replayClusterCommands } from '../server/authority'
import { createClusterState } from '../src/game/clusterEngine'
import type { ChronicleFact, StrategicDirective } from '../src/brain/protocol'
import type { ClusterCommand } from '../src/game/types'

const secret = 'test-authority-secret'
const serviceA = new AuthorityService(secret)
const serviceB = new AuthorityService(secret)
const initial = createClusterState(424242)
const contract = {
  layer: 4 as const,
  requestedDurationSeconds: 600,
  allowedActions: ['explore', 'expand', 'develop'] as const,
  allowIrreversible: false,
  allowEradication: false,
  reserve: { energy: 20, materials: 20, knowledge: 20, influence: 20 },
  maxCommands: 24,
  forbiddenTargetIds: ['redline'],
}
const input = {
  campaignId: 'authority-campaign',
  leaseVersion: 1,
  brainId: 'civilization-brain',
  tick: 0,
  state: initial,
  contract: { ...contract, allowedActions: [...contract.allowedActions] },
}

const sessionA = serviceA.createCaretakerSession(input, 1_000)
const sessionB = serviceB.createCaretakerSession(input, 1_000)
serviceA.advanceCaretakerSession(sessionA.sessionId, 601_000)
serviceB.advanceCaretakerSession(sessionB.sessionId, 601_000)
assert.equal(sessionA.status, 'awaiting_handoff')
assert.equal(sessionA.tick, 6_000)
assert(sessionA.commandLog.length > 0)
assert(sessionA.commandLog.every((command) => command.source === 'brain' && command.targetId !== 'redline'))
assert.equal(sessionA.state.stateHash, sessionB.state.stateHash, 'same contract and elapsed time must produce the same caretaker state')
assert.deepEqual(sessionA.commandLog, sessionB.commandLog)
assert.throws(() => serviceA.createCaretakerSession({ ...input, leaseVersion: 2, tick: sessionA.tick, state: sessionA.state }, 601_000), (error: unknown) => error instanceof AuthorityError && error.code === 'caretaker_lease_conflict')

const released = serviceA.releaseCaretakerSession(sessionA.sessionId, 601_000)
assert.equal(released.status, 'released')
assert(released.receipt?.signature.length)
assert.throws(() => serviceA.createCaretakerSession({ ...input, tick: released.tick, state: released.state }, 602_000), (error: unknown) => error instanceof AuthorityError && error.code === 'caretaker_lease_version_stale')
assert.equal(serviceA.createCaretakerSession({ ...input, leaseVersion: 2, tick: released.tick, state: released.state }, 602_000).leaseVersion, 2)

assert.throws(() => serviceA.createCaretakerSession({
  ...input,
  leaseVersion: 2,
  state: { ...initial, stateHash: 'forged' },
}, 1_000), (error: unknown) => error instanceof AuthorityError && error.code === 'caretaker_state_hash_mismatch')

const strategicService = new AuthorityService(secret)
const researchSession = strategicService.createCaretakerSession({
  campaignId: 'authority-research-campaign', leaseVersion: 1, brainId: 'technology-brain', tick: 0, state: initial,
  contract: { ...contract, requestedDurationSeconds: 60, allowedActions: ['research'], forbiddenTargetIds: [], reserve: { energy: 0, materials: 0, knowledge: 0, influence: 0 }, maxCommands: 1 },
  directive: directiveOf('research', 'bio-gene-weave'),
}, 1_000)
strategicService.advanceCaretakerSession(researchSession.sessionId, 11_000)
assert.equal(researchSession.commandLog[0]?.type, 'research', 'long caretaker must execute audited technology intent')
assert(researchSession.state.technology?.researchedIds.includes('bio-gene-weave'))

const refitSession = strategicService.createCaretakerSession({
  campaignId: 'authority-refit-campaign', leaseVersion: 1, brainId: 'fleet-brain', tick: 0, state: initial,
  contract: { ...contract, requestedDurationSeconds: 60, allowedActions: ['refit'], forbiddenTargetIds: [], reserve: { energy: 0, materials: 0, knowledge: 0, influence: 0 }, maxCommands: 1 },
  directive: directiveOf('refit', 'guard'),
}, 1_000)
strategicService.advanceCaretakerSession(refitSession.sessionId, 11_000)
assert.equal(refitSession.commandLog[0]?.type, 'refit', 'long caretaker must execute audited fleet intent')
assert.equal(refitSession.state.fleetComposition?.guard, 5)

const facts: ChronicleFact[] = [
  { eventId: 'event-1', sequence: 1, layer: 1, title: '构型锁定', detail: '文字组件成为第一具身体。', epochYear: 0, tick: 0 },
  { eventId: 'event-2', sequence: 2, layer: 5, title: '理念铺满星系', detail: '文明完成终局结算。', epochYear: 15, tick: 900 },
]
const eventManifestHash = computeEventManifest(facts)
const archive = serviceA.sealArchive({ campaignId: 'authority-campaign', speciesName: '潮契生', finalStateHash: 'terminal-hash', eventManifestHash, facts }, 700_000)
assert.equal(serviceA.getArchive(archive.archiveId).receipt.signature, archive.receipt.signature)
assert.equal(serviceA.sealArchive({ campaignId: 'authority-campaign', speciesName: '潮契生', finalStateHash: 'terminal-hash', eventManifestHash, facts }, 701_000).archiveId, archive.archiveId)
assert.throws(() => serviceA.sealArchive({ campaignId: 'authority-campaign', speciesName: '潮契生', finalStateHash: 'different-hash', eventManifestHash, facts }, 702_000), (error: unknown) => error instanceof AuthorityError && error.code === 'campaign_archive_already_sealed')

const commands = goldenCommands()
const terminal = replayClusterCommands(424242, commands)
const commandLogHash = computeCommandLogHash(commands)
const validated = serviceA.validatePvpBundle({
  schemaVersion: 1,
  protocolVersion: 1,
  contentVersion: 'campaign-1',
  campaignId: 'pvp-campaign',
  layer: 4,
  civilizationName: '潮契生共同体',
  inheritedTraits: [{ id: 'gene-proof', label: '潮汐感知', detail: '收益与代价均已归一化。', tone: 'cyan' }],
  doctrine: '机械飞升',
  brainId: 'civilization-brain',
  seed: 424242,
  commands,
  finalStateHash: terminal.stateHash,
  commandLogHash,
  brainDecisionLogHash: 'no-brain-decisions',
}, 800_000)
assert.equal(validated.commandCount, commands.length)
assert.equal(validated.finalStateHash, terminal.stateHash)
assert(validated.serverSignature.length > 20)
assert(!('commands' in validated), 'validated public bundle must not expose the replay command log')
assert.throws(() => serviceA.validatePvpBundle({
  schemaVersion: 1, protocolVersion: 1, contentVersion: 'campaign-1', campaignId: 'tampered', layer: 4,
  civilizationName: '伪造文明', inheritedTraits: [], doctrine: '机械飞升', brainId: 'forged', seed: 424242,
  commands, finalStateHash: 'forged-terminal', commandLogHash, brainDecisionLogHash: 'forged-log',
}), (error: unknown) => error instanceof AuthorityError && error.code === 'pvp_replay_hash_mismatch')

console.log(`authority verified: ${sessionA.commandLog.length} caretaker commands, archive ${archive.archiveId}, PVP ${validated.validationId}`)

function directiveOf(actionType: 'research' | 'refit', targetRef: string): StrategicDirective {
  return {
    directiveId: `directive-${actionType}`, requestId: `request-${actionType}`, brainId: 'test-brain', promptVersion: 'test-v1', modelAlias: 'deterministic-test', source: 'local-fallback',
    observationHash: `observation-${actionType}`, validFromTick: 0, validUntilTick: 600, priorities: ['验证战略托管'],
    operations: [{ operationId: `operation-${actionType}`, actionType, targetRef, params: {} }], decisionSummary: '验证科技与舰队可由统一大脑审计执行。', evidenceFactIds: [],
  }
}

function goldenCommands(): ClusterCommand[] {
  const steps: Array<Omit<ClusterCommand, 'commandId' | 'source' | 'issuedAtTick'>> = [
    { type: 'expand', targetId: 'pearl' },
    { type: 'develop', targetId: 'pearl', specialization: 'knowledge' },
    { type: 'explore', targetId: 'verdant' },
    { type: 'conquer', targetId: 'verdant', route: 'federation' },
    { type: 'conquer', targetId: 'redline', route: 'hegemony' },
    { type: 'explore', targetId: 'lull' },
    { type: 'explore', targetId: 'stillness' },
    { type: 'conquer', targetId: 'stillness', route: 'federation' },
    { type: 'explore', targetId: 'glassway' },
    { type: 'expand', targetId: 'glassway' },
    { type: 'explore', targetId: 'cluster-heart' },
    { type: 'expand', targetId: 'cluster-heart' },
    { type: 'develop', targetId: 'cluster-heart', specialization: 'heritage' },
  ]
  return steps.map((step, index) => ({ ...step, commandId: `pvp-command-${index + 1}`, source: 'player', issuedAtTick: (index + 1) * 10 }))
}
