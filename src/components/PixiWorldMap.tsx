import { Application, Assets, Container, Graphics, Rectangle, Sprite, Text, Texture } from 'pixi.js'
import { useEffect, useMemo, useRef } from 'react'
import { clusterEdges, clusterSystems } from '../game/clusterData'
import { getVisibleClusterSystemIds } from '../game/clusterEngine'
import { getCivilizationBundleForNode } from '../game/galaxyData'
import { isGalaxyCivilizationResolved } from '../game/galaxyEngine'
import { getOpponentFleetIconCoordinate } from '../game/fleetIconAtlas'
import type { ClusterCampaignState, DoctrineAxis, FleetArchetype, GalaxyCampaignState, GalaxyNodeDefinition } from '../game/types'

type ClusterWorldMapProps = {
  kind: 'cluster'
  cluster: ClusterCampaignState
  selectedId: string
}

type GalaxyWorldMapProps = {
  kind: 'galaxy'
  galaxy: GalaxyCampaignState
  nodes: GalaxyNodeDefinition[]
  edges: ReadonlyArray<readonly [string, string]>
  selectedId: string
  selectedBattlegroupId?: string
}

type PixiWorldMapProps = ClusterWorldMapProps | GalaxyWorldMapProps

type AtlasFrames = {
  stars: Texture[]
  planets: Texture[]
  playerFleet: Record<DoctrineAxis, Texture[]>
  alienFleet: Texture[]
}

type AnimatedCelestial = {
  art: Container
  glow: Graphics
  orbit?: Container
  selection?: Graphics
  phase: number
}

type AnimatedFleet = {
  token: Container
  baseY: number
  phase: number
}

type RoutePulse = {
  from: { x: number; y: number }
  to: { x: number; y: number }
  color: number
  phase: number
}

type WorldScene = {
  app: Application
  root: Container
  animatedCelestials: AnimatedCelestial[]
  animatedFleets: AnimatedFleet[]
  routePulses: RoutePulse[]
  pulseLayer: Graphics
  elapsedSeconds: number
  reducedMotion: boolean
}

const starAtlasUrl = '/assets/stars/star-atlas-25-v1.webp'
const planetAtlasUrl = '/assets/planets/planet-atlas-25-v1.webp'
const playerFleetAtlasUrls: Record<DoctrineAxis, string> = {
  biological: '/assets/fleet-icons/biological-fleet-matrix-v1.webp',
  psionic: '/assets/fleet-icons/psionic-fleet-matrix-v1.webp',
  mechanical: '/assets/fleet-icons/mechanical-fleet-matrix-v1.webp',
}
const alienFleetAtlasUrl = '/assets/fleet-icons/alien-battlegroup-matrix-v1.webp'
let atlasFramesPromise: Promise<AtlasFrames> | undefined

const clusterOwnerColors = {
  self: 0x9eeeff,
  neutral: 0xa7ec9c,
  rival: 0xff907c,
  unknown: 0x6d86a3,
} as const

const galaxyStanceColors = {
  shadow: 0x617b98,
  known: 0x97c8df,
  receptive: 0x9be8c8,
  hostile: 0xff8b7d,
  aligned: 0x8de5ac,
  overwritten: 0xd7a3ff,
} as const

/**
 * The map canvas owns every ambient world animation. React only supplies
 * sparse, authoritative state updates; Pixi's shared ticker moves the visual
 * entities between those updates without scheduling per-entity React renders.
 */
