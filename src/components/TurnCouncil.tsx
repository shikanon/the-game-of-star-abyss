import { ArrowRight, Bot, CheckCircle2, Compass, Handshake, Landmark, Shield, Sparkles, Swords } from 'lucide-react'
import { canCompleteCouncil, canFundCouncilOrder, COUNCIL_ACTION_POINTS, COUNCIL_PROGRESS_TARGET, COUNCIL_TURN_TARGET, councilOrders, doctrineAxisLabel, doctrineProgressForLabel, DOCTRINE_COMMITMENT_MIN, dominantSocialAxis, resolveCouncilTurn, toggleCouncilOrder } from '../game/turnEngine'
import type { CouncilOrder, CouncilState, LayerId, SpeciesBlueprint } from '../game/types'

const actionIcons = { compass: Compass, handshake: Handshake, swords: Swords, landmark: Landmark, sparkles: Sparkles, shield: Shield }
const socialLabels = { lawful: '守序', neutral: '中立', chaotic: '混乱' }
const doctrineAxes = ['biological', 'psionic', 'mechanical'] as const

type TurnCouncilProps = {
  layer: Extract<LayerId, 2 | 3>
  state: CouncilState
  speciesBlueprint: SpeciesBlueprint | null
  doctrine?: string
  onDoctrine: (value: string) => void
  onStateChange: (state: CouncilState) => void
  onCommit: (title: string, detail: string) => void
  onComplete: () => void
}

