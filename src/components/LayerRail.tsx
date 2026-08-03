import { Check, CircleDot, LockKeyhole } from 'lucide-react'
import type { LayerId } from '../game/types'
import { layerMeta } from '../game/data'

export function LayerRail({ active, unlocked }: { active: LayerId; unlocked: LayerId }) {
  return <nav className="layer-rail" aria-label="文明尺度">
    {([1, 2, 3, 4, 5] as LayerId[]).map((id) => {
      const status = id < active ? 'done' : id === active ? 'active' : id <= unlocked ? 'ready' : 'locked'
      return <div className={`rail-item ${status}`} key={id}>
        <span className="rail-node">{status === 'done' ? <Check size={13} /> : status === 'locked' ? <LockKeyhole size={11} /> : <CircleDot size={13} />}</span>
        <span className="rail-label"><small>第 {id} 层</small>{layerMeta[id].name}</span>
      </div>
    })}
  </nav>
}