export function PixiWorldMap(props: PixiWorldMapProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<WorldScene | null>(null)
  const model = useMemo<PixiWorldMapProps>(() => {
    if (props.kind === 'cluster') return { kind: 'cluster', cluster: props.cluster, selectedId: props.selectedId }
    return {
      kind: 'galaxy',
      galaxy: props.galaxy,
      nodes: props.nodes,
      edges: props.edges,
      selectedId: props.selectedId,
      selectedBattlegroupId: props.selectedBattlegroupId,
    }
  }, [
    props.kind,
    props.kind === 'cluster' ? props.cluster : undefined,
    props.kind === 'cluster' ? props.selectedId : undefined,
    props.kind === 'galaxy' ? props.galaxy : undefined,
    props.kind === 'galaxy' ? props.nodes : undefined,
    props.kind === 'galaxy' ? props.edges : undefined,
    props.kind === 'galaxy' ? props.selectedId : undefined,
    props.kind === 'galaxy' ? props.selectedBattlegroupId : undefined,
  ])
  const modelRef = useRef<PixiWorldMapProps>(model)
  modelRef.current = model

  useEffect(() => {
    const host = hostRef.current
    if (!host) return undefined

    let disposed = false
    let initialized = false
    const app = new Application()
    let scene: WorldScene | null = null
    let resizeObserver: ResizeObserver | undefined
    const onVisibilityChange = () => {
      if (!scene) return
      if (document.visibilityState === 'hidden') scene.app.ticker.stop()
      else scene.app.ticker.start()
    }

    const boot = async () => {
      await app.init({
        resizeTo: host,
        backgroundAlpha: 0,
        antialias: true,
        // Match the mobile rendering baseline. A future quality setting may
        // opt into 2x DPR, but map motion should default to the safer budget.
        resolution: Math.min(window.devicePixelRatio || 1, 1.5),
        autoDensity: true,
        preference: 'webgl',
      })
      initialized = true
      if (disposed) {
        app.destroy(true)
        return
      }

      host.appendChild(app.canvas)
      const atlases = await loadAtlases()
      if (disposed) {
        app.destroy(true)
        return
      }

      const root = new Container()
      app.stage.addChild(root)
      scene = {
        app,
        root,
        animatedCelestials: [],
        animatedFleets: [],
        routePulses: [],
        pulseLayer: new Graphics(),
        elapsedSeconds: 0,
        reducedMotion: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
      }
      sceneRef.current = scene
      app.ticker.maxFPS = 60
      app.ticker.minFPS = 30
      app.ticker.add((ticker) => tickWorld(scene!, ticker.deltaMS / 1_000))
      renderWorld(scene, modelRef.current, atlases, host.clientWidth, host.clientHeight)

      resizeObserver = new ResizeObserver(() => {
        if (scene) renderWorld(scene, modelRef.current, atlases, host.clientWidth, host.clientHeight)
      })
      resizeObserver.observe(host)
      document.addEventListener('visibilitychange', onVisibilityChange)
    }

    void boot()
    return () => {
      disposed = true
      resizeObserver?.disconnect()
      document.removeEventListener('visibilitychange', onVisibilityChange)
      sceneRef.current = null
      if (initialized) app.destroy(true)
    }
  }, [])

  useEffect(() => {
    const scene = sceneRef.current
    const host = hostRef.current
    if (!scene || !host) return
    void loadAtlases().then((atlases) => {
      if (sceneRef.current === scene) renderWorld(scene, model, atlases, host.clientWidth, host.clientHeight)
    })
  }, [model])

  return <div ref={hostRef} className={`pixi-world-map pixi-world-map-${props.kind}`} data-world-renderer={props.kind} aria-hidden="true" />
}

