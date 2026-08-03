import type { ClusterResources, FleetComposition, GalaxyCommandType, GalaxyIdeal, GalaxyOpponentPosture, LayerId } from '../game/types'

export type BrainAuthorityMode = 'advisor' | 'delegated' | 'caretaker'
export type BrainActionType = 'explore' | 'expand' | 'develop' | 'conquer'
export type BrainStrategyActionType = BrainActionType | 'research' | 'refit'

export type BrainObservation = {
  requestId: string
  campaignId: string
  brainId: string
  layer: Extract<LayerId, 4 | 5>
  tick: number
  observationHash: string
  visibleWorldDigest: {
    knownSystems: string[]
    hostileSystems: string[]
    legalTargets: Partial<Record<BrainStrategyActionType, string[]>>
  }
  ownedStateDigest: ClusterResources & { fleetPower: number; integratedLineages: number; researchedTechnologyIds?: string[]; fleetComposition?: FleetComposition }
  recentEventIds: string[]
  relevantHistoryFactIds: string[]
  authority: BrainAuthorityMode
  allowedActionTypes: BrainStrategyActionType[]
  maxDirectiveHorizonTicks: number
}

export type BrainOperation = {
  operationId: string
  actionType: BrainStrategyActionType
  targetRef?: string
  params: Record<string, string | number | boolean>
  maxResourceCost?: number
}

export type StrategicDirective = {
  directiveId: string
  requestId: string
  brainId: string
  promptVersion: string
  modelAlias: string
  source: 'local-fallback' | 'model-gateway'
  observationHash: string
  validFromTick: number
  validUntilTick: number
  priorities: string[]
  operations: BrainOperation[]
  decisionSummary: string
  evidenceFactIds: string[]
}

export type BrainDecisionResponse = {
  directive: StrategicDirective
  audit: {
    schemaValid: boolean
    ruleValid: boolean
    rejectionCodes: string[]
    requestedAt: string
    receivedAt: string
  }
}

export type ChronicleFact = {
  eventId: string
  sequence: number
  layer: LayerId
  title: string
  detail: string
  epochYear: number
  tick: number
}

export type ChronicleRequest = {
  campaignId: string
  speciesName: string
  inheritedTraitLabels: string[]
  doctrine: string
  finalIdeal: string
  finalStateHash: string
  eventManifestHash: string
  facts: ChronicleFact[]
}

export type ChronicleResponse = {
  source: 'local-fallback' | 'model-gateway'
  title: string
  paragraphs: Array<{ text: string; eventIds: string[] }>
}

export type GalaxyOpponentObservation = {
  requestId: string
  campaignId: string
  tick: number
  observationHash: string
  stateHash: string
  brainId: string
  targetId: string
  civilizationName: string
  doctrine: string
  originTraits: string[]
  publicHistoryFacts: string[]
  idealAffinity: Record<GalaxyIdeal, number>
  riskProfile: number
  playerIdeal: GalaxyIdeal
  triggeringAction: Exclude<GalaxyCommandType, 'commit'>
  alignment: number
  pressure: number
  recentEventIds: string[]
  allowedPostures: GalaxyOpponentPosture[]
}

export type GalaxyOpponentDirective = {
  directiveId: string
  requestId: string
  brainId: string
  source: 'local-fallback' | 'model-gateway'
  observationHash: string
  posture: GalaxyOpponentPosture
  decisionSummary: string
  publicMessage: string
}

export type GalaxyOpponentDecisionResponse = {
  directive: GalaxyOpponentDirective
  audit: {
    schemaValid: boolean
    ruleValid: boolean
    rejectionCodes: string[]
  }
}
