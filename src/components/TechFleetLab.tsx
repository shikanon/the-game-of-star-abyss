import { ArrowLeft, Check, ChevronRight, Cpu, GitBranch, LockKeyhole, Minus, Plus, Radar, Sparkles, Swords, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  canAffordTechnology,
  createTechnologyState,
  doctrineLabels,
  fleetDetails,
  fleetLabels,
  migrateFleetComposition,
  resolveCompositionPower,
  scenarioDetails,
  scenarioLabels,
  technologyAvailability,
  technologyById,
  technologyNodes,
} from '../game/strategyTech'
import { getTechnologyIconStyle } from '../game/techIconAtlas'
import type { ClusterCampaignState, CombatScenarioId, DoctrineAxis, FleetArchetype, TechnologyNode } from '../game/types'
import { FactionFleetIcon } from './FactionFleetIcon'

type TechFleetLabProps = {
  cluster: ClusterCampaignState
  onResearch: (technologyId: string) => void
  onRefit: (archetype: FleetArchetype, delta: -1 | 1) => void
  onClose: () => void
}

const doctrineMeta: Array<{ id: DoctrineAxis; detail: string; icon: typeof Cpu }> = [
  { id: 'biological', detail: '适应、猎食与共生', icon: Sparkles },
  { id: 'psionic', detail: '预见、意志与虚空', icon: Radar },
  { id: 'mechanical', detail: '自治、壁垒与电子战', icon: Cpu },
]
const scenarios = Object.keys(scenarioLabels) as CombatScenarioId[]
const fleetTypes = Object.keys(fleetLabels) as FleetArchetype[]

