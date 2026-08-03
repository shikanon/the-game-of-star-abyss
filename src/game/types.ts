export type LayerId = 1 | 2 | 3 | 4 | 5

export type CampaignDifficulty = 'origin' | 'frontier' | 'abyss'

export type CampaignProfile = {
  schemaVersion: 1
  civilizationName: string
  difficulty: CampaignDifficulty
  seed: number
  startedAt: string
}

/**
 * Account identity is deliberately separate from a civilization name. A
 * player may write several civilization autobiographies under one nickname.
 */
export type PlayerAccount = {
  userId: string
  email?: string
  nickname: string
  bgmVolume: number
  mode: 'account' | 'offline'
}

export type Trait = {
  id: string
  label: string
  detail: string
  tone: 'cyan' | 'violet' | 'gold' | 'green' | 'red'
}

export type Stats = {
  power: number
  agility: number
  intellect: number
  vitality: number
  resistance: number
  anomaly: number
  physicalResistance: number
  elementalResistance: number
  mentalResistance: number
  abnormalResistance: number
  fire: number
  frost: number
  lightning: number
  toxin: number
  corrosion: number
  radiation: number
  void: number
  accuracy: number
  evasion: number
  critical: number
  speed: number
  armorPierce: number
  control: number
  recovery: number
}

export type ComponentChoice = {
  id: string
  slot: string
  name: string
  quote: string
  effect: Partial<Stats>
  tag: string
  cost: number
  tradeoff: string
  generationCue: string
}

export type SpeciesRule = {
  id: string
  title: string
  kind: 'synergy' | 'tension'
  detail: string
  componentIds: string[]
  effect: Partial<Stats>
}

export type SpeciesBlueprint = {
  schemaVersion: number
  blueprintId: string
  speciesName: string
  componentIds: string[]
  budgetUsed: number
  budgetLimit: number
  stats: Stats
  rules: SpeciesRule[]
  tags: string[]
  visualPrompt: string
  identitySeed: number
  checksum: string
}

export type CharacterAsset = {
  schemaVersion: 1
  assetId: string
  blueprintId: string
  source: 'local-fallback' | 'image-gateway' | 'ark-seedream'
  portraitUrl: string
  spriteSheetUrl?: string
  spriteSheetGrid?: '5x5'
  frameUrls: string[]
  motions: string[]
  promptHash: string
  promptVersion?: string
  generationId?: string
  createdAt?: string
  providerRequestId?: string
}

export type SurvivalActionId = 'signal' | 'breakthrough' | 'flee' | 'endure' | 'burrow' | 'migrate' | 'share' | 'display' | 'resonate' | 'anchor' | 'shed' | 'guard' | 'nest' | 'teach' | 'join'

export type SurvivalRecord = {
  encounterId: string
  actionId: SurvivalActionId
  title: string
  detail: string
  passed: boolean
  vitalityAfter: number
  adaptationAfter: number
}

export type SurvivalState = {
  schemaVersion: 1
  encounter: number
  vitality: number
  maxVitality: number
  adaptation: number
  scars: number
  attempts: number
  collapsed: boolean
  difficulty: CampaignDifficulty
  records: SurvivalRecord[]
}

export type CouncilResourceKey = 'supply' | 'unity' | 'knowledge'
export type SocialAxis = 'lawful' | 'neutral' | 'chaotic'
export type DoctrineAxis = 'biological' | 'psionic' | 'mechanical'

export type CouncilReport = {
  turn: number
  title: string
  lines: string[]
  inheritedProof?: string
}

export type CouncilState = {
  schemaVersion: 1
  layer: 2 | 3
  turn: number
  selectedOrderIds: string[]
  resources: Record<CouncilResourceKey, number>
  progress: number
  social: Record<SocialAxis, number>
  doctrineProgress: Record<DoctrineAxis, number>
  stability: number
  setbacks: number
  difficulty: CampaignDifficulty
  reports: CouncilReport[]
}

export type CouncilOrder = {
  id: string
  title: string
  detail: string
  icon: 'compass' | 'handshake' | 'swords' | 'landmark' | 'sparkles' | 'shield'
  cost: number
  resourceDelta: Partial<Record<CouncilResourceKey, number>>
  progressDelta: number
  socialDelta?: Partial<Record<SocialAxis, number>>
  doctrineDelta?: Partial<Record<DoctrineAxis, number>>
  inheritedStat?: keyof Stats
  tags: string[]
}

export type DomainEvent = {
  schemaVersion: 1
  eventId: string
  campaignId: string
  sequence: number
  layer: LayerId
  title: string
  detail: string
  /**
   * Campaign chronology is intentionally separate from wall-clock time.
   * Six foreground seconds equal one civilization year (one real minute =
   * ten years), beginning at Epoch 0000.
   */
  epochYear: number
  time: string
  tick: number
}

export type ClusterResourceKey = 'energy' | 'materials' | 'knowledge' | 'influence'
export type ClusterResources = Record<ClusterResourceKey, number>
export type ClusterOwner = 'self' | 'neutral' | 'rival' | 'unknown'
export type ClusterSystemStatus = 'unknown' | 'surveyed' | 'outpost' | 'colony' | 'developed'
export type ClusterSpecialization = 'energy' | 'materials' | 'knowledge' | 'shipyard' | 'heritage'
export type UnityRoute = 'federation' | 'assimilation' | 'hegemony' | 'eradication'
export type ClusterCommandType = 'explore' | 'expand' | 'develop' | 'conquer'
export type CombatScenarioId = 'skirmish' | 'rift' | 'siege'
export type FleetArchetype = 'assault' | 'guard' | 'disruptor'
export type FleetComposition = Record<FleetArchetype, number>