async function loadAtlases(): Promise<AtlasFrames> {
  // Crop each atlas once per page lifetime. A map selection only rebuilds
  // display objects; it must not allocate another 50 Texture wrappers.
  atlasFramesPromise ??= Promise.all([
    Assets.load(starAtlasUrl).catch(() => Texture.WHITE) as Promise<Texture>,
    Assets.load(planetAtlasUrl).catch(() => Texture.WHITE) as Promise<Texture>,
    Assets.load(playerFleetAtlasUrls.biological).catch(() => Texture.WHITE) as Promise<Texture>,
    Assets.load(playerFleetAtlasUrls.psionic).catch(() => Texture.WHITE) as Promise<Texture>,
    Assets.load(playerFleetAtlasUrls.mechanical).catch(() => Texture.WHITE) as Promise<Texture>,
    Assets.load(alienFleetAtlasUrl).catch(() => Texture.WHITE) as Promise<Texture>,
  ]).then(([starAtlas, planetAtlas, biologicalFleet, psionicFleet, mechanicalFleet, alienFleet]) => ({
    stars: splitAtlasGrid(starAtlas, 5, 5),
    planets: splitAtlasGrid(planetAtlas, 5, 5),
    playerFleet: {
      biological: splitAtlasGrid(biologicalFleet, 3, 1),
      psionic: splitAtlasGrid(psionicFleet, 3, 1),
      mechanical: splitAtlasGrid(mechanicalFleet, 3, 1),
    },
    alienFleet: splitAtlasGrid(alienFleet, 4, 3),
  }))
  return atlasFramesPromise
}

function splitAtlasGrid(atlas: Texture, columns: number, rows: number) {
  const width = atlas.source.width
  const height = atlas.source.height
  if (width < columns || height < rows) return Array.from({ length: columns * rows }, () => Texture.WHITE)
  const cellWidth = width / columns
  const cellHeight = height / rows
  return Array.from({ length: columns * rows }, (_, index) => new Texture({
    source: atlas.source,
    frame: new Rectangle(index % columns * cellWidth, Math.floor(index / columns) * cellHeight, cellWidth, cellHeight),
  }))
}

function renderWorld(scene: WorldScene, model: PixiWorldMapProps, atlases: AtlasFrames, width: number, height: number) {
  if (!width || !height) return
  for (const child of scene.root.removeChildren()) child.destroy({ children: true })
  scene.animatedCelestials = []
  scene.animatedFleets = []
  scene.routePulses = []

  const background = createStarfield(width, height, model.kind === 'cluster' ? 78 : 96)
  const routeLayer = new Graphics()
  const nodeLayer = new Container()
  const fleetLayer = new Container()
  scene.pulseLayer = new Graphics()
  scene.root.addChild(background.layer, routeLayer, scene.pulseLayer, nodeLayer, fleetLayer)

  if (model.kind === 'cluster') {
    renderCluster(scene, model, atlases, width, height, routeLayer, nodeLayer, fleetLayer)
  } else {
    renderGalaxy(scene, model, atlases, width, height, routeLayer, nodeLayer, fleetLayer)
  }
  scene.animatedCelestials.push(...background.stars)
}

function renderCluster(
  scene: WorldScene,
  model: ClusterWorldMapProps,
  atlases: AtlasFrames,
  width: number,
  height: number,
  routeLayer: Graphics,
  nodeLayer: Container,
  fleetLayer: Container,
) {
  const visible = new Set(getVisibleClusterSystemIds(model.cluster))
  const positionById = new Map(clusterSystems.map((system) => [system.id, mapPoint(system.x, system.y, width, height)]))

  for (const [fromId, toId] of clusterEdges) {
    if (!visible.has(fromId) || !visible.has(toId)) continue
    const from = positionById.get(fromId)!
    const to = positionById.get(toId)!
    const fromState = model.cluster.systems[fromId]
    const toState = model.cluster.systems[toId]
    const known = fromState.status !== 'unknown' && toState.status !== 'unknown'
    routeLayer.moveTo(from.x, from.y).lineTo(to.x, to.y).stroke({
      color: known ? 0x76bdff : 0x5d738f,
      width: known ? 1.5 : 1,
      alpha: known ? 0.5 : 0.25,
    })
    if (known) scene.routePulses.push({ from, to, color: 0x8deeff, phase: routePhase(`${fromId}:${toId}`) })
  }

  for (const definition of clusterSystems) {
    if (!visible.has(definition.id)) continue
    const state = model.cluster.systems[definition.id]
    const point = positionById.get(definition.id)!
    const color = clusterOwnerColors[state.owner]
    const node = createClusterNode({
      definition,
      state,
      point,
      color,
      active: definition.id === model.selectedId,
      atlasIndex: atlasIndex(model.cluster.seed, definition.id, 0x51f15e),
      planetIndices: [0, 1, 2].map((slot) => atlasIndex(model.cluster.seed, definition.id, 0x9e3779b9 ^ slot * 0x45d9f3b)),
      atlases,
    })
    nodeLayer.addChild(node.container)
    scene.animatedCelestials.push(node.animation)
  }

  const fleetAnchor = positionById.get(model.selectedId) ?? positionById.get('astraea')!
  const doctrine = model.cluster.technology?.doctrine ?? 'biological'
  const archetype = dominantFleetArchetype(model.cluster.fleetComposition)
  const fleet = createFleetToken(fleetAnchor.x + 22, fleetAnchor.y - 28, 0xb4f4ff, '先驱之触', false, atlases.playerFleet[doctrine][fleetFrameIndex(archetype)])
  fleetLayer.addChild(fleet.token)
  scene.animatedFleets.push(fleet)
}

