import type { DoctrineAxis, FleetArchetype } from './types'

/**
 * Presentation-only mapping for faction fleet marks.
 *
 * Player fleets always use the three archetypes from the civilization's
 * committed ascension doctrine. Each alien CivilizationBundle gets a single
 * authored warband mark. Rules remain in strategyTech.ts; this map merely
 * guarantees that visual identity follows the same stable ids.
 */
export type FleetIconAtlasId = DoctrineAxis | 'alien'

export type FleetIconCoordinate = {
  atlas: FleetIconAtlasId
  column: number
  row: number
}

type FleetIconAtlas = {
  path: string
  columns: number
  rows: number
}

export const fleetIconAtlases: Record<FleetIconAtlasId, FleetIconAtlas> = {
  biological: { path: '/assets/fleet-icons/biological-fleet-matrix-v1.webp', columns: 3, rows: 1 },
  psionic: { path: '/assets/fleet-icons/psionic-fleet-matrix-v1.webp', columns: 3, rows: 1 },
  mechanical: { path: '/assets/fleet-icons/mechanical-fleet-matrix-v1.webp', columns: 3, rows: 1 },
  alien: { path: '/assets/fleet-icons/alien-battlegroup-matrix-v1.webp', columns: 4, rows: 3 },
}

const archetypeColumns: Record<FleetArchetype, number> = {
  assault: 0,
  guard: 1,
  disruptor: 2,
}

export const playerFleetIconCoordinates: Record<DoctrineAxis, Record<FleetArchetype, FleetIconCoordinate>> = {
  biological: playerDoctrineCoordinates('biological'),
  psionic: playerDoctrineCoordinates('psionic'),
  mechanical: playerDoctrineCoordinates('mechanical'),
}

export const opponentFleetIconCoordinates: Record<string, FleetIconCoordinate> = {
  'verdigris-choir-v1': { atlas: 'alien', column: 0, row: 0 },
  'iron-continuum-v1': { atlas: 'alien', column: 1, row: 0 },
  'luminous-archive-v1': { atlas: 'alien', column: 2, row: 0 },
  'ember-synod-v1': { atlas: 'alien', column: 3, row: 0 },
  'bodiless-court-v1': { atlas: 'alien', column: 0, row: 1 },
  'gravefleet-federation-v1': { atlas: 'alien', column: 1, row: 1 },
  'probability-cloister-v1': { atlas: 'alien', column: 2, row: 1 },
  'myriad-exchange-v1': { atlas: 'alien', column: 3, row: 1 },
  'darksun-foundry-v1': { atlas: 'alien', column: 0, row: 2 },
  'pelagic-dream-v1': { atlas: 'alien', column: 1, row: 2 },
  'light-devourers-v1': { atlas: 'alien', column: 2, row: 2 },
  'threshold-monastery-v1': { atlas: 'alien', column: 3, row: 2 },
}

export type FleetIconStyle = {
  backgroundImage: string
  backgroundSize: string
  backgroundPosition: string
}

export function getPlayerFleetIconStyle(doctrine: DoctrineAxis, archetype: FleetArchetype): FleetIconStyle {
  return getFleetIconStyle(playerFleetIconCoordinates[doctrine][archetype])
}

export function getOpponentFleetIconStyle(bundleId: string): FleetIconStyle | undefined {
  const coordinate = opponentFleetIconCoordinates[bundleId]
  return coordinate ? getFleetIconStyle(coordinate) : undefined
}

export function getOpponentFleetIconCoordinate(bundleId: string) {
  return opponentFleetIconCoordinates[bundleId]
}

export function hasFleetIconCoordinate(coordinate: FleetIconCoordinate | undefined) {
  if (!coordinate) return false
  const atlas = fleetIconAtlases[coordinate.atlas]
  return coordinate.column >= 0 && coordinate.column < atlas.columns && coordinate.row >= 0 && coordinate.row < atlas.rows
}

function playerDoctrineCoordinates(doctrine: DoctrineAxis): Record<FleetArchetype, FleetIconCoordinate> {
  return {
    assault: { atlas: doctrine, column: archetypeColumns.assault, row: 0 },
    guard: { atlas: doctrine, column: archetypeColumns.guard, row: 0 },
    disruptor: { atlas: doctrine, column: archetypeColumns.disruptor, row: 0 },
  }
}

function getFleetIconStyle(coordinate: FleetIconCoordinate): FleetIconStyle {
  const atlas = fleetIconAtlases[coordinate.atlas]
  return {
    backgroundImage: `url("${atlas.path}")`,
    backgroundSize: `${atlas.columns * 100}% ${atlas.rows * 100}%`,
    backgroundPosition: `${percentage(coordinate.column, atlas.columns)}% ${percentage(coordinate.row, atlas.rows)}%`,
  }
}

function percentage(index: number, count: number) {
  return count <= 1 ? 0 : Math.round(index / (count - 1) * 100)
}