export function TurnCouncil({ layer, state, speciesBlueprint, doctrine, onDoctrine, onStateChange, onCommit, onComplete }: TurnCouncilProps) {
  const isTribe = layer === 2
  const orders = councilOrders[layer]
  const spent = state.selectedOrderIds.reduce((total, id) => total + (orders.find((order) => order.id === id)?.cost ?? 0), 0)
  const complete = canCompleteCouncil(state, doctrine ?? '')
  const lastReport = state.reports[state.reports.length - 1]
  const social = dominantSocialAxis(state)
  const doctrineEvidence = doctrineProgressForLabel(state, doctrine ?? '')
  const resourceLabels = isTribe ? { supply: '食物', unity: '凝聚力', knowledge: '威望' } : { supply: '工业', unity: '民意', knowledge: '研究' }

  const submitTurn = () => {
    const next = resolveCouncilTurn(state, speciesBlueprint)
    if (next === state) return
    const report = next.reports[next.reports.length - 1]
    onStateChange(next)
    onCommit(report.title, [...report.lines, report.inheritedProof].filter(Boolean).join(' '))
  }

  return <main className="council-layout">
    <section className="turn-narrative">
      <div className="turn-kicker">{isTribe ? '区域部落棋盘' : '行星统一议程'}</div>
      <h1>{isTribe ? '从“我”到“我们”。' : '让整个世界，成为发射台。'}</h1>
      <p>{isTribe ? '在提交前安排两个行动。其他氏族会同时谋划，结算后才揭示危机与真实反应。' : '沿用同一回合语言，把地区政策、飞升试验和航天工程编入一张全球计划。'}</p>

      <div className="council-resources">
        {(Object.entries(resourceLabels) as Array<[keyof CouncilState['resources'], string]>).map(([key, label]) => <span key={key}><small>{label}</small><b>{state.resources[key]}</b></span>)}
        <span className={state.stability <= 2 ? 'critical' : ''}><small>稳定度</small><b>{state.stability}/8</b></span>
      </div>
      <div className="turn-state"><Bot size={16} /> <span>规则 AI 正在推演其他{isTribe ? '氏族' : '地区'}的同步行动</span><b>{state.turn >= COUNCIL_TURN_TARGET ? `第 ${COUNCIL_TURN_TARGET} 回合 · 已结算` : `第 ${state.turn + 1} 回合`}</b></div>
      <div className="council-loop" aria-label="回合流程"><span>选 2 项计划</span><i>→</i><span>各方同步结算</span><i>→</i><span>留下传承事实</span></div>
      <div className="tendency-preview"><span>社会倾向</span><strong>{socialLabels[social]}</strong><small>守序 {state.social.lawful} · 中立 {state.social.neutral} · 混乱 {state.social.chaotic}</small></div>

      {!isTribe ? <div className="doctrine-row" aria-label="飞升范式">
        <span className="doctrine-hint">{state.turn < 3 ? `再完成 ${3 - state.turn} 次同步结算，才可锁定飞升范式。` : doctrine ? `范式已锁定；当前证据 ${doctrineEvidence}/${DOCTRINE_COMMITMENT_MIN}。` : `路线至少积累 ${DOCTRINE_COMMITMENT_MIN} 点试验证据后才可锁定。`}</span>
        {doctrineAxes.map((axis) => {
          const value = doctrineAxisLabel(axis)
          const lockedElsewhere = Boolean(doctrine && doctrine !== value)
          const lacksEvidence = state.doctrineProgress[axis] < DOCTRINE_COMMITMENT_MIN
          return <button disabled={state.turn < 3 || lockedElsewhere || lacksEvidence} key={axis} className={doctrine === value ? 'selected' : ''} onClick={() => onDoctrine(value)}><span>{value}</span><b>{state.doctrineProgress[axis]} 证据</b></button>
        })}
      </div> : null}
    </section>

    <section className="board-panel panel-soft">
      <div className={`world-board ${isTribe ? 'tribe-board' : 'planet-board'}`}>
        <div className="board-halo halo-1" /><div className="board-halo halo-2" />
        {['潮汐谷地', '鸣骨高原', '温室海', '风暴弧', '长夜城', '极昼港', '群山议席', '星港发射井', '环海群岛', '赤道电网', '近轨居所', '远星船坞'].map((place, index) => {
          const claimed = index < state.progress
          return <div className={`board-place p-${index} ${claimed ? 'claimed' : ''}`} key={place}><span>{claimed ? <CheckCircle2 size={14} /> : <i />}</span>{place}</div>
        })}
        <div className="board-core">{isTribe ? speciesBlueprint?.speciesName ?? '初代部落' : doctrine ?? '轨道议会'}</div>
      </div>
      <div className="board-caption"><strong>统一进度 {state.progress}/{COUNCIL_PROGRESS_TARGET} · 第 {state.turn}/{COUNCIL_TURN_TARGET} 期</strong><span>{isTribe ? '侦察 · 盟约 · 整合' : '能源 · 范式 · 升空'} 的共享回合内核</span></div>
      {lastReport ? <div className="turn-report" aria-live="polite"><span>{lastReport.title}</span>{lastReport.lines.slice(0, 2).map((line) => <p key={line}>{line}</p>)}{lastReport.inheritedProof ? <b>{lastReport.inheritedProof}</b> : null}</div> : <div className="turn-report empty"><span>等待第一份结算战报</span><p>选择行动后统一提交，结算不会依赖点击速度。</p></div>}
    </section>

    <aside className="order-panel panel-soft">
      <div className="order-heading"><div className="section-mark"><Sparkles size={17} /> <span>本回合计划</span></div><b>{COUNCIL_ACTION_POINTS - spent} AP</b></div>
      <div className="order-list council-order-list">
        {orders.map((order) => <OrderButton order={order} selected={state.selectedOrderIds.includes(order.id)} disabled={!state.selectedOrderIds.includes(order.id) && (spent + order.cost > COUNCIL_ACTION_POINTS || !canFundCouncilOrder(state, order))} onClick={() => onStateChange(toggleCouncilOrder(state, order.id))} key={order.id} />)}
      </div>
      {complete ? <button className="primary-action" onClick={onComplete}>{isTribe ? '部落归一，拉远镜头' : '发射飞船，进入星团'} <ArrowRight size={17} /></button> : <>
        {state.stability === 0 ? <div className="council-warning">共同体正在失稳：先积累至少一种可用资源并执行互助或外交计划。</div> : null}
        {!isTribe && state.turn >= 3 && !doctrine ? <div className="council-warning">先执行范式试验积累至少 {DOCTRINE_COMMITMENT_MIN} 点证据，再在左侧锁定飞升路线。</div> : null}
        <button className="primary-action" disabled={!state.selectedOrderIds.length} onClick={submitTurn}>{state.selectedOrderIds.length ? `提交 ${state.selectedOrderIds.length} 项计划` : '选择计划后提交'} <ArrowRight size={17} /></button>
      </>}
    </aside>
  </main>
}

function OrderButton({ order, selected, disabled, onClick }: { order: CouncilOrder; selected: boolean; disabled: boolean; onClick: () => void }) {
  const Icon = actionIcons[order.icon]
  const preview = (Object.entries(order.resourceDelta) as Array<[string, number]>).map(([key, value]) => `${key === 'supply' ? '供给' : key === 'unity' ? '共同体' : '知识'} ${value >= 0 ? '+' : ''}${value}`).join(' · ')
  return <button disabled={disabled} className={`${selected ? 'selected available' : 'available'}`} onClick={onClick}>
    <span className="order-icon"><Icon size={17} /></span>
    <span><b>{order.title}</b><small>{order.detail}</small><em>{preview}{order.progressDelta ? ` · 进度 +${order.progressDelta}` : ''}</em></span>
    {selected ? <CheckCircle2 size={17} /> : <span className="order-cost">{order.cost} AP</span>}
  </button>
}