function renderGalaxy(
  scene: WorldScene,
  model: GalaxyWorldMapProps,
  atlases: AtlasFrames,
  width: number,
  height: number,
  routeLayer: Graphics,
  nodeLayer: Container,
  fleetLayer: Container,
) {
  const positionById = new Map(model.nodes.map((node) => [node.id, mapPoint(node.x, node.y, width, height)]))
  for (const [fromId, toId] of model.edges) {
    const from = positionById.get(fromId)
    const to = positionById.get(toId)
    if (!from || !to) continue
    const known = model.galaxy.nodes[fromId].discovered && model.galaxy.nodes[toId].discovered
    routeLayer.moveTo(from.x, from.y).lineTo(to.x, to.y).stroke({
      color: known ? 0x5dbced : 0x5b738f,
      width: known ? 1.4 : 1,
      alpha: known ? 0.45 : 0.2,
    })
    if (known) scene.routePulses.push({ from, to, color: 0x7ce6ff, phase: routePhase(`${fromId}:${toId}`) })
  }

  for (const definition of model.nodes) {
    const state = model.galaxy.nodes[definition.id]
    const point = positionById.get(definition.id)!
    const resolved = isGalaxyCivilizationResolved(model.galaxy, definition.id)
    const color = resolved ? 0x8ee5ad : galaxyStanceColors[state.stance]
    const bundle = state.discovered ? getCivilizationBundleForNode(definition.id) : undefined
    const fleetCoordinate = bundle ? getOpponentFleetIconCoordinate(bundle.bundleId) : undefined
    const node = createGalaxyNode({
      definition,
      state,
      point,
      color,
      active: definition.id === model.selectedId,
      resolved,
      atlasIndex: atlasIndex(model.galaxy.seed, definition.id, 0x2039a5),
      fleetTexture: fleetCoordinate ? atlases.alienFleet[fleetCoordinate.row * 4 + fleetCoordinate.column] : undefined,
      atlases,
    })
    nodeLayer.addChild(node.container)
    scene.animatedCelestials.push(node.animation)
  }

  model.galaxy.battlegroups.forEach((group, index) => {
    const anchor = positionById.get(group.nodeId)
    if (!anchor) return
    const selected = group.id === model.selectedBattlegroupId
    const doctrine = model.galaxy.technology?.doctrine ?? 'biological'
    const fleet = createFleetToken(anchor.x + index * 20 - 10, anchor.y - 30, selected ? 0xffe6a0 : 0xd1bd79, String(group.integrity), selected, atlases.playerFleet[doctrine][fleetFrameIndex(group.archetype ?? 'assault')])
    fleet.token.alpha = group.integrity <= 20 ? 0.35 : 1
    fleetLayer.addChild(fleet.token)
    scene.animatedFleets.push(fleet)
  })
}

