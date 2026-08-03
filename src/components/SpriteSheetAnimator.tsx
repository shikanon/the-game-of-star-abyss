import { useEffect, useRef, useState } from 'react'

export type CharacterMotion = 'idle' | 'attack' | 'hurt' | 'death' | 'victory'

const rowByMotion: Record<CharacterMotion, number> = {
  idle: 0,
  attack: 1,
  hurt: 2,
  death: 3,
  victory: 4,
}

const frameDuration: Record<CharacterMotion, number> = {
  idle: 620,
  attack: 115,
  hurt: 135,
  death: 185,
  victory: 155,
}

type SpriteSheetAnimatorProps = {
  src: string
  motion: CharacterMotion
  className?: string
  label: string
}

/**
 * Plays one 5×5 sprite sheet row at a time. It intentionally has no canvas or
 * skeletal runtime dependency, so it is cheap enough for the mobile L1 stage.
 */
export function SpriteSheetAnimator({ src, motion, className = '', label }: SpriteSheetAnimatorProps) {
  const [frame, setFrame] = useState(0)
  const timerRef = useRef<number | null>(null)

  useEffect(() => {
    setFrame(0)
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reducedMotion) return undefined

    timerRef.current = window.setInterval(() => {
      setFrame((current) => {
        const next = motion === 'death' ? Math.min(current + 1, 4) : (current + 1) % 5
        if (motion === 'death' && next === 4 && timerRef.current !== null) {
          window.clearInterval(timerRef.current)
          timerRef.current = null
        }
        return next
      })
    }, frameDuration[motion])

    return () => {
      if (timerRef.current !== null) window.clearInterval(timerRef.current)
      timerRef.current = null
    }
  }, [motion])

  return <span
    role="img"
    aria-label={label}
    className={`sprite-sheet-animator ${className}`}
    data-animation-motion={motion}
    data-animation-frame={frame}
    style={{
      backgroundImage: `url(${src})`,
      backgroundSize: '500% 500%',
      backgroundPosition: `${frame * 25}% ${rowByMotion[motion] * 25}%`,
    }}
  />
}
