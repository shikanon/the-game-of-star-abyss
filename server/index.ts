import Fastify, { type FastifyReply, type FastifyRequest } from 'fastify'
import { createHmac, timingSafeEqual } from 'node:crypto'
import { z } from 'zod'
import type { BrainDecisionResponse, BrainObservation, ChronicleRequest, ChronicleResponse, GalaxyOpponentDecisionResponse, GalaxyOpponentDirective, GalaxyOpponentObservation, StrategicDirective } from '../src/brain/protocol'
import type { CharacterGenerationRequest, CharacterGenerationResponse } from '../src/image/protocol'
import { componentGroups } from '../src/game/data'
import { compileSpeciesBlueprint } from '../src/game/species'
import { buildCharacterSpritePrompt, CHARACTER_SPRITE_PROMPT_VERSION } from '../src/image/prompt'
import { getClusterProgress, listLegalClusterTargets } from '../src/game/clusterEngine'
import { canAffordTechnology, migrateFleetComposition, technologyAvailability, technologyNodes } from '../src/game/strategyTech'
import type { ClusterCampaignState } from '../src/game/types'
import { AuthorityError, AuthorityService } from './authority'
import { loadRuntimeConfig } from './config'
import { ArkClient } from './ark'
import { AssetLibrary } from './assets'
import { createAuthorityStateStore } from './authorityStore'
import { AccountStoreError, createAccountStore, type PublicAccount } from './accountStore'
import { createCharacterAssetStore, type CharacterGenerationRecord } from './characterAssetStore'

const runtime = loadRuntimeConfig()
const port = runtime.port
const modelGatewayUrl = runtime.legacyGateway.llmUrl
const modelGatewayToken = runtime.legacyGateway.llmToken
const imageGatewayUrl = runtime.legacyGateway.imageUrl
const imageGatewayToken = runtime.legacyGateway.imageToken
const ark = runtime.ark ? new ArkClient(runtime.ark) : undefined
const authorityStore = createAuthorityStateStore(runtime.database)
const accountStore = createAccountStore(runtime.database)
const characterAssetStore = createCharacterAssetStore(runtime.database)
const assetLibrary = new AssetLibrary(runtime, authorityStore)
const authoritySigningSecret = runtime.authoritySigningSecret
const promptVersion = 'brain-v1'

const actionSchema = z.enum(['explore', 'expand', 'develop', 'conquer'])
const strategyActionSchema = z.enum(['explore', 'expand', 'develop', 'conquer', 'research', 'refit'])
const observationSchema = z.object({
  requestId: z.string().min(1).max(160),
  campaignId: z.string().min(1).max(160),
  brainId: z.string().min(1).max(160),
  layer: z.union([z.literal(4), z.literal(5)]),
  tick: z.number().int().nonnegative(),
  observationHash: z.string().min(4).max(128),
  visibleWorldDigest: z.object({
    knownSystems: z.array(z.string().max(80)).max(64),
    hostileSystems: z.array(z.string().max(80)).max(32),
    legalTargets: z.object({
      explore: z.array(z.string().max(80)).max(64).optional(),
      expand: z.array(z.string().max(80)).max(64).optional(),
      develop: z.array(z.string().max(80)).max(64).optional(),
      conquer: z.array(z.string().max(80)).max(64).optional(),
      research: z.array(z.string().max(120)).max(40).optional(),
      refit: z.array(z.enum(['assault', 'guard', 'disruptor'])).max(3).optional(),
    }),
  }),
  ownedStateDigest: z.object({
    energy: z.number().int().nonnegative(), materials: z.number().int().nonnegative(),
    knowledge: z.number().int().nonnegative(), influence: z.number().int().nonnegative(),
    fleetPower: z.number().int().nonnegative(), integratedLineages: z.number().int().nonnegative(),
    researchedTechnologyIds: z.array(z.string().max(120)).max(40).optional(),
    fleetComposition: z.object({ assault: z.number().int().min(0).max(12), guard: z.number().int().min(0).max(12), disruptor: z.number().int().min(0).max(12) }).optional(),
  }),
  recentEventIds: z.array(z.string().max(120)).max(24),
  relevantHistoryFactIds: z.array(z.string().max(120)).max(32),
  authority: z.enum(['advisor', 'delegated', 'caretaker']),
  allowedActionTypes: z.array(strategyActionSchema).min(1).max(8),
  maxDirectiveHorizonTicks: z.number().int().min(1).max(43200),
})

const gatewayDirectiveSchema = z.object({
  directiveId: z.string().min(1).max(160).optional(),
  priorities: z.array(z.string().min(1).max(220)).min(1).max(6),
  operations: z.array(z.object({
    operationId: z.string().min(1).max(160).optional(),
    actionType: strategyActionSchema,
    targetRef: z.string().max(160).optional(),
    params: z.record(z.string(), z.union([z.string().max(160), z.number().finite(), z.boolean()])).default({}),
    maxResourceCost: z.number().finite().nonnegative().optional(),
  })).min(1).max(4),
  decisionSummary: z.string().min(1).max(500),
  evidenceFactIds: z.array(z.string().max(120)).max(16).default([]),
})

const chronicleFactSchema = z.object({
  eventId: z.string().min(1).max(120),
  sequence: z.number().int().positive(),
  layer: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
  title: z.string().min(1).max(160),
  detail: z.string().min(1).max(500),
  epochYear: z.number().int().nonnegative(),
  tick: z.number().int().nonnegative(),
})

const chronicleRequestSchema = z.object({
  campaignId: z.string().min(1).max(160),
  speciesName: z.string().min(1).max(120),
  inheritedTraitLabels: z.array(z.string().min(1).max(120)).max(12),
  doctrine: z.string().max(160),
  finalIdeal: z.string().min(1).max(160),
  finalStateHash: z.string().min(4).max(128),
  eventManifestHash: z.string().min(4).max(128),
  facts: z.array(chronicleFactSchema).min(1).max(512),
})

const gatewayChronicleSchema = z.object({
  title: z.string().min(1).max(120),
  paragraphs: z.array(z.object({
    text: z.string().min(1).max(1_200),
    eventIds: z.array(z.string().min(1).max(120)).min(1).max(64),
  })).min(5).max(8),
})

