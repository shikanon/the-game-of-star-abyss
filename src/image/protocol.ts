import type { CharacterAsset } from '../game/types'

export type CharacterGenerationRequest = {
  campaignId?: string
  blueprintId: string
  checksum: string
  identitySeed: number
  speciesName: string
  componentIds: string[]
  visualPrompt: string
  promptVersion: string
  requestedMotions: Array<'idle' | 'attack' | 'hurt' | 'death' | 'victory'>
}

export type CharacterGenerationResponse = {
  asset: CharacterAsset
  audit: {
    schemaValid: boolean
    providerConfigured: boolean
    rejectionCodes: string[]
    reused?: boolean
    generationId?: string
  }
}
