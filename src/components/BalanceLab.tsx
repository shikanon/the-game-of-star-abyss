import { useMemo, useState } from 'react'
import { Activity, ArrowLeft, ChevronDown, ChevronUp, Dna, FlaskConical, Gauge, Radar, RotateCcw, ShieldCheck, Swords, Target, Waves, Zap } from 'lucide-react'
import { componentGroups } from '../game/data'
import { buildCombatProfile, balancePaths, balanceScenarios, adjustableStats, assessBalance, comparePaths, describeRouteMatchup, normalizeBalancePicks, pathForDoctrine, simulateDuel, type BalancePathId, type BalanceScenarioId, type CombatProfile } from '../game/balanceLab'
import type { ComponentChoice, Stats } from '../game/types'

type BalanceLabProps = {
  currentPicks: ComponentChoice[]
  doctrine?: string
  onClose: () => void
}

const dimensionLabels = {
  body: '躯体', mind: '心智', mobility: '机动', elemental: '元素', resilience: '韧性',
} as const

const pathColor: Record<BalancePathId, string> = {
  biological: '#e9bf61', psionic: '#b78dff', mechanical: '#6fdcff',
}

export function BalanceLab({ currentPicks, doctrine, onClose }: BalanceLabProps) {
  const [picks, setPicks] = useState(() => normalizeBalancePicks(currentPicks))
  const [activeGroup, setActiveGroup] = useState(0)
  const [path, setPath] = useState<BalancePathId>(() => pathForDoctrine(doctrine))
  const [opponentPath, setOpponentPath] = useState<BalancePathId>('mechanical')
  const [level, setLevel] = useState(3)
  const [scenario, setScenario] = useState<BalanceScenarioId>('skirmish')
  const [adjustments, setAdjustments] = useState<Partial<Stats>>({})
  const [runId, setRunId] = useState(1)

  const baseProfile = useMemo(() => buildCombatProfile({ picks, path, level, scenario }), [picks, path, level, scenario])
  const profile = useMemo(() => buildCombatProfile({ picks, path, level, scenario, adjustments }), [adjustments, level, path, picks, scenario])
  const pathProfiles = useMemo(() => comparePaths({ picks, level, scenario, adjustments }), [adjustments, level, picks, scenario])
  const opponent = useMemo(() => buildCombatProfile({ picks, path: opponentPath, level, scenario }), [level, opponentPath, picks, scenario])
  const duel = useMemo(() => simulateDuel(profile, opponent, scenario), [opponent, profile, scenario])
  const assessment = useMemo(() => assessBalance({ profile, paths: pathProfiles, duel }), [duel, pathProfiles, profile])
  const growthProfiles = useMemo(() => balancePaths.map((candidate) => ({
    path: candidate.id,
    scores: [1, 2, 3, 4, 5].map((growthLevel) => buildCombatProfile({ picks, path: candidate.id, level: growthLevel, scenario, adjustments }).combatScore),
  })), [adjustments, picks, scenario])
  const group = componentGroups[activeGroup]
  const chosen = picks.find((choice) => choice.slot === group.title)

  const selectChoice = (choice: ComponentChoice) => {
    setPicks((current) => current.map((candidate) => candidate.slot === choice.slot ? choice : candidate))
    setAdjustments({})
  }

  const setAbsoluteStat = (key: keyof Stats, value: number) => {
    setAdjustments((current) => ({ ...current, [key]: value - baseProfile.stats[key] }))
  }

  const restoreCurrentCampaign = () => {
    setPicks(normalizeBalancePicks(currentPicks))
    setAdjustments({})
    setPath(pathForDoctrine(doctrine))
  }

  return <section className="balance-lab" role="dialog" aria-modal="true" aria-label="数值平衡实验室">
    <header className="balance-lab-topbar">
      <button className="balance-back" onClick={onClose}><ArrowLeft size={16} /> 返回战役</button>
      <div className="balance-title"><FlaskConical size={19} /><span>平衡实验室</span><small>以真实组件规则进行确定性演算</small></div>
      <div className="balance-run-state" aria-live="polite"><Activity size={15} /><span>第 {runId} 次演算 · {assessment.rating === 'stable' ? '稳定' : assessment.rating === 'watch' ? '需观察' : '失衡'}</span></div>
    </header>

    <div className="balance-layout">
      <aside className="balance-workbench panel-soft">
        <LabSectionTitle icon={<Dna size={16} />} title="文字构型" meta={`${profile.blueprint.budgetUsed}/${profile.blueprint.budgetLimit}`} />
        <div className="balance-slot-rail" role="tablist" aria-label="平衡构型组件">
          {componentGroups.map((item, index) => <button key={item.title} role="tab" aria-selected={activeGroup === index} className={activeGroup === index ? 'active' : ''} onClick={() => setActiveGroup(index)}><span>{item.title}</span><small>{picks.find((choice) => choice.slot === item.title)?.tag}</small></button>)}
        </div>
        <div className="balance-choice-heading"><span>{group.title}</span><b>{chosen?.name}</b></div>
        <div className="balance-choice-list">
          {group.choices.map((choice) => <button key={choice.id} onClick={() => selectChoice(choice)} className={choice.id === chosen?.id ? 'selected' : ''}><span>{choice.name}</span><small>{choice.cost} 点 · {choice.tag}</small><em>{choice.tradeoff}</em></button>)}
        </div>
        <button className="balance-restore" onClick={restoreCurrentCampaign}><RotateCcw size={13} /> 载入当前战役构型</button>
      </aside>

      <main className="balance-canvas">
        <section className="balance-summary panel-soft">
          <div>
            <span>当前样本</span>
            <h1>{profile.blueprint.speciesName} · {balancePaths.find((item) => item.id === path)?.label}</h1>
            <p>构型价值不以总分取胜；在不同威胁下，必须有可验证的优势与可被针对的代价。</p>
          </div>
          <button className="balance-run" onClick={() => setRunId((current) => current + 1)}><Zap size={15} /> 运行对局演算</button>
        </section>

        <section className="balance-kpis" aria-label="当前数值摘要">
          <Kpi label="战力指数" value={profile.combatScore} tone="cyan" />
          <Kpi label="有效生命" value={Math.round(profile.effectiveHealth)} tone="gold" />
          <Kpi label="预期伤害/回合" value={profile.expectedDps.toFixed(1)} tone="violet" />
          <Kpi label="先手序列" value={profile.initiative} tone="green" />
        </section>

        <section className="balance-visual-grid">
          <div className="balance-radar panel-soft">
            <LabSectionTitle icon={<Radar size={15} />} title="维度分布" meta={`跨度 ${assessment.dimensionSpread}`} />
            <DimensionRadar profile={profile} />
            <div className="radar-caption"><span>数值不是越平均越好</span><b>{assessment.dimensionSpread <= 13 ? '样本过于平均' : assessment.dimensionSpread >= 34 ? '长短板极明显' : '取舍清晰'}</b></div>
          </div>
          <div className="balance-growth panel-soft">
            <LabSectionTitle icon={<Waves size={15} />} title="五阶成长曲线" meta={`路线方差 ${assessment.pathVariance}%`} />
            <GrowthChart profiles={growthProfiles} activePath={path} />
            <div className="chart-legend">{balancePaths.map((item) => <span style={{ '--tone': pathColor[item.id] } as React.CSSProperties} key={item.id}><i />{item.shortLabel}</span>)}</div>
          </div>
        </section>

        <section className="balance-duel panel-soft">
          <div className="duel-heading"><LabSectionTitle icon={<Swords size={15} />} title="预期对局" meta={balanceScenarios.find((item) => item.id === scenario)?.label ?? ''} /><div className="duel-path-toggle" role="group" aria-label="对手路线">{balancePaths.map((item) => <button className={opponentPath === item.id ? 'selected' : ''} onClick={() => setOpponentPath(item.id)} key={item.id}>{item.shortLabel}</button>)}</div></div>
          <DuelTimeline duel={duel} profile={profile} opponent={opponent} />
        </section>

        <section className={`balance-assessment ${assessment.rating}`} aria-live="polite">
          <ShieldCheck size={17} />
          <div><b>{assessment.rating === 'stable' ? '结构可继续测试' : assessment.rating === 'watch' ? '出现平衡警讯' : '样本不宜上线'}</b>{assessment.notes.map((note) => <p key={note}>{note}</p>)}</div>
        </section>

        <section className="balance-path-strip" aria-label="飞升路径对比">
          {pathProfiles.map((candidate) => {
            const item = balancePaths.find((entry) => entry.id === candidate.path)!
            return <button onClick={() => setPath(candidate.path)} key={candidate.path} className={`${item.tone} ${path === candidate.path ? 'selected' : ''}`}><span>{item.label}</span><b>{candidate.combatScore}</b><small>伤害 {candidate.expectedDps.toFixed(1)} · 生命 {Math.round(candidate.effectiveHealth)}</small><em>{item.strength} / {item.pressure}</em></button>
          })}
        </section>
      </main>

      <aside className="balance-inspector panel-soft">
        <LabSectionTitle icon={<Gauge size={16} />} title="实验参数" meta={`第 ${level} 阶`} />
        <div className="balance-scenario" role="group" aria-label="威胁场景">
          {balanceScenarios.map((item) => <button key={item.id} className={scenario === item.id ? 'selected' : ''} onClick={() => setScenario(item.id)}><span>{item.label}</span><small>{item.description}</small></button>)}
        </div>
        <label className="balance-level"><span>成长阶位 <b>{level}/5</b></span><input aria-label="成长阶位" type="range" min="1" max="5" value={level} onChange={(event) => setLevel(Number(event.target.value))} /><div><i>1</i><i>2</i><i>3</i><i>4</i><i>5</i></div></label>
        <div className="balance-stat-controls">
          <span>临时数值覆写</span>
          {adjustableStats.map((stat) => <StatControl key={stat.key} label={stat.label} value={profile.stats[stat.key]} baseValue={baseProfile.stats[stat.key]} minimum={stat.minimum} maximum={stat.maximum} step={stat.step} onChange={(value) => setAbsoluteStat(stat.key, value)} />)}
        </div>
        <button className="balance-clear-adjustments" onClick={() => setAdjustments({})}>清除覆写</button>
        <div className="balance-raw-readout"><Target size={14} /><span>命中 {Math.round(profile.hitChance * 100)}% · 暴击 {Math.round(profile.criticalChance * 100)}% · 减伤 {Math.round(profile.mitigation * 100)}% · 控制 {Math.round(profile.controlChance * 100)}%</span></div>
      </aside>
    </div>
  </section>
}

