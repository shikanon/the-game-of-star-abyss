import { Application, Container, Graphics } from 'pixi.js'
import { useEffect, useRef } from 'react'

export function PixiStarfield() {
  const hostRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    let disposed = false
    let initialized = false
    const app = new Application()
    const boot = async () => {
      await app.init({
        resizeTo: host,
        backgroundAlpha: 0,
        antialias: true,
        resolution: Math.min(window.devicePixelRatio || 1, 2),
        autoDensity: true,
      })
      initialized = true
      if (disposed) {
        app.destroy(true)
        return
      }
      host.appendChild(app.canvas)
      const field = new Container()
      app.stage.addChild(field)
      const stars = Array.from({ length: 78 }, (_, index) => {
        const dot = new Graphics()
        const radius = index % 13 === 0 ? 1.45 : 0.55 + (index % 4) * 0.18
        const color = index % 11 === 0 ? 0xc6a9ff : index % 5 === 0 ? 0x89e6ff : 0xffffff
        dot.circle(0, 0, radius).fill({ color, alpha: index % 11 === 0 ? 0.85 : 0.5 })
        dot.x = ((index * 71) % 997) / 997 * 1000
        dot.y = ((index * 131) % 761) / 761 * 720
        dot.alpha = 0.18 + ((index * 17) % 70) / 100
        field.addChild(dot)
        return { dot, phase: index * 0.39 }
      })
      let elapsed = 0
      app.ticker.add((ticker) => {
        elapsed += ticker.deltaMS / 1000
        stars.forEach(({ dot, phase }) => {
          dot.alpha = 0.22 + (Math.sin(elapsed * 0.75 + phase) + 1) * 0.19
        })
      })
    }
    void boot()
    return () => {
      disposed = true
      // React strict mode intentionally mounts, cleans up, then mounts again in
      // development. Pixi's Application cannot be destroyed before init() has
      // installed its resize plugin, so the async boot path owns that case.
      if (initialized) app.destroy(true)
    }
  }, [])

  return <div className="pixi-starfield" ref={hostRef} aria-hidden="true" />
}