function createStarfield(width: number, height: number, count: number) {
  const layer = new Container()
  const stars: AnimatedCelestial[] = []
  for (let index = 0; index < count; index += 1) {
    const sprite = new Sprite(Texture.WHITE)
    const radius = index % 13 === 0 ? 1.5 : 0.5 + index % 4 * 0.18
    const color = index % 11 === 0 ? 0xc6a9ff : index % 5 === 0 ? 0x89e6ff : 0xffffff
    sprite.tint = color
    sprite.anchor.set(.5)
    sprite.width = radius * 2
    sprite.height = radius * 2
    sprite.x = hashUnit(index * 71) * width
    sprite.y = hashUnit(index * 131) * height
    sprite.alpha = 0.18 + hashUnit(index * 17) * 0.4
    layer.addChild(sprite)
    const glow = new Graphics().circle(0, 0, radius * 3.5).fill({ color, alpha: 0.06 })
    glow.x = sprite.x
    glow.y = sprite.y
    layer.addChild(glow)
    stars.push({ art: sprite, glow, phase: index * 0.39 })
  }
  return { layer, stars }
}

function createClusterNode(input: {
  definition: typeof clusterSystems[number]
  state: ClusterCampaignState['systems'][string]
  point: { x: number; y: number }
  color: number
  active: boolean
  atlasIndex: number
  planetIndices: number[]
  atlases: AtlasFrames
}) {
  const container = new Container({ x: input.point.x, y: input.point.y })
  const radius = input.definition.major ? 16 : 11
  const glow = new Graphics().circle(0, 0, radius * 3.1).fill({ color: input.color, alpha: input.state.status === 'unknown' ? 0.045 : 0.12 })
  container.addChild(glow)
  const orbit = new Container()
  if (input.state.status !== 'unknown') {
    orbit.addChild(new Graphics().ellipse(0, 0, radius * 2.7, radius * 1.05).stroke({ color: input.color, width: 1, alpha: 0.42 }))
    input.planetIndices.forEach((index, planetIndex) => {
      const angle = Math.PI * 2 / 3 * planetIndex + .45
      const planet = circularSprite(input.atlases.planets[index], input.definition.major ? 7 : 5)
      planet.art.x = Math.cos(angle) * radius * 2.7
      planet.art.y = Math.sin(angle) * radius * 1.05
      orbit.addChild(planet.art)
    })
    container.addChild(orbit)
  }

  let art: Container
  if (input.state.status === 'unknown') {
    art = new Container()
    const unknown = new Graphics().circle(0, 0, radius * .8).fill({ color: 0x30455d, alpha: .95 })
    const question = new Text({ text: '?', style: { fill: 0xb0c3d7, fontFamily: 'DM Mono, monospace', fontSize: input.definition.major ? 15 : 10, fontWeight: '700' } })
    question.anchor.set(.5)
    art.addChild(unknown, question)
  } else {
    art = circularSprite(input.atlases.stars[input.atlasIndex], radius * 2).art
  }
  container.addChild(art)
  const core = new Graphics().circle(0, 0, Math.max(2, radius * .28)).fill({ color: 0xf2fbff, alpha: .62 })
  core.blendMode = 'add'
  container.addChild(core)

  let selection: Graphics | undefined
  if (input.active) {
    selection = new Graphics().circle(0, 0, radius * 3.75).stroke({ color: 0xe1f7ff, width: 1.4, alpha: .9 })
    container.addChild(selection)
  }
  const name = input.state.status === 'unknown' ? '未知信号' : input.definition.name
  const label = createLabel(name, 9, input.color)
  label.y = radius * 3.5
  container.addChild(label)
  if (input.definition.major || input.active) {
    const stateLabel = createLabel(input.state.status === 'unknown' ? '待探索' : clusterStatusLabel(input.state.status), 7, 0xa8c5dc)
    stateLabel.y = radius * 3.5 + 11
    container.addChild(stateLabel)
  }
  return {
    container,
    animation: { art, glow, orbit, selection, phase: routePhase(input.definition.id) },
  }
}