function LabSectionTitle({ icon, title, meta }: { icon: React.ReactNode; title: string; meta?: string }) {
  return <div className="balance-section-title"><span>{icon}{title}</span>{meta ? <b>{meta}</b> : null}</div>
}

function Kpi({ label, value, tone }: { label: string; value: string | number; tone: 'cyan' | 'gold' | 'violet' | 'green' }) {
  return <div className={`balance-kpi ${tone}`}><span>{label}</span><b>{value}</b></div>
}

function StatControl({ label, value, baseValue, minimum, maximum, step, onChange }: { label: string; value: number; baseValue: number; minimum: number; maximum: number; step: number; onChange: (value: number) => void }) {
  const delta = Number((value - baseValue).toFixed(1))
  return <div className="balance-stat-control"><div><span>{label}</span>{delta ? <b className={delta > 0 ? 'positive' : 'negative'}>{delta > 0 ? '+' : ''}{delta}</b> : <b>—</b>}</div><button aria-label={`${label} 减少`} onClick={() => onChange(Math.max(minimum, value - step))}><ChevronDown size={13} /></button><input aria-label={`${label} 数值`} type="range" min={minimum} max={maximum} step={step} value={value} onChange={(event) => onChange(Number(event.target.value))} /><button aria-label={`${label} 增加`} onClick={() => onChange(Math.min(maximum, value + step))}><ChevronUp size={13} /></button><strong>{Number.isInteger(value) ? value : value.toFixed(1)}</strong></div>
}