const opponentPostureSchema = z.enum(['translate', 'contest', 'escalate'])
const opponentObservationSchema = z.object({
  requestId: z.string().min(1).max(160),
  campaignId: z.string().min(1).max(160),
  tick: z.number().int().nonnegative(),
  observationHash: z.string().min(4).max(128),
  stateHash: z.string().min(4).max(128),
  brainId: z.string().min(1).max(160),
  targetId: z.string().min(1).max(120),
  civilizationName: z.string().min(1).max(120),
  doctrine: z.string().min(1).max(160),
  originTraits: z.array(z.string().min(1).max(120)).min(1).max(12),
  publicHistoryFacts: z.array(z.string().min(1).max(500)).min(1).max(12),
  idealAffinity: z.object({ symbiosis: z.number().int().min(0).max(100), hegemony: z.number().int().min(0).max(100), transcendence: z.number().int().min(0).max(100), watch: z.number().int().min(0).max(100) }),
  riskProfile: z.number().int().min(0).max(100),
  playerIdeal: z.enum(['symbiosis', 'hegemony', 'transcendence', 'watch']),
  triggeringAction: z.enum(['observe', 'negotiate', 'project', 'campaign']),
  alignment: z.number().int().min(0).max(100),
  pressure: z.number().int().min(0).max(100),
  recentEventIds: z.array(z.string().max(120)).max(24),
  allowedPostures: z.array(opponentPostureSchema).min(1).max(3),
})
const gatewayOpponentSchema = z.object({
  posture: opponentPostureSchema,
  decisionSummary: z.string().min(1).max(500),
  publicMessage: z.string().min(1).max(360),
})
const characterRequestSchema = z.object({
  campaignId: z.string().min(1).max(160).optional(),
  blueprintId: z.string().min(1).max(160),
  checksum: z.string().min(4).max(128),
  identitySeed: z.number().int().nonnegative(),
  speciesName: z.string().min(1).max(120),
  componentIds: z.array(z.string().min(1).max(80)).length(componentGroups.length),
  visualPrompt: z.string().min(1).max(1_600),
  promptVersion: z.literal(CHARACTER_SPRITE_PROMPT_VERSION),
  requestedMotions: z.array(z.enum(['idle', 'attack', 'hurt', 'death', 'victory'])).length(5),
})
const httpsAssetUrl = z.string().url().refine((url) => url.startsWith('https://'), 'generated assets must use HTTPS object storage URLs')
const gatewayCharacterSchema = z.object({
  assetId: z.string().min(1).max(160),
  portraitUrl: httpsAssetUrl,
  spriteSheetUrl: httpsAssetUrl,
  spriteSheetGrid: z.literal('5x5'),
  frameUrls: z.array(httpsAssetUrl).max(25).default([]),
  motions: z.array(z.string().min(1).max(40)).max(8).default([]),
  providerRequestId: z.string().min(1).max(160).optional(),
})

// Ark receives the same narrow, externally validated object shape that the
// rule engine accepts. The model proposes intent/prose only; it never writes
// simulation state or chooses a target outside the legal-target digest.
const strategicDirectiveJsonSchema = {
  type: 'object', additionalProperties: false,
  required: ['priorities', 'operations', 'decisionSummary', 'evidenceFactIds'],
  properties: {
    priorities: { type: 'array', minItems: 1, maxItems: 6, items: { type: 'string', minLength: 1, maxLength: 220 } },
    operations: {
      type: 'array', minItems: 1, maxItems: 4,
      items: {
        type: 'object', additionalProperties: false,
        required: ['actionType', 'targetRef'],
        properties: {
          actionType: { type: 'string', enum: ['explore', 'expand', 'develop', 'conquer', 'research', 'refit'] },
          targetRef: { type: 'string', maxLength: 160 },
        },
      },
    },
    decisionSummary: { type: 'string', minLength: 1, maxLength: 500 },
    evidenceFactIds: { type: 'array', maxItems: 16, items: { type: 'string', maxLength: 120 } },
  },
} as const

const chronicleJsonSchema = {
  type: 'object', additionalProperties: false,
  required: ['title', 'paragraphs'],
  properties: {
    title: { type: 'string', minLength: 1, maxLength: 120 },
    paragraphs: {
      type: 'array', minItems: 5, maxItems: 8,
      items: {
        type: 'object', additionalProperties: false,
        required: ['text', 'eventIds'],
        properties: {
          text: { type: 'string', minLength: 1, maxLength: 1200 },
          eventIds: { type: 'array', minItems: 1, maxItems: 64, items: { type: 'string', minLength: 1, maxLength: 120 } },
        },
      },
    },
  },
} as const

const opponentDirectiveJsonSchema = {
  type: 'object', additionalProperties: false,
  required: ['posture', 'decisionSummary', 'publicMessage'],
  properties: {
    posture: { type: 'string', enum: ['translate', 'contest', 'escalate'] },
    decisionSummary: { type: 'string', minLength: 1, maxLength: 500 },
    publicMessage: { type: 'string', minLength: 1, maxLength: 360 },
  },
} as const

const clusterResourcesSchema = z.object({
  energy: z.number().int().nonnegative(),
  materials: z.number().int().nonnegative(),
  knowledge: z.number().int().nonnegative(),
  influence: z.number().int().nonnegative(),
})
const clusterStateSchema = z.object({
  schemaVersion: z.literal(1),
  seed: z.number().int().nonnegative(),
  difficulty: z.enum(['origin', 'frontier', 'abyss']),
  resources: clusterResourcesSchema,
  fleetPower: z.number().int().nonnegative(),
  technology: z.object({
    schemaVersion: z.literal(1),
    doctrine: z.enum(['biological', 'psionic', 'mechanical']),
    researchedIds: z.array(z.string().min(1).max(120)).max(40),
  }).optional(),
  fleetComposition: z.object({
    assault: z.number().int().min(0).max(12),
    guard: z.number().int().min(0).max(12),
    disruptor: z.number().int().min(0).max(12),
  }).refine((fleet) => fleet.assault + fleet.guard + fleet.disruptor === 12, 'fleet composition must contain twelve formations').optional(),
  systems: z.record(z.string().min(1).max(80), z.object({
    id: z.string().min(1).max(80),
    owner: z.enum(['self', 'neutral', 'rival', 'unknown']),
    status: z.enum(['unknown', 'surveyed', 'outpost', 'colony', 'developed']),
    integrated: z.boolean(),
    specialization: z.enum(['energy', 'materials', 'knowledge', 'shipyard', 'heritage']).optional(),
    discoveredAtTick: z.number().int().nonnegative().optional(),
    integratedAtTick: z.number().int().nonnegative().optional(),
    surveyRoll: z.number().int().min(0).max(99),
  })).refine((systems) => Object.keys(systems).length <= 32, 'too many cluster systems'),
  commandCounts: z.object({ explore: z.number().int().nonnegative(), expand: z.number().int().nonnegative(), develop: z.number().int().nonnegative(), conquer: z.number().int().nonnegative() }),
  routeScores: z.object({ federation: z.number().int().nonnegative(), assimilation: z.number().int().nonnegative(), hegemony: z.number().int().nonnegative(), eradication: z.number().int().nonnegative() }),
  commandSequence: z.number().int().nonnegative(),
  stateHash: z.string().min(4).max(128),
})
const delegationContractSchema = z.object({
  layer: z.literal(4),
  requestedDurationSeconds: z.number().int().min(60).max(43_200),
  allowedActions: z.array(strategyActionSchema).min(1).max(6),
  allowIrreversible: z.boolean(),
  allowEradication: z.boolean(),
  reserve: clusterResourcesSchema,
  maxCommands: z.number().int().min(1).max(512),
  forbiddenTargetIds: z.array(z.string().min(1).max(80)).max(24),
})
const caretakerSessionSchema = z.object({
  campaignId: z.string().min(1).max(160),
  leaseVersion: z.number().int().positive(),
  brainId: z.string().min(1).max(160),
  tick: z.number().int().nonnegative(),
  state: clusterStateSchema,
  contract: delegationContractSchema,
})
const clusterCommandSchema = z.object({
  commandId: z.string().min(1).max(180),
  type: actionSchema,
  targetId: z.string().min(1).max(80),
  source: z.enum(['player', 'brain']),
  issuedAtTick: z.number().int().nonnegative(),
  specialization: z.enum(['energy', 'materials', 'knowledge', 'shipyard', 'heritage']).optional(),
  route: z.enum(['federation', 'assimilation', 'hegemony', 'eradication']).optional(),
})
const traitSchema = z.object({
  id: z.string().min(1).max(120),
  label: z.string().min(1).max(120),
  detail: z.string().min(1).max(500),
  tone: z.enum(['cyan', 'violet', 'gold', 'green', 'red']),
})
const pvpReplayBundleSchema = z.object({
  schemaVersion: z.literal(1),
  protocolVersion: z.literal(1),
  contentVersion: z.string().min(1).max(80),
  campaignId: z.string().min(1).max(160),
  layer: z.literal(4),
  civilizationName: z.string().min(1).max(120),
  inheritedTraits: z.array(traitSchema).max(12),
  doctrine: z.string().min(1).max(160),
  brainId: z.string().min(1).max(160),
  seed: z.number().int().nonnegative(),
  commands: z.array(clusterCommandSchema).max(512),
  finalStateHash: z.string().min(4).max(128),
  commandLogHash: z.string().min(4).max(128),
  brainDecisionLogHash: z.string().min(4).max(128),
})
const campaignArchiveSchema = z.object({
  campaignId: z.string().min(1).max(160),
  speciesName: z.string().min(1).max(120),
  finalStateHash: z.string().min(4).max(128),
  eventManifestHash: z.string().min(4).max(128),
  facts: z.array(chronicleFactSchema).min(1).max(512),
})