export type TechnologyState = {
  schemaVersion: 1
  doctrine: DoctrineAxis
  researchedIds: string[]
}

export type TechnologyNode = {
  id: string
  doctrine: DoctrineAxis | 'lineage'
  branch: string
  tier: 1 | 2 | 3
  name: string
  detail: string
  cost: Partial<ClusterResources>
  prerequisites: string[]
  excludes?: string[]
  requiredLineageId?: 'verdant' | 'redline' | 'stillness'
  scenarioBonus?: Partial<Record<CombatScenarioId, number>>
  fleetBonus?: Partial<Record<FleetArchetype, number>>
  counterBonus?: number
}

export type SystemNode = {
  id: string
  name: string
  subtitle: string
  x: number
  y: number
  major: boolean
  core?: boolean
  lineageId?: string
  revealOwner: Exclude<ClusterOwner, 'unknown'>
  suggestedSpecialization: ClusterSpecialization
  yields: Partial<ClusterResources>
  value: string
}

export type ClusterSystemState = {
  id: string
  owner: ClusterOwner
  status: ClusterSystemStatus
  integrated: boolean
  specialization?: ClusterSpecialization
  discoveredAtTick?: number
  integratedAtTick?: number
  surveyRoll: number
}

export type ClusterCommandCounts = Record<ClusterCommandType, number>
export type UnityRouteScores = Record<UnityRoute, number>

export type ClusterCampaignState = {
  schemaVersion: 1
  seed: number
  difficulty: CampaignDifficulty
  resources: ClusterResources
  fleetPower: number
  technology?: TechnologyState
  fleetComposition?: FleetComposition
  systems: Record<string, ClusterSystemState>
  commandCounts: ClusterCommandCounts
  routeScores: UnityRouteScores
  commandSequence: number
  stateHash: string
}

export type ClusterCommand = {
  commandId?: string
  type: ClusterCommandType
  targetId: string
  source: 'player' | 'brain'
  issuedAtTick: number
  specialization?: ClusterSpecialization
  route?: UnityRoute
}

export type ClusterCommandResult = {
  accepted: boolean
  state: ClusterCampaignState
  commandId: string
  title: string
  text: string
  rejectionCode?: string
}

export type ClusterProgress = {
  explored: number
  total: number
  controlled: number
  developed: number
  integratedLineages: number
  totalLineages: number
  coreControlled: boolean
  loopComplete: boolean
  victoryReady: boolean
  overall: number
}

export type GalaxyIdeal = 'symbiosis' | 'hegemony' | 'transcendence' | 'watch'
export type GalaxyCommandType = 'commit' | 'observe' | 'negotiate' | 'project' | 'campaign' | 'stabilize'
export type GalaxyResourceKey = 'insight' | 'mandate' | 'force'
export type GalaxyResources = Record<GalaxyResourceKey, number>
export type GalaxyNodeKind = 'player' | 'civilization' | 'relay' | 'core'
export type GalaxyStance = 'shadow' | 'known' | 'receptive' | 'hostile' | 'aligned' | 'overwritten'
export type GalaxyOpponentPosture = 'translate' | 'contest' | 'escalate'

export type CivilizationBundle = {
  schemaVersion: 1
  bundleId: string
  civilizationName: string
  epithet: string
  originTraits: string[]
  doctrine: string
  publicHistoryFacts: string[]
  brainId: string
  brainModel: 'local-rule' | 'model-gateway'
  idealAffinity: Record<GalaxyIdeal, number>
  riskProfile: number
  teaching: string
  checksum: string
}

export type GalaxyNodeDefinition = {
  id: string
  name: string
  subtitle: string
  x: number
  y: number
  kind: GalaxyNodeKind
  bundleId?: string
}

export type GalaxyNodeState = {
  id: string
  discovered: boolean
  stance: GalaxyStance
  alignment: number
  resistance: number
  opponentPosture?: GalaxyOpponentPosture
  resolvedAtTick?: number
}

export type BattlegroupState = {
  id: string
  name: string
  nodeId: string
  power: number
  integrity: number
  archetype?: FleetArchetype
}

export type GalaxyEnding = {
  ideal: GalaxyIdeal
  title: string
  detail: string
  completedAtTick: number
}

export type GalaxyCampaignState = {
  schemaVersion: 1
  seed: number
  /** Deterministic identity of the generated star map for this campaign. */
  mapId: string
  difficulty: CampaignDifficulty
  resources: GalaxyResources
  nodes: Record<string, GalaxyNodeState>
  battlegroups: BattlegroupState[]
  technology?: TechnologyState
  commandCounts: Record<GalaxyCommandType, number>
  idealScores: Record<GalaxyIdeal, number>
  selectedIdeal?: GalaxyIdeal
  commandSequence: number
  opponentSequence: number
  pressure: number
  playerIntegrity: number
  coreProgress: number
  ending?: GalaxyEnding
  stateHash: string
}

export type GalaxyCommand = {
  commandId?: string
  type: GalaxyCommandType
  targetId?: string
  ideal?: GalaxyIdeal
  battlegroupId?: string
  source: 'player' | 'brain'
  issuedAtTick: number
}

export type GalaxyCommandResult = {
  accepted: boolean
  state: GalaxyCampaignState
  commandId: string
  title: string
  text: string
  opponentText?: string
  rejectionCode?: string
}

export type GalaxyProgress = {
  discoveredCivilizations: number
  totalCivilizations: number
  resolvedCivilizations: number
  coreProgress: number
  idealThreshold: number
  victoryReady: boolean
  overall: number
}
