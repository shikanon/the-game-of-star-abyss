import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { BookOpenText, ChevronRight, Database, RotateCcw, X } from 'lucide-react'
import { LayerRail } from './components/LayerRail'
import { CampaignLauncher } from './components/CampaignLauncher'
import { TopBar } from './components/TopBar'
import { AccountGateway } from './components/AccountGateway'
import { SettingsModal } from './components/SettingsModal'
import { logoutPlayer, restorePlayerAccount, updatePlayerSettings } from './account/client'
import { buildClusterObservation, buildGalaxyOpponentObservation, requestChronicle, requestGalaxyOpponentDirective, requestStrategicDirective } from './brain/client'
import type { ChronicleRequest, ChronicleResponse, StrategicDirective } from './brain/protocol'
import { createCaretakerSession, handoffCaretakerSession, refreshCaretakerSession, sealCampaignArchive, toCaretakerLease, type CaretakerLease } from './authority/client'
import type { CampaignProfile, CharacterAsset, ClusterCampaignState, ClusterCommandType, ClusterSpecialization, ComponentChoice, CouncilState, DomainEvent, FleetArchetype, GalaxyCampaignState, GalaxyCommandType, GalaxyIdeal, LayerId, PlayerAccount, SpeciesBlueprint, Stats, SurvivalActionId, SurvivalState, Trait, UnityRoute } from './game/types'
import { componentGroups, layerMeta, migrateComponentPicks } from './game/data'
import { unityRouteLabels } from './game/clusterData'
import { createClusterState, dominantUnityRoute, migrateClusterState } from './game/clusterEngine'
import { galaxyIdealLabels } from './game/galaxyData'
import { createGalaxyState, migrateGalaxyState } from './game/galaxyEngine'
import { doctrineAxisForLabel } from './game/strategyTech'
import { compileSpeciesBlueprint } from './game/species'
import { createSurvivalState, migrateSurvivalState, recoverSurvivalState, resolveSurvivalAction } from './game/survivalEngine'
import { createCouncilState, dominantSocialAxis, migrateCouncilState } from './game/turnEngine'
import { appendDomainEvent, eventManifestHash, migrateDomainEvents } from './game/eventLog'
import { clearCampaign, loadCampaign, saveCampaign } from './game/persistence'
import { loadStoredCharacterAsset, migrateCharacterAsset, requestCharacterAsset } from './image/client'
import { gameAudio } from './audio/gameAudio'

const initialTraits: Trait[] = []
const SpeciesForge = lazy(() => import('./components/SpeciesForge').then((module) => ({ default: module.SpeciesForge })))
const TurnCouncil = lazy(() => import('./components/TurnCouncil').then((module) => ({ default: module.TurnCouncil })))
const StarMap = lazy(() => import('./components/StarMap').then((module) => ({ default: module.StarMap })))
const GalaxyFinale = lazy(() => import('./components/GalaxyFinale').then((module) => ({ default: module.GalaxyFinale })))
const BalanceLab = lazy(() => import('./components/BalanceLab').then((module) => ({ default: module.BalanceLab })))
const TechFleetLab = lazy(() => import('./components/TechFleetLab').then((module) => ({ default: module.TechFleetLab })))

type CampaignSave = {
  campaignId?: string
  profile?: CampaignProfile
  layer: LayerId
  picks: ComponentChoice[]
  awakened: boolean
  encounter?: number
  traits: Trait[]
  events: DomainEvent[]
  tribeTurn: number
  homeworldTurn: number
  tribeState?: CouncilState
  homeworldState?: CouncilState
  doctrine: string
  clusterState?: ClusterCampaignState
  resources?: { influence: number; insight: number; fleet: number }
  tick: number
  selectedSystem: string
  caretaker: boolean
  delegationLease?: CaretakerLease | null
  delegationLeaseVersion?: number
  running?: boolean
  realtimeEvents: string[]
  galaxyResolve?: number
  galaxyState?: GalaxyCampaignState
  galaxyTick?: number
  selectedGalaxy?: string
  galaxyRealtimeEvents?: string[]
  gameElapsedMs?: number
  chronicleManifestHash?: string
  cloudArchiveId?: string
  lastStats: Stats | null
  brainDirective: StrategicDirective | null
  chronicle: ChronicleResponse | null
  speciesBlueprint: SpeciesBlueprint | null
  characterAsset?: CharacterAsset | null
  survival?: SurvivalState | null
  survivalResults?: string[]
}

const traitForLayer: Record<Exclude<LayerId, 5>, Trait> = {
  1: { id: 'crystal', label: '硅晶之躯', detail: '元素抗性 +3；记忆如矿物沉积。', tone: 'cyan' },
  2: { id: 'resonance', label: '共鸣盟约', detail: '外交初始信任提高；危机更容易协调。', tone: 'green' },
  3: { id: 'ascension', label: '飞升范式', detail: '决定星际生产与战斗的基本语言。', tone: 'violet' },
  4: { id: 'unification', label: '星团归一', detail: '同源文明的首都节点持续供能。', tone: 'gold' },
}