const app = Fastify({ logger: true, bodyLimit: 256 * 1024 })
const accountCookieName = 'star_abyss_session'
const accountSessionTtlMs = 1000 * 60 * 60 * 24 * 30

const accountRegisterSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(8).max(128),
  nickname: z.string().trim().min(1).max(18),
})
const accountLoginSchema = z.object({ email: z.string().trim().email().max(254), password: z.string().min(8).max(128) })
const accountSettingsSchema = z.object({ nickname: z.string().trim().min(1).max(18), bgmVolume: z.number().finite().min(0).max(1) })

async function mutateAuthority<T>(operation: (service: AuthorityService) => T) {
  return authorityStore.transact((snapshot) => {
    const service = new AuthorityService(authoritySigningSecret, snapshot)
    const value = operation(service)
    return { value, snapshot: service.exportSnapshot() }
  })
}

function issueAccountSession(reply: FastifyReply, account: PublicAccount) {
  const now = Date.now()
  const payload = Buffer.from(JSON.stringify({ sub: account.userId, iat: now, exp: now + accountSessionTtlMs })).toString('base64url')
  const signature = createHmac('sha256', authoritySigningSecret).update(payload).digest('base64url')
  reply.header('set-cookie', `${accountCookieName}=${payload}.${signature}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${Math.floor(accountSessionTtlMs / 1000)}${runtime.env === 'production' ? '; Secure' : ''}`)
}

async function authenticatedAccount(request: FastifyRequest) {
  const token = readCookie(request.headers.cookie, accountCookieName)
  if (!token) return null
  const [payload, signature] = token.split('.')
  if (!payload || !signature) return null
  const expected = createHmac('sha256', authoritySigningSecret).update(payload).digest('base64url')
  const expectedBuffer = Buffer.from(expected)
  const signatureBuffer = Buffer.from(signature)
  if (expectedBuffer.length !== signatureBuffer.length || !timingSafeEqual(expectedBuffer, signatureBuffer)) return null
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { sub?: unknown; exp?: unknown }
    if (typeof decoded.sub !== 'string' || typeof decoded.exp !== 'number' || decoded.exp <= Date.now()) return null
    return accountStore.findById(decoded.sub)
  } catch {
    return null
  }
}

