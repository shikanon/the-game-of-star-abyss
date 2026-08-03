import { ArrowRight, BookOpenText, Orbit, ShieldCheck, Sparkles } from 'lucide-react'
import { useState } from 'react'
import type { CampaignDifficulty, CampaignProfile } from '../game/types'

type CampaignLauncherProps = {
  onStart: (profile: CampaignProfile) => void
}

const difficulties: Array<{ id: CampaignDifficulty; name: string; detail: string; note: string }> = [
  { id: 'origin', name: '起源', detail: '更高初始生命、资源与文明连续性。', note: '适合第一次完整通关' },
  { id: 'frontier', name: '边境', detail: '标准资源、压力与可复原的代际代价。', note: '推荐的正式战役' },
  { id: 'abyss', name: '深渊', detail: '更低储备与更高环境难度；每次失误都会留下痕迹。', note: '适合熟悉系统后挑战' },
]

export function CampaignLauncher({ onStart }: CampaignLauncherProps) {
  const [name, setName] = useState('未命名共同体')
  const [difficulty, setDifficulty] = useState<CampaignDifficulty>('frontier')
  const begin = () => onStart({
    schemaVersion: 1,
    civilizationName: name.trim().slice(0, 18) || '未命名共同体',
    difficulty,
    seed: randomSeed(),
    startedAt: new Date().toISOString(),
  })

  return <main className="campaign-launcher">
    <div className="launcher-sky" aria-hidden="true" />
    <section className="launcher-intro">
      <div className="launcher-mark"><Orbit size={24} /><span>STAR ABYSS</span></div>
      <h1>让一颗星，<br />记住你的名字。</h1>
      <p>这是一部完整的文明创世史：从文字构筑的第一个生命，到星系理念的最后一次抉择。失败会留下事实，存档会保留分支，AI 只在你授权的边界内替文明远航。</p>
      <div className="launcher-promise"><span><Sparkles size={15} /> 五层连续战役</span><span><ShieldCheck size={15} /> 可复原的失败</span><span><BookOpenText size={15} /> 终局创世史</span></div>
    </section>

    <section className="campaign-brief" aria-label="创建新的文明战役">
      <div className="brief-heading"><span>创建文明</span><b>新的战役会从第 1 层开始</b></div>
      <label className="civilization-input"><span>文明名</span><input value={name} maxLength={18} onChange={(event) => setName(event.target.value)} placeholder="未命名共同体" /></label>
      <div className="difficulty-picker" role="radiogroup" aria-label="战役难度">
        {difficulties.map((entry) => <button role="radio" aria-checked={difficulty === entry.id} className={difficulty === entry.id ? 'selected' : ''} key={entry.id} onClick={() => setDifficulty(entry.id)}>
          <span><b>{entry.name}</b><small>{entry.detail}</small></span><em>{entry.note}</em>
        </button>)}
      </div>
      <button className="launcher-start" onClick={begin}>开始创世 <ArrowRight size={18} /></button>
      <p className="launcher-note">横屏优先 · 自动本地存档 · 第 4 层起可开启 AI 长期托管</p>
    </section>
  </main>
}

function randomSeed() {
  if (typeof crypto !== 'undefined' && 'getRandomValues' in crypto) return crypto.getRandomValues(new Uint32Array(1))[0]
  return Math.floor(Math.random() * 0xffffffff)
}
