import type { CharacterAsset, SpeciesBlueprint } from '../game/types'
import type { CharacterGenerationRequest, CharacterGenerationResponse } from './protocol'
import { buildCharacterSpritePrompt } from './prompt'

export function buildCharacterGenerationRequest(blueprint: SpeciesBlueprint, campaignId?: string): CharacterGenerationRequest {
  const prompt = buildCharacterSpritePrompt(blueprint)
  return {
    ...(campaignId ? { campaignId } : {}),
    blueprintId: blueprint.blueprintId,
    checksum: blueprint.checksum,
    identitySeed: blueprint.identitySeed,
    speciesName: blueprint.speciesName,
    componentIds: blueprint.componentIds,
    visualPrompt: blueprint.visualPrompt,
    promptVersion: prompt.version,
    requestedMotions: ['idle', 'attack', 'hurt', 'death', 'victory'],
  }
}

export async function requestCharacterAsset(blueprint: SpeciesBlueprint, options?: { campaignId?: string; signal?: AbortSignal; allowRemote?: boolean }): Promise<CharacterGenerationResponse> {
  const request = buildCharacterGenerationRequest(blueprint, options?.campaignId)
  if (options?.allowRemote === false) return localCharacterFallback(request, ['account_required_for_generation'])
  if (import.meta.env.VITE_IMAGE_API_ENABLED !== 'true') return localCharacterFallback(request, ['image_gateway_disabled'])
  const endpoint = import.meta.env.VITE_IMAGE_API_URL || '/api/image/character'
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json' }, credentials: 'include',
      body: JSON.stringify(request),
      signal: options?.signal,
    })
    if (!response.ok) {
      const payload = await response.json().catch(() => ({})) as { code?: string }
      return localCharacterFallback(request, [payload.code ?? `character_generation_${response.status}`])
    }
    const payload = await response.json() as CharacterGenerationResponse
    if (!payload?.asset || payload.asset.blueprintId !== blueprint.blueprintId) throw new Error('character asset did not match blueprint')
    return payload
  } catch {
    return localCharacterFallback(request, ['image_gateway_unavailable'])
  }
}

export async function loadStoredCharacterAsset(blueprint: SpeciesBlueprint, signal?: AbortSignal): Promise<CharacterAsset | null> {
  if (import.meta.env.VITE_IMAGE_API_ENABLED !== 'true') return null
  const endpoint = import.meta.env.VITE_IMAGE_API_URL || '/api/image/character'
  try {
    const response = await fetch(`${endpoint}?blueprintId=${encodeURIComponent(blueprint.blueprintId)}`, { credentials: 'include', signal })
    if (!response.ok) return null
    const payload = await response.json() as { asset?: CharacterAsset | null }
    return migrateCharacterAsset(payload.asset, blueprint)
  } catch {
    return null
  }
}

export function migrateCharacterAsset(saved: CharacterAsset | null | undefined, blueprint: SpeciesBlueprint | null) {
  if (!saved || saved.schemaVersion !== 1 || !blueprint || saved.blueprintId !== blueprint.blueprintId || typeof saved.portraitUrl !== 'string') return null
  return {
    ...saved,
    spriteSheetGrid: saved.spriteSheetGrid === '5x5' ? '5x5' : undefined,
    frameUrls: Array.isArray(saved.frameUrls) ? saved.frameUrls.filter((url) => typeof url === 'string').slice(0, 25) : [],
    motions: Array.isArray(saved.motions) ? saved.motions.filter((motion) => typeof motion === 'string').slice(0, 8) : [],
  } satisfies CharacterAsset
}

function localCharacterFallback(request: CharacterGenerationRequest, rejectionCodes: string[]): CharacterGenerationResponse {
  const asset: CharacterAsset = {
    schemaVersion: 1,
    assetId: `local-${request.blueprintId}`,
    blueprintId: request.blueprintId,
    source: 'local-fallback',
    portraitUrl: '/assets/glassborne.webp',
    spriteSheetUrl: '/assets/characters/glassborne-animation-sheet-v1.webp',
    spriteSheetGrid: '5x5',
    frameUrls: [],
    motions: ['idle', 'attack', 'hurt', 'death', 'victory'],
    promptHash: request.checksum,
    promptVersion: request.promptVersion,
  }
  return { asset, audit: { schemaValid: true, providerConfigured: false, rejectionCodes } }
}