function createGalaxyNode(input: {
  definition: GalaxyNodeDefinition
  state: GalaxyCampaignState['nodes'][string]
  point: { x: number; y: number }
  color: number
  active: boolean
  resolved: boolean
  atlasIndex: number
  fleetTexture?: Texture
  atlases: AtlasFrames
}) {
  const container = new Container({ x: input.point.x, y: input.point.y })
  const radius = input.definition.kind === 'relay' ? 6 : input.definition.kind === 'core' ? 17 : 14
  const glow = new Graphics().circle(0, 0, radius * 3.5).fill({ color: input.color, alpha: input.definition.kind === 'relay' ? .06 : .13 })
  container.addChild(glow)
  const orbit = new Container()
  let art: Container
  if (input.definition.kind === 'relay') {
    art = new Container()
    art.addChild(new Graphics().circle(0, 0, radius).fill({ color: input.color, alpha: .94 }))
  } else if (input.definition.kind === 'civilization' && !input.state.discovered) {
    art = new Container()
    art.addChild(new Graphics().circle(0, 0, radius).fill({ color: 0x233750, alpha: .96 }))
    const question = new Text({ text: '?', style: { fill: 0xb8c8d8, fontFamily: 'DM Mono, monospace', fontSize: 13, fontWeight: '700' } })
    question.anchor.set(.5)
    art.addChild(question)
  } else {
    art = circularSprite(input.atlases.stars[input.atlasIndex], radius * 2).art
    orbit.addChild(new Graphics().ellipse(0, 0, radius * 2.4, radius).stroke({ color: input.color, width: 1, alpha: .3 }))
    const planet = circularSprite(input.atlases.planets[(input.atlasIndex + 7) % 25], 5)
    planet.art.x = radius * 2.4
    orbit.addChild(planet.art)
    container.addChild(orbit)
  }
  if (input.fleetTexture) {
    const fleetArt = new Container()
    const badge = new Sprite(input.fleetTexture)
    badge.anchor.set(.5)
    badge.width = radius * 2.45
    badge.height = radius * 2.45
    badge.alpha = input.resolved ? .7 : .96
    fleetArt.addChild(art, badge)
    art = fleetArt
  }
  container.addChild(art)
  const center = new Graphics().circle(0, 0, Math.max(2, radius * .25)).fill({ color: input.resolved ? 0xe6ffef : 0xf3fbff, alpha: .65 })
  center.blendMode = 'add'
  container.addChild(center)
  let selection: Graphics | undefined
  if (input.active) {
    selection = new Graphics().circle(0, 0, radius * 3.6).stroke({ color: 0xe8f8ff, width: 1.3, alpha: .9 })
    container.addChild(selection)
  }
  const name = input.definition.kind === 'civilization' && !input.state.discovered ? '未知自传' : input.definition.name
  const label = createLabel(name, input.definition.kind === 'relay' ? 7 : 9, input.color)
  label.y = radius * 3.2
  container.addChild(label)
  if (input.definition.kind !== 'relay') {
    const status = createLabel(input.resolved ? '结算完成' : input.definition.subtitle, 6.5, 0x90a8bf)
    status.y = radius * 3.2 + 10
    container.addChild(status)
  }
  return { container, animation: { art, glow, orbit: orbit.children.length ? orbit : undefined, selection, phase: routePhase(input.definition.id) } }
}

function circularSprite(texture: Texture, diameter: number) {
  const art = new Container()
  const sprite = new Sprite(texture)
  sprite.anchor.set(.5)
  sprite.width = diameter
  sprite.height = diameter
  const mask = new Graphics().circle(0, 0, Math.max(1, diameter / 2 - .5)).fill(0xffffff)
  sprite.mask = mask
  art.addChild(sprite, mask)
  return { art, sprite }
}