function DimensionRadar({ profile }: { profile: CombatProfile }) {
  const labels = Object.entries(dimensionLabels) as Array<[keyof CombatProfile['dimensions'], string]>
  const center = 102
  const radius = 75
  const coordinates = labels.map(([key], index) => {
    const angle = -Math.PI / 2 + (Math.PI * 2 * index) / labels.length
    const value = profile.dimensions[key] / 100
    return { key, x: center + Math.cos(angle) * radius * value, y: center + Math.sin(angle) * radius * value, labelX: center + Math.cos(angle) * 96, labelY: center + Math.sin(angle) * 96 }
  })
  const polygon = coordinates.map((point) => `${point.x},${point.y}`).join(' ')
  return <svg className="dimension-radar" viewBox="0 0 204 204" role="img" aria-label="躯体、心智、机动、元素与韧性的维度雷达图">
    {[.25, .5, .75, 1].map((ratio) => <polygon className="radar-ring" points={labels.map((_, index) => { const angle = -Math.PI / 2 + (Math.PI * 2 * index) / labels.length; return `${center + Math.cos(angle) * radius * ratio},${center + Math.sin(angle) * radius * ratio}` }).join(' ')} key={ratio} />)}
    {coordinates.map((point) => <line className="radar-axis" x1={center} y1={center} x2={point.labelX} y2={point.labelY} key={point.key} />)}
    <polygon className="radar-value" points={polygon} />
    {coordinates.map((point) => <g key={point.key}><circle className="radar-point" cx={point.x} cy={point.y} r="3" /><text x={point.labelX} y={point.labelY}>{dimensionLabels[point.key]} {profile.dimensions[point.key]}</text></g>)}
  </svg>
}

