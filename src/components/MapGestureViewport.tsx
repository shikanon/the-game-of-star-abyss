import { LocateFixed, Minus, Plus } from 'lucide-react'
import { useRef, type PointerEvent, type ReactNode, type WheelEvent } from 'react'

type Point = { x: number; y: number }
type Transform = { x: number; y: number; scale: number }

type MapGestureViewportProps = {
  children: ReactNode
  className?: string
  label: string
  minScale?: number
  maxScale?: number
}

const defaultTransform: Transform = { x: 0, y: 0, scale: 1 }

/**
 * Keeps the star map on the compositor while fingers move. React state is
 * intentionally avoided here: map gestures only update an inner transform,
 * which prevents a re-render of every map marker while the player pans.
 */
export function MapGestureViewport({ children, className = '', label, minScale = 0.75, maxScale = 2.4 }: MapGestureViewportProps) {
  const worldRef = useRef<HTMLDivElement>(null)
  const transformRef = useRef<Transform>({ ...defaultTransform })
  const pointersRef = useRef(new Map<number, Point>())
  const gestureRef = useRef({ mode: 'none' as 'none' | 'drag' | 'pinch', startPoint: { x: 0, y: 0 }, startCenter: { x: 0, y: 0 }, startDistance: 1, startTransform: { ...defaultTransform } })
  const movedRef = useRef(false)

  const applyTransform = (next: Transform) => {
    transformRef.current = next
    if (worldRef.current) worldRef.current.style.transform = `translate3d(${next.x}px, ${next.y}px, 0) scale(${next.scale})`
  }

  const midpointAndDistance = () => {
    const [first, second] = Array.from(pointersRef.current.values())
    if (!first || !second) return null
    return {
      center: { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 },
      distance: Math.hypot(second.x - first.x, second.y - first.y),
    }
  }

  const beginDrag = (point: Point) => {
    gestureRef.current = { mode: 'drag', startPoint: point, startCenter: point, startDistance: 1, startTransform: { ...transformRef.current } }
  }

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    const pair = midpointAndDistance()
    if (pair) {
      // Capturing a pointer before we know whether the gesture is a tap makes
      // Chromium retarget the eventual click to this viewport. That prevents
      // star-system buttons from ever receiving touch/click activation. A
      // second pointer is unambiguously a gesture, so capture is safe here.
      capturePointer(event)
      gestureRef.current = { mode: 'pinch', startPoint: pair.center, startCenter: pair.center, startDistance: pair.distance || 1, startTransform: { ...transformRef.current } }
      movedRef.current = true
    } else {
      movedRef.current = false
      beginDrag({ x: event.clientX, y: event.clientY })
    }
  }

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(event.pointerId)) return
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    const gesture = gestureRef.current
    if (gesture.mode === 'drag' && pointersRef.current.size === 1) {
      const dx = event.clientX - gesture.startPoint.x
      const dy = event.clientY - gesture.startPoint.y
      if (Math.abs(dx) + Math.abs(dy) > 5) {
        movedRef.current = true
        capturePointer(event)
      }
      applyTransform({ ...gesture.startTransform, x: gesture.startTransform.x + dx, y: gesture.startTransform.y + dy })
      return
    }
    if (gesture.mode === 'pinch') {
      capturePointer(event)
      const pair = midpointAndDistance()
      if (!pair) return
      const scale = clamp(gesture.startTransform.scale * pair.distance / gesture.startDistance, minScale, maxScale)
      applyTransform({
        scale,
        x: gesture.startTransform.x + (pair.center.x - gesture.startCenter.x),
        y: gesture.startTransform.y + (pair.center.y - gesture.startCenter.y),
      })
    }
  }

  const endPointer = (event: PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(event.pointerId)
    const remaining = Array.from(pointersRef.current.values())
    if (remaining.length === 1) beginDrag(remaining[0])
    if (!remaining.length) {
      gestureRef.current.mode = 'none'
      // Click fires after pointerup. Clear after that event so a pan never selects
      // the marker underneath the final finger.
      window.setTimeout(() => { movedRef.current = false }, 0)
    }
  }

  const zoomBy = (delta: number) => {
    const current = transformRef.current
    applyTransform({ ...current, scale: clamp(current.scale + delta, minScale, maxScale) })
  }

  const onWheel = (event: WheelEvent<HTMLDivElement>) => {
    event.preventDefault()
    zoomBy(event.deltaY > 0 ? -0.12 : 0.12)
  }

  const useToolbarAction = (event: PointerEvent<HTMLButtonElement>, action: () => void) => {
    // Apply from pointerdown. This gives touch users immediate confirmation and
    // deliberately keeps the button out of the map's drag gesture.
    event.stopPropagation()
    action()
  }

  return <div
    className={`map-gesture-viewport ${className}`}
    role="application"
    aria-label={`${label}。单指拖动星图，双指缩放；也可使用缩放按钮。`}
    onPointerDown={onPointerDown}
    onPointerMove={onPointerMove}
    onPointerUp={endPointer}
    onPointerCancel={endPointer}
    onWheel={onWheel}
    onClickCapture={(event) => {
      if ((event.target as HTMLElement).closest('.map-gesture-controls')) {
        movedRef.current = false
        return
      }
      if (!movedRef.current) return
      event.preventDefault()
      event.stopPropagation()
      movedRef.current = false
    }}
  >
    <div ref={worldRef} className="map-gesture-world">{children}</div>
    <div className="map-gesture-controls" aria-label="星图缩放控制">
      <button type="button" onPointerDown={(event) => useToolbarAction(event, () => zoomBy(0.2))} onClick={(event) => { if (event.detail === 0) zoomBy(0.2) }} aria-label="放大星图"><Plus size={17} /></button>
      <button type="button" onPointerDown={(event) => useToolbarAction(event, () => applyTransform({ ...defaultTransform }))} onClick={(event) => { if (event.detail === 0) applyTransform({ ...defaultTransform }) }} aria-label="重置星图位置"><LocateFixed size={16} /></button>
      <button type="button" onPointerDown={(event) => useToolbarAction(event, () => zoomBy(-0.2))} onClick={(event) => { if (event.detail === 0) zoomBy(-0.2) }} aria-label="缩小星图"><Minus size={17} /></button>
    </div>
    <span className="map-gesture-hint" aria-hidden="true">拖动星图 · 双指缩放</span>
  </div>
}

function capturePointer(event: PointerEvent<HTMLElement>) {
  if (!event.currentTarget.hasPointerCapture(event.pointerId)) {
    event.currentTarget.setPointerCapture(event.pointerId)
  }
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value))
}