function createFleetToken(x: number, y: number, color: number, label: string, selected = false, texture?: Texture) {
  const token = new Container({ x, y })
  const halo = new Graphics().circle(0, 0, selected ? 13 : 10).fill({ color, alpha: selected ? .19 : .11 })
  const ship = texture
    ? new Sprite(texture)
    : new Graphics()
      .poly([0, -8, 6, 4, 0, 8, -6, 4])
      .fill({ color, alpha: .96 })
      .poly([0, -4, 2.5, 3, 0, 5, -2.5, 3])
      .fill({ color: 0xf8fcff, alpha: .95 })
  if (ship instanceof Sprite) {
    ship.anchor.set(.5)
    ship.width = selected ? 27 : 23
    ship.height = selected ? 27 : 23
  }
  const text = new Text({ text: label, style: { fill: color, fontFamily: 'DM Mono, monospace', fontSize: 7, fontWeight: '700' } })
  text.anchor.set(.5, 0)
  text.y = 10
  token.addChild(halo, ship, text)
  return { token, baseY: y, phase: routePhase(label) }
}

function dominantFleetArchetype(composition: ClusterCampaignState['fleetComposition']): FleetArchetype {
  const safe = composition ?? { assault: 4, guard: 4, disruptor: 4 }
  return (Object.keys(safe) as FleetArchetype[]).sort((left, right) => safe[right] - safe[left] || left.localeCompare(right))[0]
}

function fleetFrameIndex(archetype: FleetArchetype) {
  return ({ assault: 0, guard: 1, disruptor: 2 })[archetype]
}

function tickWorld(scene: WorldScene, deltaSeconds: number) {
  if (scene.reducedMotion) return
  scene.elapsedSeconds += Math.min(deltaSeconds, .05)
  const time = scene.elapsedSeconds
  for (const celestial of scene.animatedCelestials) {
    const breath = 1 + Math.sin(time * .78 + celestial.phase) * .075
    celestial.art.scale.set(breath)
    celestial.glow.scale.set(1 + Math.sin(time * .78 + celestial.phase) * .16)
    celestial.glow.alpha = .055 + (Math.sin(time * .78 + celestial.phase) + 1) * .055
    if (celestial.orbit) celestial.orbit.rotation += deltaSeconds * .18
    if (celestial.selection) celestial.selection.alpha = .5 + (Math.sin(time * 2 + celestial.phase) + 1) * .2
  }
  for (const fleet of scene.animatedFleets) {
    fleet.token.y = fleet.baseY + Math.sin(time * 1.8 + fleet.phase) * 4
    fleet.token.rotation = Math.sin(time * 1.4 + fleet.phase) * .05
  }
  scene.pulseLayer.clear()
  for (const pulse of scene.routePulses) {
    const progress = (time * .085 + pulse.phase) % 1
    const x = pulse.from.x + (pulse.to.x - pulse.from.x) * progress
    const y = pulse.from.y + (pulse.to.y - pulse.from.y) * progress
    scene.pulseLayer.circle(x, y, 1.8).fill({ color: pulse.color, alpha: .75 })
  }
}

function createLabel(text: string, size: number, color: number) {
  const label = new Text({ text, style: { fill: color, fontFamily: 'Noto Serif SC, PingFang SC, sans-serif', fontSize: size, fontWeight: '500', align: 'center' } })
  label.anchor.set(.5, 0)
  return label
}

function mapPoint(x: number, y: number, width: number, height: number) {
  return { x: width * x / 100, y: height * y / 100 }
}

function atlasIndex(seed: number, id: string, salt: number) {
  let hash = (seed ^ salt) >>> 0
  for (const character of id) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619)
  return (hash >>> 0) % 25
}

function routePhase(value: string) {
  let hash = 2166136261
  for (const character of value) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619)
  return (hash >>> 0) / 4_294_967_296
}

function hashUnit(value: number) {
  const hashed = Math.imul(value ^ value >>> 16, 0x45d9f3b)
  return (hashed >>> 0) / 4_294_967_296
}

function clusterStatusLabel(status: ClusterCampaignState['systems'][string]['status']) {
  return ({ surveyed: '已勘探', outpost: '前哨', colony: '整合区', developed: '专业化节点', unknown: '待探索' })[status]
}
