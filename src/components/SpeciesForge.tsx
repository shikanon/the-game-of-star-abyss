import { useEffect, useRef, useState } from 'react'
import { Aperture, ArrowRight, BrainCircuit, Compass, Dna, Flame, Footprints, HeartPulse, RefreshCcw, ScanLine, Shield, ShieldPlus, Sparkles, Swords, Waves, Zap } from 'lucide-react'
import { componentGroups } from '../game/data'
import { compileSpeciesBlueprint } from '../game/species'
import { survivalEncounters } from '../game/survivalEngine'
import type { CharacterAsset, ComponentChoice, SpeciesBlueprint, Stats, SurvivalActionId, SurvivalState } from '../game/types'
import { SpriteSheetAnimator, type CharacterMotion } from './SpriteSheetAnimator'

const icons = [Dna, Footprints, ScanLine, RefreshCcw, Flame, Compass, ShieldPlus, BrainCircuit, Waves]

const statViews = {
  core: [
    ['power', '力量', Swords], ['agility', '敏捷', Zap], ['intellect', '智力', BrainCircuit],
    ['vitality', '生命', HeartPulse], ['resistance', '抗性', Shield], ['anomaly', '异常', Sparkles],
  ],
  defense: [
    ['physicalResistance', '物理抗性', Shield], ['elementalResistance', '元素抗性', Shield],
    ['mentalResistance', '精神抗性', BrainCircuit], ['abnormalResistance', '异常抗性', Sparkles],
  ],
  element: [
    ['fire', '火', Flame], ['frost', '冰', Sparkles], ['lightning', '雷', Zap], ['toxin', '毒', Dna],
    ['corrosion', '腐蚀', Aperture], ['radiation', '辐射', Sparkles], ['void', '虚空', Aperture],
  ],
  combat: [
    ['accuracy', '命中', ScanLine], ['evasion', '闪避', Footprints], ['critical', '暴击', Swords],
    ['speed', '速度', Zap], ['armorPierce', '破甲', Swords], ['control', '控制', BrainCircuit], ['recovery', '恢复', HeartPulse],
  ],
} satisfies Record<string, Array<[keyof Stats, string, typeof Dna]>>

const effectLabels: Partial<Record<keyof Stats, string>> = {
  power: '力量', agility: '敏捷', intellect: '智力', vitality: '生命', resistance: '抗性', anomaly: '异常',
  physicalResistance: '物抗', elementalResistance: '元抗', mentalResistance: '心抗', abnormalResistance: '异抗',
  fire: '火', frost: '冰', lightning: '雷', toxin: '毒', corrosion: '腐蚀', radiation: '辐射', void: '虚空',
  accuracy: '命中', evasion: '闪避', critical: '暴击', speed: '速度', armorPierce: '破甲', control: '控制', recovery: '恢复',
}

type SpeciesForgeProps = {
  picks: ComponentChoice[]
  awakened: boolean
  survival: SurvivalState | null
  characterAsset: CharacterAsset | null
  generationState: 'idle' | 'generating' | 'generated' | 'fallback'
  canGenerateRemotely: boolean
  onPick: (choice: ComponentChoice) => void
  onAwaken: (blueprint: SpeciesBlueprint) => void
  onRegenerate: (blueprint: SpeciesBlueprint) => void
  onSurvivalAction: (actionId: SurvivalActionId) => void
  onRecoverSurvival: () => void
  onComplete: (blueprint: SpeciesBlueprint) => void
}

