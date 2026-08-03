import type { DoctrineAxis, FleetArchetype } from '../game/types'
import { getOpponentFleetIconStyle, getPlayerFleetIconStyle } from '../game/fleetIconAtlas'

type FactionFleetIconProps = {
  archetype: FleetArchetype
  doctrine?: DoctrineAxis
  bundleId?: string
  className?: string
}

/** A decorative, sprite-atlas backed fleet mark. Text next to it carries the accessible name. */
export function FactionFleetIcon({ archetype, doctrine, bundleId, className = '' }: FactionFleetIconProps) {
  const style = bundleId
    ? getOpponentFleetIconStyle(bundleId)
    : doctrine
      ? getPlayerFleetIconStyle(doctrine, archetype)
      : undefined
  if (!style) return null
  return <span className={`faction-fleet-icon ${className}`.trim()} style={style} aria-hidden="true" />
}