function GrowthChart({ profiles, activePath }: { profiles: Array<{ path: BalancePathId; scores: number[] }>; activePath: BalancePathId }) {
  const min = Math.min(...profiles.flatMap((profile) => profile.scores)) - 8
  const max = Math.max(...profiles.flatMap((profile) => profile.scores)) + 8
  const x = (index: number) => 24 + index * 62
  const y = (score: number) => 142 - ((score - min) / Math.max(max - min, 1)) * 112
  return <svg className="growth-chart" viewBox="0 0 280 166" role="img" aria-label="三条飞升路线从第一阶到第五阶的战力成长曲线">
    {[0, 1, 2, 3].map((index) => <line className="growth-grid" x1="24" x2="266" y1={30 + index * 36} y2={30 + index * 36} key={index} />)}
    {profiles.map((profile) => <g className={profile.path === activePath ? 'active' : ''} key={profile.path} style={{ '--path-color': pathColor[profile.path] } as React.CSSProperties}><polyline points={profile.scores.map((score, index) => `${x(index)},${y(score)}`).join(' ')} />{profile.scores.map((score, index) => <circle cx={x(index)} cy={y(score)} r={profile.path === activePath ? '4' : '2.5'} key={index} />)}</g>)}
    {[1, 2, 3, 4, 5].map((stage, index) => <text className="growth-stage" x={x(index)} y="160" key={stage}>{stage} 阶</text>)}
  </svg>
}

function DuelTimeline({ duel, profile, opponent }: { duel: ReturnType<typeof simulateDuel>; profile: CombatProfile; opponent: CombatProfile }) {
  const visible = duel.events.slice(0, 10)
  const healthA = Math.max(0, Math.min(100, (duel.healthA / profile.effectiveHealth) * 100))
  const healthB = Math.max(0, Math.min(100, (duel.healthB / opponent.effectiveHealth) * 100))
  const matchup = describeRouteMatchup(profile.path, opponent.path)
  const opposingMatchup = describeRouteMatchup(opponent.path, profile.path)
  const matchupNote = matchup.state === 'advantage'
    ? `样本 A 享受克制伤害 ×${matchup.damageMultiplier.toFixed(2)}。`
    : opposingMatchup.state === 'advantage'
      ? `样本 B 享受克制伤害 ×${opposingMatchup.damageMultiplier.toFixed(2)}。`
      : matchup.summary
  return <div className="duel-body"><div className="duel-vitals"><div><span>样本 A · {balancePaths.find((item) => item.id === profile.path)?.shortLabel}</span><i><b style={{ width: `${healthA}%` }} /></i><strong>{Math.round(duel.healthA)}</strong></div><div><span>样本 B · {balancePaths.find((item) => item.id === opponent.path)?.shortLabel}</span><i><b style={{ width: `${healthB}%` }} /></i><strong>{Math.round(duel.healthB)}</strong></div></div><div className="duel-events">{visible.map((event, index) => <span className={event.actor === 'A' ? 'a' : 'b'} key={`${event.round}-${index}`}><b>R{event.round}</b><i style={{ width: `${Math.min(100, event.damage * 3)}%` }} /><small>{event.damage}</small></span>)}</div><div className="duel-result"><span>预期胜势</span><b>{duel.winner === 'draw' ? '均势' : duel.winner === 'A' ? '样本 A' : '样本 B'} · A {Math.round(duel.expectedWinShareA * 100)}%</b><small>{matchupNote}</small></div></div>
}
