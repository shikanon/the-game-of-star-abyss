/**
 * Runtime mapping for the generated technology icon matrices.
 *
 * The atlas images are presentation assets only: battle rules remain driven
 * by `strategyTech.ts`. A node receives one exact `(column, row)` cell, so
 * adding a node cannot accidentally display a neighbouring technology icon.
 */
export type TechnologyIconAtlasId = 'biological' | 'psionic' | 'mechanical' | 'lineage'

export type TechnologyIconCoordinate = {
  atlas: TechnologyIconAtlasId
  column: number
  row: number
}

type TechnologyIconAtlas = {
  path: string
  columns: number
  rows: number
}

export const technologyIconAtlases: Record<TechnologyIconAtlasId, TechnologyIconAtlas> = {
  biological: { path: '/assets/tech-icons/biological-tech-matrix-v1.webp', columns: 3, rows: 3 },
  psionic: { path: '/assets/tech-icons/psionic-tech-matrix-v1.webp', columns: 3, rows: 3 },
  mechanical: { path: '/assets/tech-icons/mechanical-tech-matrix-v1.webp', columns: 3, rows: 3 },
  lineage: { path: '/assets/tech-icons/lineage-tech-matrix-v1.webp', columns: 3, rows: 1 },
}

export const technologyIconCoordinates: Record<string, TechnologyIconCoordinate> = {
  'bio-gene-weave': { atlas: 'biological', row: 0, column: 0 },
  'bio-regenerative-hull': { atlas: 'biological', row: 0, column: 1 },
  'bio-eternal-metabolism': { atlas: 'biological', row: 0, column: 2 },
  'bio-living-thruster': { atlas: 'biological', row: 1, column: 0 },
  'bio-hunter-nerve': { atlas: 'biological', row: 1, column: 1 },
  'bio-pack-ambush': { atlas: 'biological', row: 1, column: 2 },
  'bio-spore-sense': { atlas: 'biological', row: 2, column: 0 },
  'bio-symbiotic-compute': { atlas: 'biological', row: 2, column: 1 },
  'bio-ecology-jump': { atlas: 'biological', row: 2, column: 2 },

  'psi-omen-array': { atlas: 'psionic', row: 0, column: 0 },
  'psi-probability-route': { atlas: 'psionic', row: 0, column: 1 },
  'psi-first-collapse': { atlas: 'psionic', row: 0, column: 2 },
  'psi-mind-chorus': { atlas: 'psionic', row: 1, column: 0 },
  'psi-aegis': { atlas: 'psionic', row: 1, column: 1 },
  'psi-collective-will': { atlas: 'psionic', row: 1, column: 2 },
  'psi-rift-resonance': { atlas: 'psionic', row: 2, column: 0 },
  'psi-phase-projection': { atlas: 'psionic', row: 2, column: 1 },
  'psi-void-tempest': { atlas: 'psionic', row: 2, column: 2 },

  'mech-autonomous-foundry': { atlas: 'mechanical', row: 0, column: 0 },
  'mech-swarm-control': { atlas: 'mechanical', row: 0, column: 1 },
  'mech-saturation-strike': { atlas: 'mechanical', row: 0, column: 2 },
  'mech-standard-dock': { atlas: 'mechanical', row: 1, column: 0 },
  'mech-self-repair-armor': { atlas: 'mechanical', row: 1, column: 1 },
  'mech-zero-loss-wall': { atlas: 'mechanical', row: 1, column: 2 },
  'mech-quantum-radar': { atlas: 'mechanical', row: 2, column: 0 },
  'mech-cognitive-jam': { atlas: 'mechanical', row: 2, column: 1 },
  'mech-predictive-lock': { atlas: 'mechanical', row: 2, column: 2 },

  'lineage-verdant-spore-logistics': { atlas: 'lineage', row: 0, column: 0 },
  'lineage-redline-formation': { atlas: 'lineage', row: 0, column: 1 },
  'lineage-stillness-null-signal': { atlas: 'lineage', row: 0, column: 2 },
}

export type TechnologyIconStyle = {
  backgroundImage: string
  backgroundSize: string
  backgroundPosition: string
}

export function getTechnologyIconStyle(technologyId: string): TechnologyIconStyle | undefined {
  const coordinate = technologyIconCoordinates[technologyId]
  if (!coordinate) return undefined
  const atlas = technologyIconAtlases[coordinate.atlas]
  return {
    backgroundImage: `url("${atlas.path}")`,
    backgroundSize: `${atlas.columns * 100}% ${atlas.rows * 100}%`,
    backgroundPosition: `${percentage(coordinate.column, atlas.columns)}% ${percentage(coordinate.row, atlas.rows)}%`,
  }
}

export function hasTechnologyIconCoordinate(technologyId: string) {
  const coordinate = technologyIconCoordinates[technologyId]
  if (!coordinate) return false
  const atlas = technologyIconAtlases[coordinate.atlas]
  return coordinate.column >= 0 && coordinate.column < atlas.columns && coordinate.row >= 0 && coordinate.row < atlas.rows
}

function percentage(index: number, count: number) {
  return count <= 1 ? 0 : Math.round(index / (count - 1) * 100)
}