export function SpeciesForge({ picks, awakened, survival, characterAsset, generationState, canGenerateRemotely, onPick, onAwaken, onRegenerate, onSurvivalAction, onRecoverSurvival, onComplete }: SpeciesForgeProps) {
  const [activeGroup, setActiveGroup] = useState(0)
  const [statView, setStatView] = useState<keyof typeof statViews>('core')
  const [transientMotion, setTransientMotion] = useState<CharacterMotion | null>(null)
  const motionTimeoutRef = useRef<number | null>(null)
  const previousRecordRef = useRef<string | null>(null)
  const blueprint = compileSpeciesBlueprint(picks)
  const group = componentGroups[activeGroup]
  const slotCount = componentGroups.length
  const pickedSlot = (slot: string) => picks.find((pick) => pick.slot === slot)
  const ready = picks.length === componentGroups.length && blueprint.budgetUsed <= blueprint.budgetLimit
  const overBudget = blueprint.budgetUsed > blueprint.budgetLimit
  const currentEncounter = survivalEncounters[Math.min(survival?.encounter ?? 0, survivalEncounters.length - 1)]
  const lastOutcome = survival?.records[survival.records.length - 1]?.detail
  const elementId = pickedSlot('元素与异常')?.id ?? 'unformed'
  const fallbackFrame = survival?.collapsed ? '/assets/characters/glassborne-hurt.webp' : survival?.encounter ? '/assets/characters/glassborne-cast.webp' : '/assets/characters/glassborne-idle.webp'
  const sequenceSheetUrl = characterAsset?.spriteSheetGrid === '5x5' && characterAsset.spriteSheetUrl
    ? characterAsset.spriteSheetUrl
    : '/assets/characters/glassborne-animation-sheet-v1.webp'
  const lastRecord = survival?.records.at(-1)
  const activeMotion: CharacterMotion = survival?.collapsed
    ? 'death'
    : survival && survival.encounter >= survivalEncounters.length
      ? 'victory'
      : transientMotion ?? 'idle'

  const triggerMotion = (motion: CharacterMotion, duration: number) => {
    if (motionTimeoutRef.current !== null) window.clearTimeout(motionTimeoutRef.current)
    setTransientMotion(motion)
    motionTimeoutRef.current = window.setTimeout(() => {
      setTransientMotion(null)
      motionTimeoutRef.current = null
    }, duration)
  }

  useEffect(() => () => {
    if (motionTimeoutRef.current !== null) window.clearTimeout(motionTimeoutRef.current)
  }, [])

  useEffect(() => {
    const recordKey = lastRecord ? `${lastRecord.encounterId}:${lastRecord.actionId}:${lastRecord.vitalityAfter}` : null
    if (!lastRecord || !recordKey || recordKey === previousRecordRef.current) return
    previousRecordRef.current = recordKey
    if (!lastRecord.passed && !survival?.collapsed) triggerMotion('hurt', 720)
  }, [lastRecord, survival?.collapsed])

  return <main className="forge-layout">
    <section className="forge-intro panel-soft">
      <div className="section-mark"><Aperture size={19} /> <span>物种文字编辑器</span></div>
      <h1>先定义生命，<br /><span>再让它被看见。</span></h1>
      <p>从 {slotCount} 类组件中选择，定义这个存在的数值与形象种子。</p>

      <div className={`budget-strip ${overBudget ? 'over' : ''}`}>
        <span>构型预算</span><div><i style={{ width: `${Math.min(100, (blueprint.budgetUsed / blueprint.budgetLimit) * 100)}%` }} /></div>
        <b>{blueprint.budgetUsed}/{blueprint.budgetLimit}</b><small>{picks.length}/{slotCount} 槽</small>
      </div>

      <div className="forge-category-rail" role="tablist" aria-label="文字组件分类">
        {componentGroups.map((category, index) => {
          const Icon = icons[index]
          const selected = pickedSlot(category.title)
          return <button role="tab" aria-selected={activeGroup === index} className={`${activeGroup === index ? 'active' : ''} ${selected ? 'complete' : ''}`} onClick={() => setActiveGroup(index)} key={category.title}>
            <Icon size={14} /><span>{category.title}</span><small>{selected?.tag ?? '未选择'}</small>
          </button>
        })}
      </div>

      <fieldset className="component-group component-editor">
        <legend>{group.title} · 选择一项</legend>
        {group.choices.map((choice) => {
          const selected = pickedSlot(group.title)?.id === choice.id
          return <button disabled={awakened} className={`component-option ${selected ? 'selected' : ''}`} onClick={() => onPick(choice)} key={choice.id}>
            <span>{choice.name}</span><small>{choice.cost} 点 · {choice.tag}</small>
            <em>{choice.quote}</em>
            <b>{formatEffects(choice.effect)}</b>
            <i>{choice.tradeoff}</i>
          </button>
        })}
      </fieldset>

      <div className="build-consequences" aria-live="polite">
        {blueprint.rules.length ? blueprint.rules.map((rule) => <div className={rule.kind} key={rule.id}><strong>{rule.kind === 'synergy' ? '稀有协同' : '构型张力'} · {rule.title}</strong><span>{rule.detail}</span></div>) : <span className="no-rule">组件组合后，稀有协同或构型代价会在这里显现。</span>}
      </div>
    </section>

    <section className="species-stage" aria-label="生成的种族形象">
      <div className="stage-aurora" />
      <div className="portrait-orbit orbit-a" /><div className="portrait-orbit orbit-b" />
      <SpriteSheetAnimator src={sequenceSheetUrl} motion={activeMotion} className={`species-portrait species-portrait-sprite ${ready ? 'materialized' : ''} visual-${elementId}`} label={`${blueprint.speciesName}种族形象：${motionLabel(activeMotion)}`} />
      <div className="species-caption">
        <span>物种蓝图 · {ready ? blueprint.checksum.toUpperCase() : '未封存'}</span>
        <strong>{ready ? blueprint.speciesName : '尚未命名的存在'}</strong>
        <p>{picks.length ? blueprint.tags.join(' / ') : `从 ${slotCount} 类文字组件中定义这个存在`}</p>
      </div>
      <div className={`generation-status ${generationState}`}><Sparkles size={14} /> {generationState === 'generating' ? '正在生成并归档 25 帧动作图集 · 生存可继续' : generationState === 'generated' ? `角色 IP 已归档 · ${characterAsset?.frameUrls.length || 25} 动作帧 · 图集播放已就绪` : generationState === 'fallback' ? canGenerateRemotely ? '默认动作图集 · 可重试生成专属形象' : '默认动作图集 · 登录账号后可生成专属形象' : awakened ? `身份种子 ${blueprint.identitySeed}` : ready ? '形象生成描述已编译' : '等待完整构型输入'}</div>
      {generationState !== 'generated' ? <div className="asset-process" aria-label="角色资产生产流程"><span className={ready ? 'done' : ''}>1 文字构型</span><i /><span className={generationState === 'generating' ? 'done' : ''}>2 形象生成</span><i /><span>3 动作图集</span></div> : null}
      {generationState === 'fallback' && canGenerateRemotely ? <button className="regenerate-visual" onClick={() => onRegenerate(blueprint)}><RefreshCcw size={12} /> 生成专属形象</button> : null}
      <div className="motion-frames"><span>动作图集</span><b>{motionLabel(activeMotion)} · 5 帧</b></div>
    </section>

    <aside className="stat-panel panel-soft">
      <div className="section-mark"><Dna size={18} /> <span>构型读数</span></div>
      <div className="stat-tabs" role="tablist" aria-label="属性分类">
        {([['core', '基础'], ['defense', '防御'], ['element', '元素'], ['combat', '战斗']] as const).map(([id, label]) => <button role="tab" aria-selected={statView === id} className={statView === id ? 'active' : ''} onClick={() => setStatView(id)} key={id}>{label}</button>)}
      </div>
      <div className="stat-list">
        {statViews[statView].map(([key, label, Icon]) => <Stat icon={<Icon size={14} />} label={label} value={blueprint.stats[key]} key={key} />)}
      </div>

      {!awakened ? <>
        {overBudget ? <div className="forge-warning">构型超载 {blueprint.budgetUsed - blueprint.budgetLimit} 点。替换高成本组件后才能封存。</div> : null}
        <button className="primary-action" disabled={!ready} onClick={() => onAwaken(blueprint)}>锁定蓝图，进入荒原 <ArrowRight size={17} /></button>
      </> : survival?.collapsed ? <div className="encounter-card collapse-card">
        <span className="encounter-index">本代生命已经中断</span>
        <h2>构型没有消失</h2>
        <p>你保留了蓝图与伤痕。让新的个体携带这些适应再次进入荒原；这不是回档，而是一条会写入文明史的生存事实。</p>
        <button className="primary-action" onClick={onRecoverSurvival}>从伤痕中复原 <RefreshCcw size={17} /></button>
      </div> : survival && survival.encounter < survivalEncounters.length ? <div className="encounter-card">
        {lastOutcome ? <div className="survival-proof">上次检定 · {lastOutcome}</div> : null}
        <div className="survival-vitals"><span>文字生存检定 · {survival.encounter + 1}/{survivalEncounters.length}</span><b>生命 {survival.vitality}/{survival.maxVitality}</b><small>适应 {survival.adaptation} · 伤痕 {survival.scars}</small></div>
        <h2>{currentEncounter.title}</h2>
        <p>{currentEncounter.copy}</p>
        {currentEncounter.actions.map((action) => {
          const value = blueprint.stats[action.stat]
          return <button className="text-action" key={action.id} onClick={() => { triggerMotion('attack', 700); onSurvivalAction(action.id) }}>
            <span>{action.title}<small>{effectLabels[action.stat]} {value} · 难度 {action.difficulty}</small></span><ArrowRight size={14} />
          </button>
        })}
      </div> : <div className="encounter-card reproduction-card">
        <div className="survival-proof">最后检定 · {lastOutcome}</div>
        <span className="encounter-index">延续事件 · 生命找到同类</span>
        <h2>第一个卵囊发出微光</h2>
        <p>你的构型经受了五次检验。它不再只是一个个体，而会成为所有后代共同继承的答案。</p>
        <button className="primary-action" onClick={() => onComplete(blueprint)}>让生命繁殖 <ArrowRight size={17} /></button>
      </div>}
    </aside>
  </main>
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return <div className="stat-row"><span>{icon}{label}</span><div className="stat-meter"><i style={{ width: `${Math.max(0, Math.min(100, value * 8))}%` }} /></div><b className={value < 0 ? 'negative' : ''}>{value}</b></div>
}

function formatEffects(effect: Partial<Stats>) {
  return (Object.entries(effect) as Array<[keyof Stats, number]>).slice(0, 4).map(([key, value]) => `${value > 0 ? '+' : ''}${value} ${effectLabels[key]}`).join(' · ')
}

function motionLabel(motion: CharacterMotion) {
  return ({ idle: '呼吸待机', attack: '战斗动作', hurt: '受击动作', death: '死亡动作', victory: '胜利欢呼' } satisfies Record<CharacterMotion, string>)[motion]
}