export default function App() {
  const [campaignId, setCampaignId] = useState(() => createCampaignId())
  const [account, setAccount] = useState<PlayerAccount | null>(null)
  const [accountLoaded, setAccountLoaded] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [balanceLabOpen, setBalanceLabOpen] = useState(false)
  const [techFleetOpen, setTechFleetOpen] = useState(false)
  const [profile, setProfile] = useState<CampaignProfile | null>(null)
  const [campaignStarted, setCampaignStarted] = useState(false)
  const [soundEnabled, setSoundEnabled] = useState(false)
  const [layer, setLayer] = useState<LayerId>(1)
  const [transitionTo, setTransitionTo] = useState<LayerId | null>(null)
  const [picks, setPicks] = useState<ComponentChoice[]>([])
  const [awakened, setAwakened] = useState(false)
  const [survival, setSurvival] = useState<SurvivalState | null>(null)
  const [traits, setTraits] = useState<Trait[]>(initialTraits)
  const [events, setEvents] = useState<DomainEvent[]>([])
  const [tribeState, setTribeState] = useState(() => createCouncilState(2))
  const [homeworldState, setHomeworldState] = useState(() => createCouncilState(3))
  const [doctrine, setDoctrine] = useState('')
  const [clusterState, setClusterState] = useState(() => createClusterState())
  const [selectedSystem, setSelectedSystem] = useState('astraea')
  const [caretaker, setCaretaker] = useState(false)
  const [delegationLease, setDelegationLease] = useState<CaretakerLease | null>(null)
  const [delegationLeaseVersion, setDelegationLeaseVersion] = useState(0)
  const [delegationState, setDelegationState] = useState<'idle' | 'starting' | 'active' | 'handoff' | 'error'>('idle')
  const [delegationError, setDelegationError] = useState('')
  const [tick, setTick] = useState(0)
  const [gameElapsedMs, setGameElapsedMs] = useState(0)
  const [realtimeEvents, setRealtimeEvents] = useState<string[]>(['先驱之触正在绘制首都周边的暗物质航道。'])
  const [galaxyState, setGalaxyState] = useState(() => createGalaxyState())
  const [galaxyTick, setGalaxyTick] = useState(0)
  const [selectedGalaxy, setSelectedGalaxy] = useState('choir')
  const [galaxyRealtimeEvents, setGalaxyRealtimeEvents] = useState<string[]>(['十二个异源文明的统一大脑正在读取你的公开自传。'])
  const [chronicleManifestHash, setChronicleManifestHash] = useState('')
  const [cloudArchiveId, setCloudArchiveId] = useState('')
  const [chronicleOpen, setChronicleOpen] = useState(false)
  const [lastStats, setLastStats] = useState<Stats | null>(null)
  const [speciesBlueprint, setSpeciesBlueprint] = useState<SpeciesBlueprint | null>(null)
  const [characterAsset, setCharacterAsset] = useState<CharacterAsset | null>(null)
  const [characterGenerationState, setCharacterGenerationState] = useState<'idle' | 'generating' | 'generated' | 'fallback'>('idle')
  const characterGenerationAbortRef = useRef<AbortController | null>(null)
  const characterGenerationRequestRef = useRef(0)
  const simWorker = useRef<Worker | null>(null)
  const galaxyWorker = useRef<Worker | null>(null)
  const caretakerRef = useRef(caretaker)
  const eventsRef = useRef<DomainEvent[]>([])
  const gameElapsedRef = useRef(0)
  const clockAnchorRef = useRef<number | null>(null)
  const chronicleSealRef = useRef(false)
  const cloudArchiveSealRef = useRef(false)
  const [brainDirective, setBrainDirective] = useState<StrategicDirective | null>(null)
  const [generatedChronicle, setGeneratedChronicle] = useState<ChronicleResponse | null>(null)
  const [hydrated, setHydrated] = useState(false)
  const [saveState, setSaveState] = useState<'loading' | 'saved' | 'error'>('loading')
  const brainDirectiveExpired = Boolean(brainDirective && brainDirective.validUntilTick < tick)

  const addEvent = (eventLayer: LayerId, title: string, detail: string, eventTick = 0) => setEvents((current) => {
    const next = appendDomainEvent(current, { layer: eventLayer, title, detail, tick: eventTick, epochYear: epochYearForElapsed(gameElapsedRef.current) }, campaignId)
    eventsRef.current = next
    return next
  })
  const unlocked = transitionTo ?? layer

  useEffect(() => () => {
    characterGenerationAbortRef.current?.abort()
    gameAudio.dispose()
  }, [])

  useEffect(() => {
    let active = true
    void restorePlayerAccount().then((restored) => {
      if (active) setAccount(restored)
    }).finally(() => {
      if (active) setAccountLoaded(true)
    })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (account) gameAudio.setMusicVolume(account.bgmVolume)
  }, [account?.bgmVolume])

  useEffect(() => {
    if (!campaignStarted) {
      clockAnchorRef.current = null
      return
    }
    const syncClock = (allowHidden = false) => {
      if (!allowHidden && document.visibilityState !== 'visible') {
        clockAnchorRef.current = null
        return
      }
      const now = performance.now()
      const previous = clockAnchorRef.current
      clockAnchorRef.current = now
      if (previous === null) return
      const delta = Math.max(0, now - previous)
      if (!delta) return
      setGameElapsedMs((current) => {
        const next = current + delta
        gameElapsedRef.current = next
        return next
      })
    }
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        syncClock(true)
        clockAnchorRef.current = null
      } else {
        clockAnchorRef.current = performance.now()
      }
    }
    clockAnchorRef.current = performance.now()
    const interval = window.setInterval(() => syncClock(), 1_000)
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      syncClock(true)
      clockAnchorRef.current = null
    }
  }, [campaignStarted])

  useEffect(() => {
    if (campaignStarted && soundEnabled) gameAudio.playLayer(layer)
  }, [campaignStarted, layer, soundEnabled])

  useEffect(() => {
    if (!accountLoaded) return
    let active = true
    setHydrated(false)
    if (!account) {
      setCampaignStarted(false)
      setHydrated(true)
      setSaveState('saved')
      return () => { active = false }
    }
    void loadCampaign<CampaignSave>(account.userId).then((saved) => {
      if (!active || !saved) return
      const restoredCampaignId = saved.campaignId ?? saved.events?.[0]?.campaignId ?? createCampaignId()
      setCampaignId(restoredCampaignId)
      setProfile(migrateCampaignProfile(saved.profile))
      setCampaignStarted(true)
      setLayer(saved.layer)
      const migratedPicks = migrateComponentPicks(saved.picks)
      const blueprintCompatible = migratedPicks.length === componentGroups.length
      setPicks(migratedPicks)
      setAwakened(Boolean(saved.awakened && blueprintCompatible))
      setTraits(saved.traits)
      const migratedEvents = migrateDomainEvents(saved.events, restoredCampaignId)
      eventsRef.current = migratedEvents
      setEvents(migratedEvents)
      setTribeState(migrateCouncilState(2, saved.tribeState, saved.tribeTurn))
      setHomeworldState(migrateCouncilState(3, saved.homeworldState, saved.homeworldTurn))
      setDoctrine(saved.doctrine)
      setClusterState(migrateClusterState(saved.clusterState, saved.resources, doctrineAxisForLabel(saved.doctrine)))
      setTick(Number.isInteger(saved.tick) && saved.tick >= 0 ? saved.tick : 0)
      const restoredElapsedMs = Number.isFinite(saved.gameElapsedMs) && (saved.gameElapsedMs ?? 0) >= 0 ? saved.gameElapsedMs! : 0
      gameElapsedRef.current = restoredElapsedMs
      setGameElapsedMs(restoredElapsedMs)
      setSelectedSystem(saved.selectedSystem)
      setCaretaker(saved.caretaker)
      setDelegationLease(saved.delegationLease ?? null)
      setDelegationLeaseVersion(Number.isInteger(saved.delegationLeaseVersion) ? saved.delegationLeaseVersion! : 0)
      setDelegationState(saved.delegationLease && saved.delegationLease.status !== 'released' ? 'active' : 'idle')
      setRealtimeEvents(saved.realtimeEvents ?? [])
      setGalaxyState(migrateGalaxyState(saved.galaxyState))
      setGalaxyTick(Number.isInteger(saved.galaxyTick) && (saved.galaxyTick ?? 0) >= 0 ? saved.galaxyTick! : 0)
      setSelectedGalaxy(saved.selectedGalaxy ?? 'choir')
      setGalaxyRealtimeEvents(saved.galaxyRealtimeEvents ?? ['十二个异源文明的统一大脑正在读取你的公开自传。'])
      setChronicleManifestHash(saved.chronicleManifestHash ?? '')
      setCloudArchiveId(saved.cloudArchiveId ?? '')
      setLastStats(saved.lastStats)
      setBrainDirective(saved.brainDirective ?? null)
      setGeneratedChronicle(saved.chronicle ?? null)
      const restoredBlueprint = saved.speciesBlueprint ?? (saved.awakened && blueprintCompatible ? compileSpeciesBlueprint(migratedPicks) : null)
      setSpeciesBlueprint(restoredBlueprint)
      const restoredAsset = migrateCharacterAsset(saved.characterAsset, restoredBlueprint)
      setCharacterAsset(restoredAsset)
      setCharacterGenerationState(restoredAsset ? restoredAsset.source !== 'local-fallback' ? 'generated' : 'fallback' : 'idle')
      setSurvival(migrateSurvivalState(saved.survival ?? undefined, restoredBlueprint))
      if (!restoredAsset && restoredBlueprint && account?.mode === 'account') {
        void loadStoredCharacterAsset(restoredBlueprint).then((storedAsset) => {
          if (!active || !storedAsset) return
          setCharacterAsset(storedAsset)
          setCharacterGenerationState('generated')
        })
      }
    }).catch(() => { if (active) setSaveState('error') }).finally(() => {
      if (active) {
        setHydrated(true)
        setSaveState((current) => current === 'error' ? current : 'saved')
      }
    })
    return () => { active = false }
  }, [accountLoaded, account?.userId])

  useEffect(() => {
    if (!hydrated || !campaignStarted || !account) return
    const timer = window.setTimeout(() => {
      setSaveState('loading')
      void saveCampaign({ campaignId, profile: profile ?? undefined, layer, picks, awakened, survival, traits, events, tribeTurn: tribeState.turn, homeworldTurn: homeworldState.turn, tribeState, homeworldState, doctrine, clusterState, tick, gameElapsedMs, selectedSystem, caretaker, delegationLease, delegationLeaseVersion, realtimeEvents: realtimeEvents.slice(-12), galaxyState, galaxyTick, selectedGalaxy, galaxyRealtimeEvents: galaxyRealtimeEvents.slice(-12), chronicleManifestHash, cloudArchiveId, lastStats, brainDirective, chronicle: generatedChronicle, speciesBlueprint, characterAsset } satisfies CampaignSave, account.userId)
        .then(() => setSaveState('saved'))
        .catch(() => setSaveState('error'))
    }, 350)
    return () => window.clearTimeout(timer)
  }, [hydrated, campaignStarted, account?.userId, campaignId, profile, layer, picks, awakened, survival, traits, events, tribeState, homeworldState, doctrine, clusterState, gameElapsedMs, selectedSystem, caretaker, delegationLease, delegationLeaseVersion, realtimeEvents, galaxyState, galaxyTick, selectedGalaxy, galaxyRealtimeEvents, chronicleManifestHash, cloudArchiveId, lastStats, brainDirective, generatedChronicle, speciesBlueprint, characterAsset])

  useEffect(() => {
    if (layer !== 4 || transitionTo || delegationState === 'starting' || (delegationLease && delegationLease.status !== 'released')) return
    const worker = new Worker(new URL('./workers/clusterSim.worker.ts', import.meta.url), { type: 'module' })
    simWorker.current = worker
    worker.onmessage = ({ data }) => {
      if (data.type === 'snapshot') {
        if (data.tick % 5 === 0 || data.reason !== 'tick') setTick(data.tick)
        if (data.cluster) setClusterState(data.cluster)
      }
      if (data.type === 'event') {
        setRealtimeEvents((current) => [...current, data.text].slice(-24))
        if (data.kind === 'command') addEvent(4, data.title, data.text, data.tick)
        if (data.kind === 'directive') addEvent(4, `统一大脑：${data.title}`, data.text, data.tick)
        if (data.kind === 'strategy') addEvent(4, data.title, data.text, data.tick)
      }
    }
    worker.postMessage({ type: 'init', cluster: clusterState, caretaker, tick })
    return () => {
      simWorker.current = null
      worker.terminate()
    }
  // Entering the layer creates one deterministic sim owner. Subsequent settings
  // are sent as messages below rather than recreating the worker.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layer, transitionTo, delegationLease?.sessionId, delegationLease?.status, delegationState])

  useEffect(() => {
    if (layer !== 5 || transitionTo) return
    const worker = new Worker(new URL('./workers/galaxySim.worker.ts', import.meta.url), { type: 'module' })
    galaxyWorker.current = worker
    worker.onmessage = ({ data }) => {
      if (data.type === 'snapshot') {
        if (data.tick % 5 === 0 || data.reason !== 'tick') setGalaxyTick(data.tick)
        if (data.galaxy) setGalaxyState(data.galaxy)
      }
      if (data.type === 'event') {
        const lines = [data.text, data.opponentText].filter(Boolean) as string[]
        setGalaxyRealtimeEvents((current) => [...current, ...lines].slice(-24))
        if (data.kind === 'command') {
          setGeneratedChronicle(null)
          addEvent(5, data.title, data.text, data.tick)
          if (data.opponentText) addEvent(5, '异源统一大脑回应', data.opponentText, data.tick)
        }
        if (data.kind === 'opponent') addEvent(5, data.title, data.text, data.tick)
      }
      if (data.type === 'opponent-request') {
        const observation = buildGalaxyOpponentObservation({
          tick: data.tick,
          galaxy: data.galaxy,
          targetId: data.targetId,
          triggeringAction: data.triggeringAction,
          events: eventsRef.current,
        })
        if (!observation) return
        void requestGalaxyOpponentDirective(observation).then(({ directive, audit }) => {
          if (!audit.ruleValid) return
          galaxyWorker.current?.postMessage({
            type: 'opponent-directive',
            targetId: data.targetId,
            posture: directive.posture,
            publicMessage: directive.publicMessage,
          })
        })
      }
    }
    worker.postMessage({ type: 'init', galaxy: galaxyState, tick: galaxyTick })
    return () => {
      galaxyWorker.current = null
      worker.terminate()
    }
  // Layer five owns a separate deterministic simulation and keeps running at
  // 10 Hz. Restored snapshots initialize it once instead of resetting on UI state.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layer, transitionTo])

  useEffect(() => {
    caretakerRef.current = caretaker
    simWorker.current?.postMessage({ type: 'set-caretaker', value: caretaker })
  }, [caretaker])

  useEffect(() => {
    if (!hydrated || layer !== 4 || !delegationLease || delegationLease.status === 'released') return
    const controller = new AbortController()
    setDelegationState('active')
    void refreshCaretakerSession(delegationLease.sessionId, controller.signal).then((session) => {
      if (controller.signal.aborted) return
      setDelegationLease(toCaretakerLease(session))
      setClusterState(migrateClusterState(session.state))
      setTick(session.tick)
      setRealtimeEvents((current) => [...current, ...session.incidents.slice(-3).map((incident) => incident.detail)].slice(-12))
      setDelegationError('')
    }).catch((error: unknown) => {
      if (controller.signal.aborted) return
      setDelegationState('error')
      setDelegationError(authorityErrorMessage(error))
    })
    return () => controller.abort()
  // A restored server lease must be refreshed once before any local Worker is
  // allowed to resume. The server remains authoritative until explicit handoff.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, layer, delegationLease?.sessionId])

  useEffect(() => {
    if (layer !== 4 || transitionTo) return
    if (brainDirective && !brainDirectiveExpired) return
    const controller = new AbortController()
    const observation = buildClusterObservation({ tick, cluster: clusterState, events, traits })
    simWorker.current?.postMessage({ type: 'set-observation', observationHash: observation.observationHash, stateHash: clusterState.stateHash })
    void requestStrategicDirective(observation, controller.signal).then(({ directive, audit }) => {
      if (controller.signal.aborted) return
      setBrainDirective(directive)
      if (caretakerRef.current && audit.ruleValid) simWorker.current?.postMessage({ type: 'directive', directive })
    })
    return () => controller.abort()
  // A directive is deliberately requested only when the existing plan expires;
  // a restored campaign reuses its accepted plan instead of invoking the brain
  // or applying the same operation again.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  // Tick snapshots arrive twice a second. Deliberately depend only on the
  // expiry edge, otherwise every snapshot would abort a multi-second LLM
  // response before it could become a player-visible, audited directive.
  }, [layer, transitionTo, brainDirective, brainDirectiveExpired])

  const requestTransition = (next: LayerId, title: string, detail: string, traitOverride?: Trait) => {
    gameAudio.playCue('ascend')
    addEvent(layer, title, detail, layer === 4 ? tick : 0)
    if (next === 4) {
      setClusterState(createClusterState(clusterState.seed, clusterState.difficulty, doctrineAxisForLabel(doctrine)))
    }
    if (next === 5) {
      const inheritedGalaxy = createGalaxyState(galaxyState.seed, galaxyState.difficulty, { technology: clusterState.technology, fleetComposition: clusterState.fleetComposition, fleetPower: clusterState.fleetPower })
      setGalaxyState(inheritedGalaxy)
      addEvent(5, '星系图谱生成', `以战役种子生成随机星系图 ${inheritedGalaxy.mapId.toUpperCase()}：十二个异源文明、七条航标与理念核被重新排布；同一存档可确定性复现这张星图。`, galaxyTick)
    }
    if (layer < 5) {
      const fallbackTrait = traitForLayer[layer as Exclude<LayerId, 5>]
      const inheritedTrait = traitOverride ?? fallbackTrait
      setTraits((current) => [...current.filter((trait) => trait.id !== inheritedTrait.id && trait.id !== fallbackTrait.id), inheritedTrait])
    }
    setTransitionTo(next)
  }

  const startCampaign = (nextProfile: CampaignProfile) => {
    const seed = nextProfile.seed >>> 0
    const newCampaignId = createCampaignId()
    const initialCluster = createClusterState(seed ^ 0x5a17ab55, nextProfile.difficulty)
    const initialGalaxy = createGalaxyState(seed ^ 0xa57ab155, nextProfile.difficulty)
    setCampaignId(newCampaignId)
    setProfile(nextProfile)
    setCampaignStarted(true)
    setLayer(1)
    setTransitionTo(null)
    setPicks([])
    setAwakened(false)
    setSurvival(null)
    setTraits(initialTraits)
    eventsRef.current = []
    setEvents([])
    setTribeState(createCouncilState(2, nextProfile.difficulty))
    setHomeworldState(createCouncilState(3, nextProfile.difficulty))
    setDoctrine('')
    setClusterState(initialCluster)
    setSelectedSystem('astraea')
    setCaretaker(false)
    setDelegationLease(null)
    setDelegationLeaseVersion(0)
    setDelegationState('idle')
    setDelegationError('')
    setTick(0)
    gameElapsedRef.current = 0
    setGameElapsedMs(0)
    setRealtimeEvents([`${nextProfile.civilizationName}的先驱之触正在绘制首都周边的暗物质航道。`])
    setGalaxyState(initialGalaxy)
    setGalaxyTick(0)
    setSelectedGalaxy('choir')
    setGalaxyRealtimeEvents(['十二个异源文明的统一大脑正在读取你的公开自传。'])
    setChronicleManifestHash('')
    setCloudArchiveId('')
    setChronicleOpen(false)
    setLastStats(null)
    setSpeciesBlueprint(null)
    setCharacterAsset(null)
    setCharacterGenerationState('idle')
    setBrainDirective(null)
    setGeneratedChronicle(null)
    chronicleSealRef.current = false
    cloudArchiveSealRef.current = false
    setSaveState('saved')
    gameAudio.enableForLayer(1)
    setSoundEnabled(true)
  }

  const chooseComponent = (choice: ComponentChoice) => {
    if (awakened) return
    gameAudio.playCue('select')
    setPicks((current) => {
    const remaining = current.filter((pick) => pick.slot !== choice.slot)
    return [...remaining, choice]
    })
  }

  const handleSurvival = (actionId: SurvivalActionId) => {
    if (!survival || !speciesBlueprint) return
    const result = resolveSurvivalAction(survival, speciesBlueprint, actionId)
    if (!result.record) return
    gameAudio.playCue(result.record.passed ? 'confirm' : 'alert')
    setSurvival(result.state)
    addEvent(1, result.record.passed ? `生存成功：${result.record.title}` : `生存受挫：${result.record.title}`, result.record.detail)
    if (result.state.collapsed) addEvent(1, '这一代生命中断', `${speciesBlueprint.speciesName}未能穿过荒原；蓝图与伤痕将交给下一代。`)
  }

  const recoverSurvival = () => {
    if (!survival || !speciesBlueprint) return
    const next = recoverSurvivalState(survival, speciesBlueprint)
    setSurvival(next)
    gameAudio.playCue('confirm')
    addEvent(1, '构型复原', `${speciesBlueprint.speciesName}以 ${next.scars} 道可继承伤痕开始新的生命循环。`)
  }

  const generateCharacter = (blueprint: SpeciesBlueprint) => {
    characterGenerationAbortRef.current?.abort()
    const controller = new AbortController()
    characterGenerationAbortRef.current = controller
    const requestId = ++characterGenerationRequestRef.current
    setCharacterAsset(null)
    setCharacterGenerationState('generating')
    void requestCharacterAsset(blueprint, {
      campaignId,
      signal: controller.signal,
      allowRemote: account?.mode === 'account',
    }).then(({ asset }) => {
      if (requestId !== characterGenerationRequestRef.current) return
      setCharacterAsset(asset)
      setCharacterGenerationState(asset.source !== 'local-fallback' ? 'generated' : 'fallback')
      if (asset.source !== 'local-fallback') {
        const provider = asset.source === 'ark-seedream' ? 'Seedream 5.0 Pro' : '形象模型'
        addEvent(1, '形象具象化', `${blueprint.speciesName}的角色 IP 与 ${asset.frameUrls.length || 25} 张动作帧已由${provider}生成，并归档到对象存储与角色资产库；资产 ${asset.assetId} 不参与数值裁决。`)
      }
    }).finally(() => {
      if (requestId === characterGenerationRequestRef.current) characterGenerationAbortRef.current = null
    })
  }

  const handleAwaken = (blueprint: SpeciesBlueprint) => {
    gameAudio.playCue('confirm')
    setAwakened(true)
    setSpeciesBlueprint(blueprint)
    setSurvival(createSurvivalState(blueprint, profile?.difficulty ?? 'frontier'))
    addEvent(1, '构型锁定', `${blueprint.speciesName}以蓝图 ${blueprint.checksum.toUpperCase()} 封存；${blueprint.tags.join('、')}成为权威形态。`)
    generateCharacter(blueprint)
  }

  const handleTurnCommit = (currentLayer: 2 | 3, title: string, detail: string) => {
    gameAudio.playCue('confirm')
    addEvent(currentLayer, title, detail)
  }

  const handleCommand = (command: ClusterCommandType, targetId: string, options?: { specialization?: ClusterSpecialization; route?: UnityRoute }) => {
    gameAudio.playCue(command === 'conquer' ? 'alert' : 'confirm')
    simWorker.current?.postMessage({ type: 'command', command, targetId, ...options })
  }

  const handleTechnologyResearch = (technologyId: string) => {
    gameAudio.playCue('confirm')
    simWorker.current?.postMessage({ type: 'research', technologyId })
  }

  const handleFleetRefit = (archetype: FleetArchetype, delta: -1 | 1) => {
    gameAudio.playCue('confirm')
    simWorker.current?.postMessage({ type: 'refit', archetype, delta })
  }

  const startLongCaretaker = (durationHours: 1 | 4 | 8 | 12) => {
    if (delegationState === 'starting' || delegationLease) return
    setDelegationState('starting')
    setDelegationError('')
    void createCaretakerSession({
      campaignId,
      leaseVersion: delegationLeaseVersion + 1,
      brainId: brainDirective?.brainId ?? 'player-civilization-brain',
      tick,
      state: clusterState,
      durationHours,
    }).then((session) => {
      setCaretaker(false)
      setClusterState(migrateClusterState(session.state))
      setTick(session.tick)
      setDelegationLease(toCaretakerLease(session))
      setDelegationLeaseVersion((version) => version + 1)
      setDelegationState('active')
      setRealtimeEvents((current) => [...current, `长期托管合同已由${session.directiveSource === 'model-gateway' ? 'LLM 统一大脑' : '规则大脑'}接管。`].slice(-12))
      addEvent(4, '主动长期托管', `${durationHours} 小时合同已锁定；战争与不可逆承诺未授权，服务端检查点 ${session.state.stateHash.toUpperCase()}。`, session.tick)
    }).catch((error: unknown) => {
      setDelegationState('error')
      setDelegationError(authorityErrorMessage(error))
    })
  }

  const handoffLongCaretaker = () => {
    if (!delegationLease || delegationState === 'handoff') return
    setDelegationState('handoff')
    setDelegationError('')
    void handoffCaretakerSession(delegationLease.sessionId).then((session) => {
      setClusterState(migrateClusterState(session.state))
      setTick(session.tick)
      setBrainDirective(null)
      setRealtimeEvents((current) => [...current, ...session.incidents.slice(-6).map((incident) => incident.detail)].slice(-12))
      setEvents((current) => {
        let transcript = current
        for (const incident of session.incidents) {
          transcript = appendDomainEvent(transcript, { layer: 4, title: `托管报告：${incident.title}`, detail: incident.detail, tick: incident.tick, epochYear: epochYearForElapsed(gameElapsedRef.current) }, campaignId)
        }
        transcript = appendDomainEvent(transcript, {
          layer: 4,
          title: '文明控制权交接',
          detail: `${session.commandLog.length} 条托管指令已核验；终态 ${session.state.stateHash.toUpperCase()}，回执 ${session.receipt?.receiptId ?? '待签发'}。`,
          tick: session.tick,
          epochYear: epochYearForElapsed(gameElapsedRef.current),
        }, campaignId)
        eventsRef.current = transcript
        return transcript
      })
      setDelegationLease(null)
      setDelegationState('idle')
    }).catch((error: unknown) => {
      setDelegationState('error')
      setDelegationError(authorityErrorMessage(error))
    })
  }

  const handleGalaxyCommand = (command: GalaxyCommandType, targetId?: string, options?: { ideal?: GalaxyIdeal; battlegroupId?: string }) => {
    gameAudio.playCue(command === 'campaign' ? 'alert' : 'confirm')
    galaxyWorker.current?.postMessage({ type: 'command', command, targetId, ...options })
  }

  const makeChronicleRequest = (transcript: DomainEvent[], manifestHash: string): ChronicleRequest => ({
    campaignId,
    speciesName: speciesBlueprint?.speciesName ?? traits.find((trait) => trait.id === 'species')?.label ?? '无名文明',
    inheritedTraitLabels: traits.map((trait) => trait.label),
    doctrine,
    finalIdeal: galaxyState.ending ? galaxyIdealLabels[galaxyState.ending.ideal] : '未完成终局',
    finalStateHash: galaxyState.stateHash,
    eventManifestHash: manifestHash,
    facts: transcript.map((event) => ({
      eventId: event.eventId,
      sequence: event.sequence,
      layer: event.layer,
      title: event.title,
      detail: event.detail,
      epochYear: event.epochYear,
      tick: event.tick,
    })),
  })
  const fallbackChronicle = useMemo(() => buildChronicle(
    speciesBlueprint?.speciesName ?? traits.find((trait) => trait.id === 'species')?.label ?? '无名文明',
    traits,
    doctrine,
    events,
    galaxyState.ending ? galaxyIdealLabels[galaxyState.ending.ideal] : '',
    chronicleManifestHash,
  ), [speciesBlueprint?.speciesName, traits, doctrine, events, galaxyState.ending, chronicleManifestHash])

  const requestSealedChronicle = (transcript: DomainEvent[], manifestHash: string) => {
    void requestChronicle(makeChronicleRequest(transcript, manifestHash)).then((response) => setGeneratedChronicle(response))
  }

  const requestCloudArchiveSeal = (transcript: DomainEvent[], manifestHash: string) => {
    if (cloudArchiveId || cloudArchiveSealRef.current) return
    cloudArchiveSealRef.current = true
    const archiveInput = makeChronicleRequest(transcript, manifestHash)
    void sealCampaignArchive({
      campaignId: archiveInput.campaignId,
      speciesName: archiveInput.speciesName,
      finalStateHash: archiveInput.finalStateHash,
      eventManifestHash: archiveInput.eventManifestHash,
      facts: archiveInput.facts,
    }).then((archive) => setCloudArchiveId(archive.archiveId)).catch(() => {
      // Local sealing and chronicle generation remain authoritative offline;
      // opening the chronicle later retries the optional cloud receipt.
      cloudArchiveSealRef.current = false
    })
  }

  const sealChronicle = (open: boolean) => {
    if (!galaxyState.ending) return
    if (open) setChronicleOpen(true)
    if (chronicleManifestHash) {
      requestCloudArchiveSeal(eventsRef.current, chronicleManifestHash)
      if (!generatedChronicle && !chronicleSealRef.current) {
        chronicleSealRef.current = true
        requestSealedChronicle(eventsRef.current, chronicleManifestHash)
      }
      return
    }
    if (chronicleSealRef.current) return
    chronicleSealRef.current = true
    let transcript = eventsRef.current
    if (!transcript.some((event) => event.layer === 5 && event.title === galaxyState.ending!.title)) {
      transcript = appendDomainEvent(transcript, { layer: 5, title: galaxyState.ending.title, detail: galaxyState.ending.detail, tick: galaxyState.ending.completedAtTick, epochYear: epochYearForElapsed(gameElapsedRef.current) }, campaignId)
    }
    if (!transcript.some((event) => event.layer === 5 && event.title === '文明事件档案封存')) {
      transcript = appendDomainEvent(transcript, { layer: 5, title: '文明事件档案封存', detail: `五层权威事件与终态 ${galaxyState.stateHash.toUpperCase()} 已转为不可变叙事事实。`, tick: galaxyState.ending.completedAtTick, epochYear: epochYearForElapsed(gameElapsedRef.current) }, campaignId)
    }
    const manifestHash = eventManifestHash(transcript)
    eventsRef.current = transcript
    setEvents(transcript)
    setChronicleManifestHash(manifestHash)
    requestCloudArchiveSeal(transcript, manifestHash)
    requestSealedChronicle(transcript, manifestHash)
  }

  const openChronicle = () => {
    sealChronicle(true)
  }

  useEffect(() => {
    if (!hydrated || !galaxyState.ending || chronicleManifestHash) return
    sealChronicle(false)
  // The completed campaign is sealed and sent to the narrative worker in the
  // background; opening the book is a separate user action.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, galaxyState.ending?.title, galaxyState.stateHash, chronicleManifestHash])

  const reset = () => {
    characterGenerationRequestRef.current += 1
    characterGenerationAbortRef.current?.abort()
    gameAudio.dispose()
    void clearCampaign(account?.userId).finally(() => window.location.reload())
  }
  const saveSettings = async (settings: { nickname: string; bgmVolume: number }) => {
    if (!account) return
    const next = await updatePlayerSettings(account, settings)
    setAccount(next)
    gameAudio.setMusicVolume(next.bgmVolume)
  }
  const signOut = () => {
    setSettingsOpen(false)
    gameAudio.dispose()
    void logoutPlayer(account).finally(() => window.location.reload())
  }

  if (!accountLoaded || !hydrated) return <div className="sim-loading">正在读取文明档案…</div>
  if (!account) return <AccountGateway onAuthenticated={setAccount} />
  if (!campaignStarted) return <CampaignLauncher onStart={startCampaign} />

  return <div className={`app-shell layer-${layer}`}>
    <TopBar layer={layer} resources={layer === 4 ? clusterState.resources : undefined} saveState={saveState} onNewCampaign={reset} soundEnabled={soundEnabled} onToggleSound={() => setSoundEnabled(gameAudio.toggle(layer))} campaignName={profile?.civilizationName} difficulty={profile?.difficulty} epochYear={epochYearForElapsed(gameElapsedMs)} playerNickname={account.nickname} onOpenSettings={() => setSettingsOpen(true)} />
    <LayerRail active={layer} unlocked={unlocked} />

    {layer === 1 && <Suspense fallback={<div className="sim-loading">正在唤醒初代生命…</div>}><SpeciesForge picks={picks} awakened={awakened} survival={survival} characterAsset={characterAsset} generationState={characterGenerationState} canGenerateRemotely={account.mode === 'account'} onPick={chooseComponent} onAwaken={handleAwaken} onRegenerate={generateCharacter} onSurvivalAction={handleSurvival} onRecoverSurvival={recoverSurvival} onComplete={(blueprint) => { setSpeciesBlueprint(blueprint); setLastStats(blueprint.stats); requestTransition(2, '第一次繁殖', `${blueprint.speciesName}完成稳定延续；镜头拉出，它只是原始星球无数物种中的一支。`, { id: 'species', label: blueprint.speciesName, detail: `${blueprint.tags.join('、')}；蓝图 ${blueprint.checksum.toUpperCase()}。`, tone: 'cyan' }) }} /></Suspense>}
    {layer === 2 && <Suspense fallback={<div className="sim-loading">正在展开部落棋盘…</div>}><TurnCouncil layer={2} state={tribeState} speciesBlueprint={speciesBlueprint} doctrine={doctrine} onDoctrine={setDoctrine} onStateChange={setTribeState} onCommit={(title, detail) => handleTurnCommit(2, title, detail)} onComplete={() => { const social = dominantSocialAxis(tribeState); const label = social === 'lawful' ? '守序共同体' : social === 'chaotic' ? '自组织盟群' : '均衡盟约'; requestTransition(3, '部落合一', `零散氏族以${label}成为同一段可以自我叙述的历史。`, { id: 'society', label, detail: `社会倾向由 ${tribeState.reports.length} 次议事结算形成。`, tone: 'green' }) }} /></Suspense>}
    {layer === 3 && <Suspense fallback={<div className="sim-loading">正在展开母星议程…</div>}><TurnCouncil layer={3} state={homeworldState} speciesBlueprint={speciesBlueprint} doctrine={doctrine} onDoctrine={setDoctrine} onStateChange={setHomeworldState} onCommit={(title, detail) => handleTurnCommit(3, title, detail)} onComplete={() => requestTransition(4, '挣脱重力', `第一艘${doctrine || '星际'}飞船升空，母星塌缩为首都节点。`, { id: 'ascension', label: doctrine || '未定范式', detail: '决定星际时代生产、航行与战斗的基本语言。', tone: 'violet' })} /></Suspense>}
    {layer === 4 && <Suspense fallback={<div className="sim-loading">正在部署星团模拟器…</div>}><StarMap cluster={clusterState} selected={selectedSystem} caretaker={caretaker} tick={tick} events={realtimeEvents} brain={brainDirective} delegation={delegationLease} delegationState={delegationState} delegationError={delegationError} onSelect={setSelectedSystem} onCommand={handleCommand} onOpenStrategy={() => setTechFleetOpen(true)} onCaretaker={() => setCaretaker((value) => !value)} onStartDelegation={startLongCaretaker} onHandoff={handoffLongCaretaker} onComplete={() => { const route = dominantUnityRoute(clusterState); requestTransition(5, '星团归一', `所有同源文明以${unityRouteLabels[route]}路线进入共同体；星团塌缩为星系地图上的发光符号。`, { id: 'unification', label: `${unityRouteLabels[route]}统一`, detail: `优势与代价由星团行动累计形成；权威状态 ${clusterState.stateHash.toUpperCase()}。`, tone: 'gold' }) }} /></Suspense>}
    {layer === 5 && <Suspense fallback={<div className="sim-loading">正在部署星系终局模拟器…</div>}><GalaxyFinale galaxy={galaxyState} traits={traits} events={events} realtimeEvents={galaxyRealtimeEvents} selected={selectedGalaxy} tick={galaxyTick} archiveHash={chronicleManifestHash} cloudArchiveId={cloudArchiveId} onSelect={setSelectedGalaxy} onCommand={handleGalaxyCommand} onComplete={openChronicle} /></Suspense>}

    <div className="legacy-strip"><Database size={14} /><span>文明传承</span>{traits.length ? traits.map((trait) => <em className={trait.tone} key={trait.id}>{trait.label}</em>) : <small>你的第一次选择将在这里留下词条。</small>}{lastStats && <b>{speciesBlueprint?.speciesName ?? '初代生命'} · {lastStats.vitality} HP</b>}</div>

    {transitionTo && <TransitionOverlay from={layer} to={transitionTo} onContinue={() => { setLayer(transitionTo); setTransitionTo(null) }} />}
    {chronicleOpen && <ChronicleModal title={generatedChronicle?.title ?? '《文明创世史》'} source={generatedChronicle?.source} chronicle={generatedChronicle?.paragraphs.map((paragraph) => paragraph.text) ?? fallbackChronicle} events={events} manifestHash={chronicleManifestHash} cloudArchiveId={cloudArchiveId} finalStateHash={galaxyState.stateHash} onClose={() => setChronicleOpen(false)} onRestart={reset} />}
    {settingsOpen && <SettingsModal account={account} onClose={() => setSettingsOpen(false)} onSave={saveSettings} onLogout={signOut} onOpenBalance={() => { setSettingsOpen(false); setBalanceLabOpen(true) }} />}
    {balanceLabOpen && <Suspense fallback={<div className="balance-lab-loading">正在编译数值实验室…</div>}><BalanceLab currentPicks={picks} doctrine={doctrine} onClose={() => setBalanceLabOpen(false)} /></Suspense>}
    {techFleetOpen && layer === 4 && <Suspense fallback={<div className="balance-lab-loading">正在展开科技网络…</div>}><TechFleetLab cluster={clusterState} onResearch={handleTechnologyResearch} onRefit={handleFleetRefit} onClose={() => setTechFleetOpen(false)} /></Suspense>}
  </div>
}

function TransitionOverlay({ from, to, onContinue }: { from: LayerId; to: LayerId; onContinue: () => void }) {
  return <div className="transition-overlay" role="dialog" aria-modal="true"><div className="collapse-sun"><i /><i /><i /></div><div className="transition-copy"><span>尺度跃迁</span><h1>{layerMeta[from].noun}塌缩为<br /><strong>一个发光节点</strong></h1><p>你失去了微观控制，却保留了选择的后果。</p><button className="primary-action" onClick={onContinue}>看见第 {to} 层 · {layerMeta[to].name}<ChevronRight size={17} /></button></div></div>
}

function ChronicleModal({ title, source, chronicle, events, manifestHash, cloudArchiveId, finalStateHash, onClose, onRestart }: { title: string; source?: ChronicleResponse['source']; chronicle: string[]; events: DomainEvent[]; manifestHash: string; cloudArchiveId: string; finalStateHash: string; onClose: () => void; onRestart: () => void }) {
  const sourceLabel = source === 'model-gateway' ? '受审计模型编织' : source === 'local-fallback' ? '本地确定性编织' : '正在核验事实锚点'
  return <div className="chronicle-modal" role="dialog" aria-modal="true"><section><button className="modal-close" onClick={onClose} aria-label="关闭"><X size={19} /></button><div className="chronicle-title"><BookOpenText size={24} /><span>{sourceLabel} · {events.length} 条权威事实</span></div><h1>{title}</h1><div className="chronicle-body">{chronicle.map((paragraph, index) => <p key={index}>{paragraph}</p>)}</div><section className="chronicle-timeline" aria-label="完整五层事件年表"><div><span>完整事件年表</span><b>从第一具生命到星系终局，所有事实按文明历串为一部历史</b></div>{events.map((event) => <article key={event.eventId}><time>纪元{String(event.epochYear).padStart(4, '0')}年</time><strong>第 {event.layer} 层 · {event.title}</strong><p>{event.detail}</p></article>)}</section><div className="chronicle-facts"><span>事实锚点 · 档案 {manifestHash.toUpperCase() || '封存中'} · 终态 {finalStateHash.toUpperCase()}{cloudArchiveId ? ` · 云签 ${cloudArchiveId.toUpperCase()}` : ''}</span>{events.slice(-5).map((event) => <b key={event.eventId}>#{event.sequence} · 纪元{String(event.epochYear).padStart(4, '0')}年 · 第 {event.layer} 层 · {event.title}</b>)}</div><button className="restart-button" onClick={onRestart}><RotateCcw size={16} /> 创造另一部文明史</button></section></div>
}

function buildChronicle(speciesName: string, traits: Trait[], doctrine: string, events: DomainEvent[], finalIdeal: string, manifestHash: string) {
  const lineage = traits.map((trait) => trait.label).join('、') || '尚未命名的词条'
  const first = events.find((event) => event.layer === 1)?.title ?? '构型锁定'
  const tribe = events.find((event) => event.layer === 2)?.title ?? '共同节律'
  const cluster = events.find((event) => event.layer === 4 && event.title === '星团归一')?.title
    ?? events.find((event) => event.layer === 4)?.title
    ?? '星团归一'
  return [
    `最初，${speciesName}在没有名字的世界里以“${first}”回答了世界。它们把抽象构型变成可以繁衍的身体，也把代价一同写入血脉。`,
    `后来，${tribe}让孤立的个体拥有了共同的时间。它们选择${doctrine || '尚未命名的飞升范式'}，并把母星的重力改写成向外的愿望。`,
    `当${cluster}发生时，旧日的疆域缩成一点蓝白色的光。那不是遗失，而是文明将${lineage}带入更大尺度的证据。`,
    `最终，“${finalIdeal || '未命名理念'}”没有简单征服星系，而是让每一条航道都保留着这部创世史的一句事实。事件档案 ${manifestHash.toUpperCase() || '正在封存'} 让这段神话可以被重新核验。`,
  ]
}

function authorityErrorMessage(error: unknown) {
  const code = error instanceof Error ? error.message : 'authority_unavailable'
  if (code === 'caretaker_state_hash_mismatch') return '服务端重放结果与本地检查点不一致；托管没有开始。'
  if (code === 'caretaker_session_not_found') return '服务端找不到这份租约；当前内存原型可能已经重启。'
  if (code === 'caretaker_lease_conflict') return '这个战役已有服务端托管租约，必须先完成交接。'
  if (code === 'caretaker_lease_version_stale') return '租约版本已经过期，请刷新战役状态后重试。'
  if (code === 'authority_api_disabled') return '长期托管服务已由环境配置关闭。'
  if (code.startsWith('authority_http_') || code === 'Failed to fetch') return '无法连接长期托管服务，本地战局仍保持安全。'
  return `长期托管未能完成：${code}`
}

function createCampaignId() {
  const randomPart = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
  return `campaign-${randomPart}`
}

function migrateCampaignProfile(saved: CampaignProfile | undefined): CampaignProfile {
  const difficulty = saved?.difficulty === 'origin' || saved?.difficulty === 'abyss' ? saved.difficulty : 'frontier'
  const civilizationName = typeof saved?.civilizationName === 'string' && saved.civilizationName.trim()
    ? saved.civilizationName.trim().slice(0, 18)
    : '未命名共同体'
  const seed = typeof saved?.seed === 'number' && Number.isFinite(saved.seed) ? saved.seed >>> 0 : 0x5a17ab55
  return { schemaVersion: 1, civilizationName, difficulty, seed, startedAt: typeof saved?.startedAt === 'string' ? saved.startedAt : new Date().toISOString() }
}

function epochYearForElapsed(elapsedMs: number) {
  // 60 real seconds represent 10 civilization years. The floor makes every
  // displayed date and sealed event stable within its current in-game year.
  return Math.floor(Math.max(0, elapsedMs) / 6_000)
}