export function TechFleetLab({ cluster, onResearch, onRefit, onClose }: TechFleetLabProps) {
  const technology = cluster.technology ?? createTechnologyState()
  const composition = migrateFleetComposition(cluster.fleetComposition)
  const [browseDoctrine, setBrowseDoctrine] = useState<DoctrineAxis>(technology.doctrine)
  const [scenario, setScenario] = useState<CombatScenarioId>('skirmish')
  const doctrineNodes = useMemo(() => technologyNodes.filter((node) => node.doctrine === browseDoctrine), [browseDoctrine])
  const [selectedId, setSelectedId] = useState(() => technologyNodes.find((node) => node.doctrine === technology.doctrine)?.id ?? technologyNodes[0].id)
  const selected = technologyById.get(selectedId) ?? doctrineNodes[0]
  const selectedStatus = technologyAvailability(selected, technology, cluster)
  const affordable = canAffordTechnology(cluster.resources, selected)
  const branches = [...new Set(doctrineNodes.map((node) => node.branch))]
  const lineageNodes = technologyNodes.filter((node) => node.doctrine === 'lineage')

  return <div className="tech-fleet-lab" role="dialog" aria-modal="true" aria-label="科技与舰队战略中心">
    <header className="tech-fleet-topbar">
      <button className="tech-back" onClick={onClose}><ArrowLeft size={17} /> 返回星图</button>
      <div className="tech-title"><GitBranch size={19} /><span>科技与舰队</span><small>STRATEGIC NETWORK</small></div>
      <div className="tech-resources" aria-label="研究资源">
        <span>知识 <b>{cluster.resources.knowledge}</b></span><span>材料 <b>{cluster.resources.materials}</b></span><span>能源 <b>{cluster.resources.energy}</b></span><span>影响 <b>{cluster.resources.influence}</b></span>
      </div>
      <button className="tech-close" onClick={onClose} aria-label="关闭科技与舰队"><X size={18} /></button>
    </header>

    <div className="tech-fleet-layout">
      <nav className="doctrine-rail panel-soft" aria-label="派系科技树">
        <span className="tech-section-label">文明范式</span>
        {doctrineMeta.map(({ id, detail, icon: Icon }) => <button className={`${browseDoctrine === id ? 'selected' : ''} ${technology.doctrine === id ? 'committed' : ''}`} onClick={() => {
          setBrowseDoctrine(id)
          setSelectedId(technologyNodes.find((node) => node.doctrine === id)?.id ?? selectedId)
        }} key={id}><Icon size={18} /><span><b>{doctrineLabels[id]}</b><small>{detail}</small></span>{technology.doctrine === id ? <em>已锁定</em> : <ChevronRight size={13} />}</button>)}
        <div className="doctrine-rule"><LockKeyhole size={14} /><p>只能研究母星已锁定的范式；可浏览异源路径，不能跨树购买。</p></div>
      </nav>

      <main className={`technology-network doctrine-${browseDoctrine}`}>
        <div className="network-heading"><div><span>{doctrineLabels[browseDoctrine]}</span><h1>选择一条文明擅长的战争语言</h1></div><small>三级节点依次解锁；每套树只能完成一个终极科技。</small></div>
        <section className="technology-branches" aria-label={`${doctrineLabels[browseDoctrine]}科技依赖图`}>
          {branches.map((branch) => <div className="technology-branch" key={branch}>
            <b className="branch-name">{branch}</b>
            <div className="branch-track" aria-hidden="true" />
            {[1, 2, 3].map((tier) => {
              const node = doctrineNodes.find((candidate) => candidate.branch === branch && candidate.tier === tier)!
              return <TechnologyButton key={node.id} node={node} status={technologyAvailability(node, technology, cluster)} selected={node.id === selected.id} onSelect={() => setSelectedId(node.id)} />
            })}
          </div>)}
        </section>
        <section className="lineage-technologies">
          <div><span>同源派系科技</span><small>统一对应文明后开放，不受飞升范式限制</small></div>
          <div>{lineageNodes.map((node) => <TechnologyButton key={node.id} node={node} status={technologyAvailability(node, technology, cluster)} selected={node.id === selected.id} compact onSelect={() => setSelectedId(node.id)} />)}</div>
        </section>
      </main>

      <aside className="technology-inspector panel-soft">
        <div className="scenario-tabs" aria-label="战斗场景">{scenarios.map((id) => <button className={scenario === id ? 'selected' : ''} onClick={() => setScenario(id)} key={id}>{scenarioLabels[id]}</button>)}</div>
        <p className="scenario-copy">{scenarioDetails[scenario]}</p>
        <span className={`technology-status ${selectedStatus}`}>{statusLabel(selectedStatus)}</span>
        <h2>{selected.name}</h2>
        <p>{selected.detail}</p>
        <div className="selected-effect">
          <span>当前场景增幅</span>
          <b>{selected.scenarioBonus?.[scenario] ? `+${Math.round(selected.scenarioBonus[scenario]! * 100)}%` : '—'}</b>
          <small>{effectSummary(selected)}</small>
        </div>
        <dl className="technology-requirements">
          <dt>层级 / 分支</dt><dd>T{selected.tier} · {selected.branch}</dd>
          <dt>路径前置</dt><dd>{selected.prerequisites.length ? selected.prerequisites.map((id) => technologyById.get(id)?.name ?? id).join(' + ') : '无'}</dd>
          {selected.requiredLineageId && <><dt>派系前置</dt><dd>{lineageRequirement(selected.requiredLineageId)}</dd></>}
          <dt>研究成本</dt><dd>{formatCost(selected)}</dd>
        </dl>
        <button className="research-button" disabled={selectedStatus !== 'available' || !affordable} onClick={() => onResearch(selected.id)}>{selectedStatus === 'researched' ? <><Check size={17} /> 已完成研究</> : selectedStatus === 'excluded' ? <><LockKeyhole size={17} /> 路径已互斥</> : selectedStatus === 'foreign' ? <><LockKeyhole size={17} /> 非本文明范式</> : !affordable ? <><LockKeyhole size={17} /> 资源不足</> : selectedStatus === 'locked' ? <><LockKeyhole size={17} /> 前置未满足</> : <><Sparkles size={17} /> 投入研究</>}</button>
      </aside>

      <section className="fleet-composer panel-soft">
        <div className="fleet-heading"><div><Swords size={18} /><span><b>先驱之触 · 十二编队</b><small>调整比例不会创造战力；它只改变你愿意承担哪种克制风险。</small></span></div><div className="counter-cycle" aria-label="突击克干扰，干扰克屏卫，屏卫克突击"><b>突击</b><i>克</i><b>干扰</b><i>克</i><b>屏卫</b><i>克</i><b>突击</b></div></div>
        <div className="fleet-type-grid">{fleetTypes.map((id) => {
          const preview = resolveCompositionPower({ basePower: cluster.fleetPower, composition, opponent: id, scenario, technology })
          return <article className={`fleet-type ${id}`} key={id}><FactionFleetIcon doctrine={technology.doctrine} archetype={id} /><div><b>{fleetLabels[id]}</b><small>{fleetDetails[id]}</small></div><div className="fleet-stepper"><button aria-label={`减少${fleetLabels[id]}`} onClick={() => onRefit(id, -1)}><Minus size={15} /></button><strong>{composition[id]}</strong><button aria-label={`增加${fleetLabels[id]}`} onClick={() => onRefit(id, 1)}><Plus size={15} /></button></div><em>对敌方{fleetLabels[id]} · {scenarioLabels[scenario]}有效战力 {preview}</em></article>
        })}</div>
      </section>
    </div>
  </div>
}