function readCookie(header: string | undefined, name: string) {
  if (!header) return undefined
  return header.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${name}=`))?.slice(name.length + 1)
}

app.setErrorHandler((error, _request, reply) => {
  if (error instanceof AuthorityError) return reply.code(error.statusCode).send({ code: error.code, message: error.message })
  if (error instanceof AccountStoreError) return reply.code(error.code === 'email_taken' ? 409 : 401).send({ code: error.code })
  return reply.send(error)
})

app.get('/healthz', async () => ({
  ok: true,
  env: runtime.env,
  brainGatewayConfigured: Boolean(modelGatewayUrl || ark),
  brainProvider: modelGatewayUrl ? 'custom-gateway' : ark ? 'volcengine-ark' : 'local-fallback',
  imageGatewayConfigured: Boolean(assetLibrary.ready && (imageGatewayUrl || ark)),
  imageProvider: assetLibrary.ready && imageGatewayUrl ? 'custom-gateway+tos' : ark && assetLibrary.ready ? 'ark-seedream+tos' : 'local-fallback',
  objectStorage: assetLibrary.ready ? 'volcengine-tos' : 'not-configured',
  authorityStore: authorityStore.kind,
  accountStore: accountStore.kind,
  characterAssetStore: characterAssetStore.kind,
  productionSigningConfigured: runtime.signingReady,
  missingProductionRequirements: runtime.productionRequirements,
}))

app.post('/api/account/register', async (request, reply) => {
  const parsed = accountRegisterSchema.safeParse(request.body)
  if (!parsed.success) return reply.code(400).send({ code: 'invalid_registration', issues: parsed.error.issues })
  const account = await accountStore.register({ ...parsed.data, bgmVolume: .6 })
  issueAccountSession(reply, account)
  return reply.code(201).send(account)
})

app.post('/api/account/login', async (request, reply) => {
  const parsed = accountLoginSchema.safeParse(request.body)
  if (!parsed.success) return reply.code(400).send({ code: 'invalid_credentials' })
  const account = await accountStore.verify(parsed.data.email, parsed.data.password)
  issueAccountSession(reply, account)
  return account
})

app.post('/api/account/logout', async (_request, reply) => {
  reply.header('set-cookie', `${accountCookieName}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${runtime.env === 'production' ? '; Secure' : ''}`)
  return { ok: true }
})

app.get('/api/account/me', async (request, reply) => {
  const account = await authenticatedAccount(request)
  if (!account) return reply.code(401).send({ code: 'unauthorized' })
  return account
})

app.patch('/api/account/me', async (request, reply) => {
  const account = await authenticatedAccount(request)
  if (!account) return reply.code(401).send({ code: 'unauthorized' })
  const parsed = accountSettingsSchema.safeParse(request.body)
  if (!parsed.success) return reply.code(400).send({ code: 'invalid_settings', issues: parsed.error.issues })
  return accountStore.update(account.userId, parsed.data)
})

app.post('/api/brain/decide', async (request, reply) => {
  const parsed = observationSchema.safeParse(request.body)
  if (!parsed.success) return reply.code(400).send({ code: 'invalid_observation', issues: parsed.error.issues })

  const observation = parsed.data as BrainObservation
  const requestedAt = new Date().toISOString()
  const result = (modelGatewayUrl || ark)
    ? await requestGatewayDirective(observation).catch(() => ({ directive: fallbackDirective(observation), rejectionCodes: ['gateway_unavailable'] }))
    : { directive: fallbackDirective(observation), rejectionCodes: ['gateway_not_configured'] }
  const validation = validateDirective(observation, result.directive)

  const response: BrainDecisionResponse = {
    directive: validation.directive,
    audit: {
      schemaValid: validation.schemaValid,
      ruleValid: validation.ruleValid,
      rejectionCodes: [...result.rejectionCodes, ...validation.rejectionCodes],
      requestedAt,
      receivedAt: new Date().toISOString(),
    },
  }
  return response
})

app.post('/api/brain/chronicle', async (request, reply) => {
  const parsed = chronicleRequestSchema.safeParse(request.body)
  if (!parsed.success) return reply.code(400).send({ code: 'invalid_chronicle_facts', issues: parsed.error.issues })
  if (computeChronicleManifest(parsed.data.facts) !== parsed.data.eventManifestHash) {
    return reply.code(409).send({ code: 'chronicle_manifest_mismatch' })
  }

  const chronicleRequest = parsed.data as ChronicleRequest
  let response = fallbackChronicle(chronicleRequest)
  if (modelGatewayUrl || ark) {
    try {
      response = await requestGatewayChronicle(chronicleRequest)
    } catch (error) {
      request.log.warn({ error: error instanceof Error ? error.message : 'unknown_gateway_error' }, 'chronicle gateway fell back to deterministic narration')
    }
  }
  return validateChronicle(chronicleRequest, response)
})

app.post('/api/brain/opponent', async (request, reply) => {
  const parsed = opponentObservationSchema.safeParse(request.body)
  if (!parsed.success) return reply.code(400).send({ code: 'invalid_opponent_observation', issues: parsed.error.issues })
  const observation = parsed.data as GalaxyOpponentObservation
  const result = (modelGatewayUrl || ark)
    ? await requestGatewayOpponent(observation).catch(() => ({ directive: fallbackOpponentDirective(observation), rejectionCodes: ['gateway_unavailable'] }))
    : { directive: fallbackOpponentDirective(observation), rejectionCodes: ['gateway_not_configured'] }
  const permitted = new Set(observation.allowedPostures)
  const ruleValid = result.directive.observationHash === observation.observationHash && permitted.has(result.directive.posture)
  const directive = ruleValid ? result.directive : fallbackOpponentDirective(observation)
  const response: GalaxyOpponentDecisionResponse = {
    directive,
    audit: {
      schemaValid: true,
      ruleValid,
      rejectionCodes: [...result.rejectionCodes, ...(ruleValid ? [] : ['opponent_directive_rejected'])],
    },
  }
  return response
})

app.get('/api/image/character', async (request, reply) => {
  const account = await authenticatedAccount(request)
  if (!account) return reply.code(401).send({ code: 'account_required' })
  const query = z.object({ blueprintId: z.string().min(1).max(160) }).safeParse(request.query)
  if (!query.success) return reply.code(400).send({ code: 'invalid_character_blueprint' })
  const generation = await characterAssetStore.findReady(account.userId, query.data.blueprintId, CHARACTER_SPRITE_PROMPT_VERSION)
  return { asset: generation?.asset ?? null, generation: generation ? publicGeneration(generation) : null }
})

app.post('/api/image/character', async (request, reply) => {
  const account = await authenticatedAccount(request)
  if (!account) return reply.code(401).send({ code: 'account_required' })
  const parsed = characterRequestSchema.safeParse(request.body)
  if (!parsed.success) return reply.code(400).send({ code: 'invalid_character_blueprint', issues: parsed.error.issues })
  const prepared = prepareCharacterGenerationRequest(parsed.data as CharacterGenerationRequest)
  if (!prepared) return reply.code(409).send({ code: 'character_blueprint_mismatch' })

  const existing = await characterAssetStore.findReady(account.userId, prepared.request.blueprintId, prepared.prompt.version)
  if (existing?.asset) return {
    asset: existing.asset,
    audit: { schemaValid: true, providerConfigured: true, rejectionCodes: [], reused: true, generationId: existing.generationId },
  } satisfies CharacterGenerationResponse

  if (!assetLibrary.ready || (!imageGatewayUrl && !ark)) {
    return fallbackCharacterAsset(prepared.request, [assetLibrary.ready ? 'image_gateway_not_configured' : 'object_storage_not_configured'])
  }

  const provider = imageGatewayUrl ? 'image-gateway' as const : 'ark-seedream' as const
  const generation = await characterAssetStore.create({
    userId: account.userId,
    campaignId: prepared.request.campaignId,
    blueprintId: prepared.request.blueprintId,
    blueprintChecksum: prepared.request.checksum,
    promptVersion: prepared.prompt.version,
    promptHash: prepared.prompt.hash,
    promptText: prepared.prompt.prompt,
    provider,
  })
  try {
    const generated = await requestGatewayCharacter(prepared.request, prepared.prompt.prompt, prepared.prompt.hash)
    const asset = {
      ...generated.asset,
      promptVersion: prepared.prompt.version,
      generationId: generation.generationId,
      createdAt: generation.createdAt,
    }
    await characterAssetStore.complete(generation.generationId, asset)
    return {
      asset,
      audit: { schemaValid: true, providerConfigured: true, rejectionCodes: [], generationId: generation.generationId },
    } satisfies CharacterGenerationResponse
  } catch (error) {
    await characterAssetStore.fail(generation.generationId, characterGenerationErrorCode(error))
    return fallbackCharacterAsset(prepared.request, ['image_gateway_unavailable'])
  }
})

app.post('/api/authority/caretaker-sessions', async (request, reply) => {
  const parsed = caretakerSessionSchema.safeParse(request.body)
  if (!parsed.success) return reply.code(400).send({ code: 'invalid_delegation_contract', issues: parsed.error.issues })
  const input = parsed.data
  const observation = caretakerObservation(input.campaignId, input.brainId, input.tick, input.state as ClusterCampaignState, input.contract.allowedActions)
  const planned = (modelGatewayUrl || ark)
    ? await requestGatewayDirective(observation).catch(() => ({ directive: fallbackDirective(observation), rejectionCodes: ['gateway_unavailable'] }))
    : { directive: fallbackDirective(observation), rejectionCodes: ['gateway_not_configured'] }
  const validated = validateDirective(observation, planned.directive)
  const session = await mutateAuthority((authority) => authority.createCaretakerSession({ ...input, state: input.state as ClusterCampaignState, directive: validated.directive }))
  return reply.code(201).send({ session, audit: { rejectionCodes: [...planned.rejectionCodes, ...validated.rejectionCodes] } })
})

app.get<{ Params: { sessionId: string } }>('/api/authority/caretaker-sessions/:sessionId', async (request) => {
  return mutateAuthority((authority) => authority.advanceCaretakerSession(request.params.sessionId))
})

app.post<{ Params: { sessionId: string } }>('/api/authority/caretaker-sessions/:sessionId/handoff', async (request) => {
  return mutateAuthority((authority) => authority.releaseCaretakerSession(request.params.sessionId))
})

app.post('/api/authority/archives', async (request, reply) => {
  const parsed = campaignArchiveSchema.safeParse(request.body)
  if (!parsed.success) return reply.code(400).send({ code: 'invalid_campaign_archive', issues: parsed.error.issues })
  return reply.code(201).send(await mutateAuthority((authority) => authority.sealArchive(parsed.data)))
})

app.get<{ Params: { archiveId: string } }>('/api/authority/archives/:archiveId', async (request) => {
  return mutateAuthority((authority) => authority.getArchive(request.params.archiveId))
})

app.post('/api/authority/pvp/bundles/validate', async (request, reply) => {
  const parsed = pvpReplayBundleSchema.safeParse(request.body)
  if (!parsed.success) return reply.code(400).send({ code: 'invalid_pvp_bundle', issues: parsed.error.issues })
  return reply.code(201).send(await mutateAuthority((authority) => authority.validatePvpBundle(parsed.data)))
})

app.get<{ Params: { validationId: string } }>('/api/authority/pvp/bundles/:validationId', async (request) => {
  return mutateAuthority((authority) => authority.getValidatedPvpBundle(request.params.validationId))
})

app.get('/api/assets', async (request) => {
  const query = z.object({ limit: z.coerce.number().int().min(1).max(200).default(40) }).parse(request.query)
  const assets = await authorityStore.listAssets(query.limit)
  // Generated player characters are retrieved through the account-scoped character endpoint;
  // this generic catalogue remains limited to shared game-production assets.
  return { assets: assets.filter((asset) => asset.kind !== 'character-sheet' && asset.kind !== 'character-portrait' && asset.kind !== 'motion-frame') }
})

async function requestGatewayDirective(observation: BrainObservation) {
  if (ark && !modelGatewayUrl) {
    const candidate = gatewayDirectiveSchema.parse(await ark.structuredJson({
      name: 'star_abyss_strategic_directive',
      schema: strategicDirectiveJsonSchema,
      system: '你是实时 4X 文明游戏《Star Abyss》的战略顾问。priorities 和 decisionSummary 必须只使用简体中文；不得输出英文句子或英语标题。你只能依据可见信息摘要提出短小、可审计的计划。每个 targetRef 必须逐字匹配 legalTargets 中该 actionType 的大小写敏感 ID。不得虚构星系、资源、事件 ID 或权限。确定性规则引擎会校验每个操作。',
      user: { task: 'star-abyss-strategic-directive', promptVersion, observation },
      maxTokens: 360,
    }))
    return { directive: hydrateGatewayDirective(observation, candidate), rejectionCodes: [] }
  }
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 8_000)
  try {
    const response = await fetch(modelGatewayUrl!, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(modelGatewayToken ? { authorization: `Bearer ${modelGatewayToken}` } : {}),
      },
      body: JSON.stringify({
        task: 'star-abyss-strategic-directive',
        promptVersion,
        responseSchema: 'StrategicDirectiveCandidate/v1',
        observation,
      }),
      signal: controller.signal,
    })
    if (!response.ok) throw new Error(`model gateway returned ${response.status}`)
    const payload = await response.json() as { directive?: unknown }
    const directive = gatewayDirectiveSchema.parse(payload.directive ?? payload)
    return { directive: hydrateGatewayDirective(observation, directive), rejectionCodes: [] }
  } finally {
    clearTimeout(timeout)
  }
}

async function requestGatewayChronicle(request: ChronicleRequest): Promise<ChronicleResponse> {
  // Long campaigns contain hundreds of hashed event ids. Asking a language
  // model to copy those opaque strings verbatim creates avoidable grounding
  // failures, even when the prose itself is factual. The model therefore sees
  // the complete sealed transcript through short references, which are mapped
  // back to the real ids before the authority validator accepts the story.
  const referenced = referenceChronicleFacts(request)
  if (ark && !modelGatewayUrl) {
    const candidate = gatewayChronicleSchema.parse(await ark.structuredJson({
      name: 'star_abyss_chronicle',
      schema: chronicleJsonSchema,
      system: '你要用简体中文写一部精炼而连贯的五层文明创世史。至少五段，依次覆盖生物、部落、母星、星团、星系；按事件中的 epochYear（纪元年）保持时间推进。每段必须原样引用 1 至 20 个具有代表性的短 eventId（例如 E001）。完整事实年表会由客户端逐条附在故事之后，因此不得虚构、遗漏层级、编造事件编号、人物、地点、数字或隐藏动机；唯一事实边界是密封事件列表。',
      user: { task: 'star-abyss-chronicle', promptVersion: 'chronicle-v2-short-refs', campaign: referenced.request },
      maxTokens: 1800,
      temperature: 0.55,
    }))
    return hydrateChronicleReferences(candidate, referenced.eventIdByRef)
  }
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 8_000)
  try {
    const response = await fetch(modelGatewayUrl!, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(modelGatewayToken ? { authorization: `Bearer ${modelGatewayToken}` } : {}),
      },
      body: JSON.stringify({
        task: 'star-abyss-chronicle',
        promptVersion: 'chronicle-v2-short-refs',
        responseSchema: 'ChronicleCandidate/v1',
        campaign: referenced.request,
      }),
      signal: controller.signal,
    })
    if (!response.ok) throw new Error(`model gateway returned ${response.status}`)
    const payload = await response.json() as { chronicle?: unknown }
    const candidate = gatewayChronicleSchema.parse(payload.chronicle ?? payload)
    return hydrateChronicleReferences(candidate, referenced.eventIdByRef)
  } finally {
    clearTimeout(timeout)
  }
}

function referenceChronicleFacts(request: ChronicleRequest) {
  const eventIdByRef = new Map<string, string>()
  const facts = request.facts.map((fact, index) => {
    const reference = `E${String(index + 1).padStart(3, '0')}`
    eventIdByRef.set(reference, fact.eventId)
    return { ...fact, eventId: reference }
  })
  return { request: { ...request, facts }, eventIdByRef }
}

function hydrateChronicleReferences(candidate: z.infer<typeof gatewayChronicleSchema>, eventIdByRef: Map<string, string>): ChronicleResponse {
  return {
    source: 'model-gateway',
    title: candidate.title,
    paragraphs: candidate.paragraphs.map((paragraph) => ({
      text: paragraph.text,
      eventIds: paragraph.eventIds.flatMap((reference) => {
        const eventId = eventIdByRef.get(reference)
        return eventId ? [eventId] : []
      }),
    })),
  }
}

async function requestGatewayOpponent(observation: GalaxyOpponentObservation) {
  if (ark && !modelGatewayUrl) {
    const candidate = gatewayOpponentSchema.parse(await ark.structuredJson({
      name: 'star_abyss_opponent_directive',
      schema: opponentDirectiveJsonSchema,
      system: '你是 4X 游戏中的异源文明大脑。decisionSummary 和 publicMessage 必须只使用简体中文；不得输出英文句子。只能从 allowedPostures 选择姿态，并依据所提供的公开文明自传写简短声明。不得泄露隐藏推理，不得虚构历史。',
      user: { task: 'star-abyss-opponent-brain', promptVersion: 'opponent-brain-v1', observation },
      maxTokens: 320,
      temperature: 0.45,
    }))
    const directive: GalaxyOpponentDirective = {
      directiveId: `ark-${observation.requestId}`,
      requestId: observation.requestId,
      brainId: observation.brainId,
      source: 'model-gateway',
      observationHash: observation.observationHash,
      ...candidate,
    }
    return { directive, rejectionCodes: [] as string[] }
  }
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 8_000)
  try {
    const response = await fetch(modelGatewayUrl!, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(modelGatewayToken ? { authorization: `Bearer ${modelGatewayToken}` } : {}),
      },
      body: JSON.stringify({
        task: 'star-abyss-opponent-brain',
        promptVersion: 'opponent-brain-v1',
        responseSchema: 'GalaxyOpponentDirectiveCandidate/v1',
        observation,
      }),
      signal: controller.signal,
    })
    if (!response.ok) throw new Error(`model gateway returned ${response.status}`)
    const payload = await response.json() as { directive?: unknown }
    const candidate = gatewayOpponentSchema.parse(payload.directive ?? payload)
    const directive: GalaxyOpponentDirective = {
      directiveId: `gateway-${observation.requestId}`,
      requestId: observation.requestId,
      brainId: observation.brainId,
      source: 'model-gateway',
      observationHash: observation.observationHash,
      ...candidate,
    }
    return { directive, rejectionCodes: [] as string[] }
  } finally {
    clearTimeout(timeout)
  }
}

async function requestGatewayCharacter(request: CharacterGenerationRequest, prompt: string, promptHash: string): Promise<CharacterGenerationResponse> {
  if (ark && !imageGatewayUrl && assetLibrary.ready) {
    const generated = await ark.generateImage({
      seed: request.identitySeed,
      prompt,
    })
    const rawSheet = 'url' in generated ? await fetchGeneratedImage(generated.url) : { bytes: generated.bytes, contentType: 'image/png' }
    const sheet = await assetLibrary.storeBuffer({
      bytes: rawSheet.bytes,
      kind: 'character-sheet',
      contentType: rawSheet.contentType,
      source: 'ark-seedream',
      blueprintId: request.blueprintId,
      tags: [request.speciesName, '2d', 'sprite-sheet', ...request.requestedMotions],
      metadata: { seed: request.identitySeed, model: runtime.ark?.imageModel ?? 'ark', promptVersion: request.promptVersion, promptHash },
    })
    const frames = await assetLibrary.splitAnimationSheet({ sheet: rawSheet.bytes, motions: request.requestedMotions, blueprintId: request.blueprintId, parentAssetId: sheet.assetId, tags: [request.speciesName, '2d', 'action-frame'] })
    return {
      asset: {
        schemaVersion: 1,
        assetId: sheet.assetId,
        blueprintId: request.blueprintId,
        source: 'ark-seedream',
        portraitUrl: frames[0]?.publicUrl ?? sheet.publicUrl,
        spriteSheetUrl: sheet.publicUrl,
        spriteSheetGrid: '5x5',
        frameUrls: frames.map((frame) => frame.publicUrl),
        motions: request.requestedMotions,
        promptHash,
        providerRequestId: generated.providerRequestId,
      },
      audit: { schemaValid: true, providerConfigured: true, rejectionCodes: [] },
    }
  }
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 90_000)
  try {
    const response = await fetch(imageGatewayUrl!, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(imageGatewayToken ? { authorization: `Bearer ${imageGatewayToken}` } : {}),
      },
      body: JSON.stringify({
        task: 'star-abyss-character-sheet',
        promptVersion: request.promptVersion,
        responseSchema: 'CharacterAssetCandidate/v1',
        constraints: {
          style: 'stylized 2D game character IP, transparent or simple dark background',
          identityConsistency: true,
          spriteSheetGrid: '5x5',
          spriteMotions: request.requestedMotions,
          gameplayAuthority: 'visual-only',
        },
        blueprint: request,
        prompt,
      }),
      signal: controller.signal,
    })
    if (!response.ok) throw new Error(`image gateway returned ${response.status}`)
    const payload = await response.json() as { asset?: unknown }
    const candidate = gatewayCharacterSchema.parse(payload.asset ?? payload)
    const sheet = await assetLibrary.ingestRemoteImage({
      originUrl: candidate.spriteSheetUrl,
      kind: 'character-sheet',
      source: 'image-gateway',
      blueprintId: request.blueprintId,
      tags: [request.speciesName, '2d', 'sprite-sheet', ...request.requestedMotions],
      metadata: { promptVersion: request.promptVersion, promptHash, gatewayAssetId: candidate.assetId },
    })
    const frames = await Promise.all(candidate.frameUrls.map((originUrl, index) => assetLibrary.ingestRemoteImage({
      originUrl,
      kind: 'motion-frame',
      source: 'image-gateway',
      blueprintId: request.blueprintId,
      parentAssetId: sheet.assetId,
      tags: [request.speciesName, '2d', 'action-frame', request.requestedMotions[Math.floor(index / 5)] ?? 'unknown', `frame-${index % 5 + 1}`],
      metadata: { promptVersion: request.promptVersion, promptHash, sourceSheet: sheet.assetId, frame: index },
    })))
    const portrait = await assetLibrary.ingestRemoteImage({
      originUrl: candidate.portraitUrl,
      kind: 'character-portrait',
      source: 'image-gateway',
      blueprintId: request.blueprintId,
      parentAssetId: sheet.assetId,
      tags: [request.speciesName, '2d', 'character-portrait'],
      metadata: { promptVersion: request.promptVersion, promptHash, gatewayAssetId: candidate.assetId },
    })
    return {
      asset: {
        schemaVersion: 1,
        assetId: sheet.assetId,
        blueprintId: request.blueprintId,
        source: 'image-gateway',
        promptHash,
        portraitUrl: portrait.publicUrl,
        spriteSheetUrl: sheet.publicUrl,
        spriteSheetGrid: '5x5',
        frameUrls: frames.map((frame) => frame.publicUrl),
        motions: candidate.motions.length ? candidate.motions : request.requestedMotions,
        providerRequestId: candidate.providerRequestId,
      },
      audit: { schemaValid: true, providerConfigured: true, rejectionCodes: [] },
    }
  } finally {
    clearTimeout(timeout)
  }
}

async function fetchGeneratedImage(url: string) {
  if (!url.startsWith('https://')) throw new Error('ark_image_url_invalid')
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), runtime.objectStorage?.readTimeoutMs ?? 120_000)
  try {
    const response = await fetch(url, { signal: controller.signal, redirect: 'error' })
    if (!response.ok) throw new Error(`ark_image_download_${response.status}`)
    const contentType = response.headers.get('content-type') ?? ''
    if (!contentType.startsWith('image/')) throw new Error('ark_image_not_image')
    return { bytes: Buffer.from(await response.arrayBuffer()), contentType: contentType.split(';')[0] || 'image/png' }
  } finally {
    clearTimeout(timeout)
  }
}

function prepareCharacterGenerationRequest(request: CharacterGenerationRequest) {
  const choiceById = new Map(componentGroups.flatMap((group) => group.choices.map((choice) => [choice.id, choice])))
  const choices = request.componentIds.map((id) => choiceById.get(id))
  if (choices.some((choice) => !choice)) return null
  const resolved = choices as (typeof componentGroups)[number]['choices'][number][]
  if (new Set(resolved.map((choice) => choice.slot)).size !== componentGroups.length) return null
  const blueprint = compileSpeciesBlueprint(resolved)
  if (
    blueprint.blueprintId !== request.blueprintId
    || blueprint.checksum !== request.checksum
    || blueprint.identitySeed !== request.identitySeed
    || blueprint.speciesName !== request.speciesName
    || blueprint.visualPrompt !== request.visualPrompt
  ) return null
  const prompt = buildCharacterSpritePrompt(blueprint)
  return {
    request: {
      ...request,
      componentIds: blueprint.componentIds,
      visualPrompt: blueprint.visualPrompt,
    },
    prompt,
  }
}

function publicGeneration(generation: CharacterGenerationRecord) {
  return {
    generationId: generation.generationId,
    status: generation.status,
    provider: generation.provider,
    promptVersion: generation.promptVersion,
    promptHash: generation.promptHash,
    createdAt: generation.createdAt,
    updatedAt: generation.updatedAt,
  }
}

function characterGenerationErrorCode(error: unknown) {
  return error instanceof Error ? error.message.slice(0, 120) : 'image_generation_failed'
}

function caretakerObservation(campaignId: string, brainId: string, tick: number, state: ClusterCampaignState, allowedActionTypes: BrainObservation['allowedActionTypes']): BrainObservation {
  const worldTargets = listLegalClusterTargets(state)
  const technology = state.technology ?? { schemaVersion: 1 as const, doctrine: 'biological' as const, researchedIds: [] }
  const research = technologyNodes.filter((node) => technologyAvailability(node, technology, state) === 'available' && canAffordTechnology(state.resources, node)).map((node) => node.id)
  const fleetComposition = migrateFleetComposition(state.fleetComposition)
  const hostileVisible = Object.values(state.systems).some((system) => system.status !== 'unknown' && system.owner === 'rival')
  const refit = hostileVisible ? (['assault', 'guard', 'disruptor'] as const).filter((archetype) => fleetComposition[archetype] < 5) : []
  const legalTargets = { ...worldTargets, research, refit: [...refit] }
  const progress = getClusterProgress(state)
  const knownSystems = Object.values(state.systems).filter((system) => system.status !== 'unknown').map((system) => system.id)
  const hostileSystems = Object.values(state.systems).filter((system) => system.owner === 'rival').map((system) => system.id)
  const observationHash = compactHash(JSON.stringify({ tick, stateHash: state.stateHash, allowedActionTypes, knownSystems, hostileSystems, legalTargets }))
  return {
    requestId: `caretaker-${campaignId}-${tick}-${observationHash}`,
    campaignId,
    brainId,
    layer: 4,
    tick,
    observationHash,
    visibleWorldDigest: { knownSystems, hostileSystems, legalTargets },
    ownedStateDigest: { ...state.resources, fleetPower: state.fleetPower, integratedLineages: progress.integratedLineages, researchedTechnologyIds: technology.researchedIds, fleetComposition },
    recentEventIds: [],
    relevantHistoryFactIds: [],
    authority: 'caretaker',
    allowedActionTypes,
    maxDirectiveHorizonTicks: 43_200,
  }
}

function fallbackDirective(observation: BrainObservation): StrategicDirective {
  const targets = observation.visibleWorldDigest.legalTargets
  const permitted = new Set(observation.allowedActionTypes)
  const preference: BrainObservation['allowedActionTypes'] = observation.ownedStateDigest.integratedLineages < 3
    ? ['research', 'conquer', 'develop', 'expand', 'explore', 'refit'] : ['research', 'develop', 'expand', 'explore', 'refit', 'conquer']
  const action = preference.find((candidate) => permitted.has(candidate) && Boolean(targets[candidate]?.length))
    ?? observation.allowedActionTypes[0]
  const priority = action === 'research' ? '把知识库存转化为场景科技优势' : action === 'refit' ? '依据已知敌情调整舰队编成' : action === 'develop' ? '补强专业化节点产能' : action === 'expand' ? '把已勘探星域接入物流网' : action === 'conquer' ? '整合已接触的同源分支' : '揭开相邻战争迷雾'
  return {
    directiveId: `fallback-${observation.requestId}`,
    requestId: observation.requestId,
    brainId: observation.brainId,
    promptVersion,
    modelAlias: 'deterministic-local-brain',
    source: 'local-fallback',
    observationHash: observation.observationHash,
    validFromTick: observation.tick,
    validUntilTick: observation.tick + Math.min(observation.maxDirectiveHorizonTicks, 600),
    priorities: [priority, '保持资源冗余'],
    operations: [{ operationId: `fallback-operation-${observation.tick}`, actionType: action, targetRef: targets[action]?.[0], params: { riskTolerance: 0.25 } }],
    decisionSummary: '模型网关未配置；统一大脑正在执行可审计的低风险规则计划。',
    evidenceFactIds: observation.recentEventIds,
  }
}

function fallbackOpponentDirective(observation: GalaxyOpponentObservation): GalaxyOpponentDirective {
  const affinity = observation.idealAffinity[observation.playerIdeal]
  const posture = affinity >= 65 ? 'translate' : observation.riskProfile >= 70 || observation.triggeringAction === 'campaign' ? 'escalate' : 'contest'
  const action = posture === 'translate' ? '尝试把你的理念翻译进自己的制度' : posture === 'contest' ? '拒绝让你的版本成为唯一历史' : '调动全部风险预算升级对抗'
  return {
    directiveId: `fallback-${observation.requestId}`,
    requestId: observation.requestId,
    brainId: observation.brainId,
    source: 'local-fallback',
    observationHash: observation.observationHash,
    posture,
    decisionSummary: `依据理念亲和 ${affinity} 与风险偏好 ${observation.riskProfile} 选择${posture}。`,
    publicMessage: `“我们读过你们的来路，也知道这不是宇宙唯一的来路。”${observation.civilizationName}${action}。`,
  }
}

function fallbackCharacterAsset(request: CharacterGenerationRequest, rejectionCodes: string[]): CharacterGenerationResponse {
  return {
    asset: {
      schemaVersion: 1,
      assetId: `local-${request.blueprintId}`,
      blueprintId: request.blueprintId,
      source: 'local-fallback',
      portraitUrl: '/assets/glassborne.webp',
      frameUrls: [],
      motions: [],
      promptHash: request.checksum,
    },
    audit: { schemaValid: true, providerConfigured: false, rejectionCodes },
  }
}

function hydrateGatewayDirective(observation: BrainObservation, candidate: z.infer<typeof gatewayDirectiveSchema>): StrategicDirective {
  return {
    directiveId: candidate.directiveId ?? `gateway-${observation.requestId}`,
    requestId: observation.requestId,
    brainId: observation.brainId,
    promptVersion,
    modelAlias: modelGatewayUrl ? 'configured-model-gateway' : runtime.ark?.llmModel ?? 'configured-model-gateway',
    source: 'model-gateway',
    observationHash: observation.observationHash,
    validFromTick: observation.tick,
    validUntilTick: observation.tick + Math.min(observation.maxDirectiveHorizonTicks, 900),
    priorities: candidate.priorities,
    operations: candidate.operations.map((operation, index) => ({ ...operation, operationId: operation.operationId ?? `gateway-operation-${index}` })),
    decisionSummary: candidate.decisionSummary,
    evidenceFactIds: candidate.evidenceFactIds,
  }
}

function validateDirective(observation: BrainObservation, directive: StrategicDirective) {
  const rejectionCodes: string[] = []
  const permitted = new Set(observation.allowedActionTypes)
  const operations = directive.operations.filter((operation) => {
    if (!permitted.has(operation.actionType)) {
      rejectionCodes.push(`action_not_allowed:${operation.actionType}`)
      return false
    }
    return true
  })
  const ruleValid = directive.observationHash === observation.observationHash && operations.length > 0
  if (directive.observationHash !== observation.observationHash) rejectionCodes.push('observation_hash_mismatch')
  if (operations.length === 0) rejectionCodes.push('no_valid_operations')
  return {
    schemaValid: true,
    ruleValid,
    rejectionCodes,
    directive: { ...directive, operations: operations.length ? operations : fallbackDirective(observation).operations },
  }
}

function fallbackChronicle(request: ChronicleRequest): ChronicleResponse {
  const first = request.facts.find((fact) => fact.layer === 1)
  const tribe = request.facts.find((fact) => fact.layer === 2)
  const homeworld = request.facts.find((fact) => fact.layer === 3)
  const cluster = request.facts.find((fact) => fact.layer === 4 && fact.title.includes('星团归一')) ?? request.facts.find((fact) => fact.layer === 4)
  const ending = request.facts.filter((fact) => fact.layer === 5)
  const defaultAnchor = request.facts[0].eventId
  return {
    source: 'local-fallback',
    title: `《${request.speciesName || '无名文明'}创世史》`,
    paragraphs: [
      { text: `最初，${request.speciesName || '无名生命'}以“${first?.title ?? '构型锁定'}”回答了世界。它们第一次把抽象构型变成可以繁衍的身体，也把代价一同写入血脉。`, eventIds: [first?.eventId ?? defaultAnchor] },
      { text: `后来，${tribe?.title ?? '共同节律'}让孤立的个体拥有了共同的时间。它们选择${request.doctrine || '尚未命名的飞升范式'}，并把母星的重力改写成向外的愿望。`, eventIds: [tribe?.eventId ?? defaultAnchor] },
      { text: `${homeworld?.title ?? '挣脱重力'}之后，母星不再是世界的全部，而成为文明持续供能的第一个遗产节点。`, eventIds: [homeworld?.eventId ?? defaultAnchor] },
      { text: `当${cluster?.title ?? '星团归一'}发生时，旧日疆域缩成一点蓝白色的光；${request.inheritedTraitLabels.join('、') || '那些传承'}从此成为更大尺度的证据。`, eventIds: [cluster?.eventId ?? defaultAnchor] },
      { text: `最终，“${request.finalIdeal || '未命名理念'}”铺满星系。终态 ${request.finalStateHash.toUpperCase()} 与事件档案 ${request.eventManifestHash.toUpperCase()} 证明：这不是事后杜撰的神话，而是一部能够回放的文明自传。`, eventIds: ending.length ? ending.map((fact) => fact.eventId) : [defaultAnchor] },
    ],
  }
}

function validateChronicle(request: ChronicleRequest, candidate: ChronicleResponse): ChronicleResponse {
  const permittedFacts = new Set(request.facts.map((fact) => fact.eventId))
  const isGrounded = candidate.paragraphs.every((paragraph) =>
    paragraph.eventIds.length > 0 && paragraph.eventIds.every((eventId) => permittedFacts.has(eventId)),
  )
  // Gateway prose is accepted only when every paragraph cites at least one
  // sealed event and every citation is from the supplied campaign transcript.
  return isGrounded ? candidate : fallbackChronicle(request)
}

function computeChronicleManifest(facts: ChronicleRequest['facts']) {
  return compactHash(JSON.stringify(facts.map((fact) => ({
    eventId: fact.eventId,
    sequence: fact.sequence,
    layer: fact.layer,
    title: fact.title,
    detail: fact.detail,
    epochYear: fact.epochYear,
    tick: fact.tick,
  }))))
}

function compactHash(input: string) {
  let hash = 2166136261
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(36)
}

await authorityStore.initialize()
await accountStore.initialize()
await characterAssetStore.initialize()
app.addHook('onClose', async () => { await Promise.all([authorityStore.close(), accountStore.close(), characterAssetStore.close()]) })
await app.listen({ port, host: '0.0.0.0' })
