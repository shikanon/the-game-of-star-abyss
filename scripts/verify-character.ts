import assert from 'node:assert/strict'
import { componentGroups } from '../src/game/data'
import { compileSpeciesBlueprint } from '../src/game/species'
import { buildCharacterGenerationRequest, migrateCharacterAsset } from '../src/image/client'
import { buildCharacterSpritePrompt, CHARACTER_SPRITE_PROMPT_VERSION } from '../src/image/prompt'
import type { CharacterAsset } from '../src/game/types'
import { createCharacterAssetStore } from '../server/characterAssetStore'

const blueprint = compileSpeciesBlueprint(componentGroups.map((group) => group.choices[0]))
const request = buildCharacterGenerationRequest(blueprint)
assert.equal(request.blueprintId, blueprint.blueprintId)
assert.equal(request.visualPrompt, blueprint.visualPrompt)
assert.deepEqual(request.componentIds, blueprint.componentIds)
assert.equal(request.promptVersion, CHARACTER_SPRITE_PROMPT_VERSION)
assert.deepEqual(request.requestedMotions, ['idle', 'attack', 'hurt', 'death', 'victory'])
const prompt = buildCharacterSpritePrompt(blueprint)
assert.equal(prompt.version, CHARACTER_SPRITE_PROMPT_VERSION)
assert.match(prompt.prompt, new RegExp(blueprint.speciesName))

const asset: CharacterAsset = {
  schemaVersion: 1,
  assetId: 'generated-test-asset',
  blueprintId: blueprint.blueprintId,
  source: 'image-gateway',
  portraitUrl: 'https://assets.example.test/portrait.webp',
  spriteSheetUrl: 'https://assets.example.test/sheet.webp',
  spriteSheetGrid: '5x5',
  frameUrls: Array.from({ length: 30 }, (_, index) => `https://assets.example.test/frame-${index}.webp`),
  motions: ['idle', 'attack', 'hurt', 'death', 'victory'],
  promptHash: blueprint.checksum,
  promptVersion: CHARACTER_SPRITE_PROMPT_VERSION,
  generationId: 'char-test-generation',
}
const migrated = migrateCharacterAsset(asset, blueprint)
assert.equal(migrated?.frameUrls.length, 25, 'persisted action frames must stay within the runtime bound')
assert.equal(migrated?.spriteSheetGrid, '5x5', '5×5 sheets must survive save migration')
assert.equal(migrateCharacterAsset(asset, { ...blueprint, blueprintId: 'different-blueprint' }), null, 'visual assets cannot cross blueprint identities')
assert.equal(migrateCharacterAsset(null, blueprint), null)

const assetStore = createCharacterAssetStore()
await assetStore.initialize()
const generation = await assetStore.create({
  userId: 'usr-character-test',
  campaignId: 'campaign-character-test',
  blueprintId: blueprint.blueprintId,
  blueprintChecksum: blueprint.checksum,
  promptVersion: prompt.version,
  promptHash: prompt.hash,
  promptText: prompt.prompt,
  provider: 'ark-seedream',
})
assert.equal(generation.status, 'generating')
const stored = await assetStore.complete(generation.generationId, { ...asset, generationId: generation.generationId, promptHash: prompt.hash })
assert.equal(stored.status, 'ready')
assert.equal((await assetStore.findReady('usr-character-test', blueprint.blueprintId, prompt.version))?.asset?.generationId, generation.generationId)
assert.equal(await assetStore.findReady('usr-other-user', blueprint.blueprintId, prompt.version), null, 'generated assets must stay scoped to their account')
await assetStore.close()

process.stdout.write(`character generation contract verified: ${blueprint.blueprintId}, ${request.requestedMotions.length} motions, persisted generation ${generation.generationId}\n`)