function TechnologyButton({ node, status, selected, compact = false, onSelect }: { node: TechnologyNode; status: ReturnType<typeof technologyAvailability>; selected: boolean; compact?: boolean; onSelect: () => void }) {
  const iconStyle = getTechnologyIconStyle(node.id)
  return <button aria-label={`${node.name}，${statusLabel(status)}`} className={`technology-node tier-${node.tier} ${status} ${selected ? 'selected' : ''} ${compact ? 'compact' : ''}`} onClick={onSelect}><span className="technology-tier">T{node.tier}</span><span className="technology-node-icon" style={iconStyle} aria-hidden="true" /><b>{node.name}</b><small>{node.prerequisites.length > 1 ? '双路径前置' : node.scenarioBonus ? Object.keys(node.scenarioBonus).map((id) => scenarioLabels[id as CombatScenarioId]).join(' / ') : '派系遗产'}</small>{status === 'researched' ? <Check size={13} /> : status === 'locked' || status === 'excluded' || status === 'foreign' ? <LockKeyhole size={12} /> : <i />}</button>
}

function statusLabel(status: ReturnType<typeof technologyAvailability>) {
  return ({ researched: '已完成', available: '可研究', locked: '前置锁定', excluded: '终极路径互斥', foreign: '异源范式' })[status]
}

function effectSummary(node: TechnologyNode) {
  const parts = [
    ...Object.entries(node.scenarioBonus ?? {}).map(([id, value]) => `${scenarioLabels[id as CombatScenarioId]} +${Math.round(value * 100)}%`),
    ...Object.entries(node.fleetBonus ?? {}).map(([id, value]) => `${fleetLabels[id as FleetArchetype]} +${Math.round(value * 100)}%`),
    ...(node.counterBonus ? [`克制增幅 +${Math.round(node.counterBonus * 100)}%`] : []),
  ]
  return parts.join(' · ') || '解锁同源战略知识'
}

function formatCost(node: TechnologyNode) {
  const labels = { knowledge: '知识', materials: '材料', energy: '能源', influence: '影响' }
  return Object.entries(node.cost).map(([id, value]) => `${labels[id as keyof typeof labels]} ${value}`).join(' · ')
}

function lineageRequirement(id: NonNullable<TechnologyNode['requiredLineageId']>) {
  return ({ verdant: '统一苔冠议庭', redline: '统一裂隙同盟', stillness: '统一无声圣所' })[id]
}
