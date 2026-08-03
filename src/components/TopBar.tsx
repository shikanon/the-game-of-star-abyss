import { Bot, Layers3, RotateCcw, Settings2, Sparkles, Volume2, VolumeX } from 'lucide-react'
import type { CampaignDifficulty, ClusterResources, LayerId } from '../game/types'
import { layerMeta } from '../game/data'

type TopBarProps = {
  layer: LayerId
  resources?: ClusterResources
  saveState?: 'loading' | 'saved' | 'error'
  onNewCampaign?: () => void
  soundEnabled?: boolean
  onToggleSound?: () => void
  campaignName?: string
  difficulty?: CampaignDifficulty
  epochYear?: number
  playerNickname?: string
  onOpenSettings?: () => void
}

export function TopBar({ layer, resources, saveState, onNewCampaign, soundEnabled = false, onToggleSound, campaignName, difficulty, epochYear = 0, playerNickname, onOpenSettings }: TopBarProps) {
  const difficultyLabel = difficulty === 'origin' ? '起源' : difficulty === 'abyss' ? '深渊' : '边境'
  return (
    <header className="topbar">
      <div className="brand-lockup" aria-label="Star Abyss">
        <span className="brand-sigil"><Sparkles size={17} /></span>
        <span>STAR ABYSS</span>
      </div>
      <div className="layer-question">
        <Layers3 size={15} />
        <span>第 {layer} 层 · {layerMeta[layer].name}</span>
        <em>{layerMeta[layer].question}</em>
      </div>
      {campaignName ? <div className="campaign-status">{campaignName} · {difficultyLabel}</div> : null}
      <div className="epoch-clock" aria-live="polite" aria-label={`文明历法：纪元 ${String(epochYear).padStart(4, '0')} 年`}><span>文明历</span><b>纪元{Math.max(0, Math.floor(epochYear)).toString().padStart(4, '0')}年</b></div>
      <div className="topbar-actions">
        {resources && <div className="resource-row">
          <span title="能源"><i className="resource-dot cyan" />{resources.energy}</span>
          <span title="材料"><i className="resource-dot green" />{resources.materials}</span>
          <span title="知识"><i className="resource-dot violet" />{resources.knowledge}</span>
          <span title="影响力"><i className="resource-dot gold" />{resources.influence}</span>
        </div>}
        {saveState && <div className={`save-state ${saveState}`}>{saveState === 'loading' ? '存档中' : saveState === 'saved' ? '本地存档已同步' : '存档待重试'}</div>}
        {onToggleSound ? <button className={`topbar-icon-button ${soundEnabled ? 'on' : ''}`} onClick={onToggleSound} aria-label={soundEnabled ? '关闭音乐与音效' : '开启音乐与音效'}>{soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}</button> : null}
        {onOpenSettings ? <button className="topbar-icon-button settings-button" onClick={onOpenSettings} aria-label="打开游戏设置" title={playerNickname ? `设置 · ${playerNickname}` : '游戏设置'}><Settings2 size={16} /></button> : null}
        {onNewCampaign ? <button className="speed-button new-campaign-button" onClick={onNewCampaign} aria-label="开始新的战役"><RotateCcw size={13} /> <span>新战役</span></button> : null}
        <div className="brain-indicator"><Bot size={14} /> 统一大脑在线</div>
      </div>
    </header>
  )
}
