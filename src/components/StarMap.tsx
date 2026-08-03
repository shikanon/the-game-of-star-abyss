import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { ArrowRight, Bot, BrainCircuit, Clock3, Crosshair, Eye, Flag, Gauge, GitBranch, Orbit, Radar, ShieldCheck, Sparkles, Swords, Waypoints, X } from 'lucide-react'
import type { StrategicDirective } from '../brain/protocol'
import type { CaretakerLease } from '../authority/client'
import { clusterSystemById, clusterSystems, specializationLabels, unityRouteLabels } from '../game/clusterData'
import { CLUSTER_COMMAND_COSTS, CLUSTER_VICTORY_REQUIREMENTS, getAvailableUnityRoutes, getClusterProgress, getLegalClusterActions, getVisibleClusterSystemIds, UNITY_ROUTE_RULES } from '../game/clusterEngine'
import type { ClusterCampaignState, ClusterCommandType, ClusterSpecialization, ClusterSystemState, UnityRoute } from '../game/types'
import { FactionFleetIcon } from './FactionFleetIcon'
import { MapGestureViewport } from './MapGestureViewport'
import { PixiWorldMap } from './PixiWorldMap'

type StarMapProps = {
  cluster: ClusterCampaignState
  selected: string
  caretaker: boolean
  tick: number
  events: string[]
  brain: StrategicDirective | null
  delegation: CaretakerLease | null
  delegationState: 'idle' | 'starting' | 'active' | 'handoff' | 'error'
  delegationError: string
  onSelect: (id: string) => void
  onCommand: (type: ClusterCommandType, targetId: string, options?: { specialization?: ClusterSpecialization; route?: UnityRoute }) => void
  onOpenStrategy: () => void
  onCaretaker: () => void
  onStartDelegation: (duration: 1 | 4 | 8 | 12) => void
  onHandoff: () => void
  onComplete: () => void
}

const commands = [
  { id: 'explore' as const, label: '探索', detail: '揭开迷雾与血缘证据', icon: Radar },
  { id: 'expand' as const, label: '扩张', detail: '建立前哨与物流边界', icon: Flag },
  { id: 'develop' as const, label: '开发', detail: '选择星系专业化模板', icon: Orbit },
  { id: 'conquer' as const, label: '统一', detail: '联邦、同化、霸权或根绝', icon: Swords },
]

const specializations = Object.keys(specializationLabels) as ClusterSpecialization[]
const unityRoutes = Object.keys(unityRouteLabels) as UnityRoute[]

export function StarMap(props: StarMapProps) {
  const [specialization, setSpecialization] = useState<ClusterSpecialization>('materials')
  const [route, setRoute] = useState<UnityRoute>('federation')
  const [delegationOpen, setDelegationOpen] = useState(false)
  const [delegationDuration, setDelegationDuration] = useState<1 | 4 | 8 | 12>(4)
  const selectedSystem = clusterSystemById.get(props.selected) ?? clusterSystems[0]
  const selectedState = props.cluster.systems[selectedSystem.id]
  const progress = useMemo(() => getClusterProgress(props.cluster), [props.cluster])
  const visibleIds = useMemo(() => new Set(getVisibleClusterSystemIds(props.cluster)), [props.cluster])
  const legalActions = getLegalClusterActions(props.cluster, selectedSystem.id)
  const availableRoutes = getAvailableUnityRoutes(props.cluster, selectedSystem.id)
  const effectiveRoute = availableRoutes.includes(route) ? route : availableRoutes[0]
  const suggestedAction = legalActions[0]
  const safeTick = Number.isInteger(props.tick) && props.tick >= 0 ? props.tick : 0
  const delegationActive = Boolean(props.delegation && props.delegation.status !== 'released')
  const brainLabel = props.brain
    ? props.brain.source === 'model-gateway'
      ? props.brain.modelAlias.startsWith('doubao-') ? '豆包统一大脑' : '联网统一大脑'
      : '本地统一大脑'
    : '统一大脑'

  useEffect(() => {
    if (!delegationActive && props.delegationState === 'idle') setDelegationOpen(false)
  }, [delegationActive, props.delegationState])

  const selectSystem = (id: string) => {
    const system = clusterSystemById.get(id)
    if (system) setSpecialization(system.suggestedSpecialization)
    setRoute('federation')
    props.onSelect(id)
  }
  const issue = (command: ClusterCommandType) => {
    if (!legalActions.includes(command)) return
    props.onCommand(command, selectedSystem.id, {
      specialization: command === 'develop' ? specialization : undefined,
      route: command === 'conquer' ? effectiveRoute : undefined,
    })
  }

  return <main className="star-map-shell">
    <div className="map-background"><img src="/assets/cluster-nebula.webp" alt="" /></div>
    <section className="intel-panel panel-soft map-panel">
      <div className="map-panel-heading"><span>第 4 层 · 星团</span><span className="cluster-seed">SEED {props.cluster.seed.toString(16).toUpperCase()}</span></div>
      <div className="ai-title"><div className="ai-orb"><BrainCircuit size={28} /></div><div><b>{props.brain ? `${brainLabel} · ${actionName(props.brain.operations[0]?.actionType)}` : '统一大脑 · 正在读取自传'}</b><p>{props.brain?.decisionSummary ?? '文明大脑只读取可见星图，战略意图仍须通过权威规则核心验证。'}</p></div></div>
      <div className="fleet-card"><small>当前战团</small><strong><FactionFleetIcon doctrine={props.cluster.technology?.doctrine ?? 'biological'} archetype={dominantFleetArchetype(props.cluster)} className="map-fleet-icon" /><Waypoints size={16} /> 先驱之触 · 战力 {props.cluster.fleetPower}</strong><dl><dt>时钟</dt><dd>无暂停 · 10 Hz</dd><dt>目标</dt><dd>{selectedState.status === 'unknown' ? '未知信号' : selectedSystem.name}</dd><dt>命令序列</dt><dd>#{props.cluster.commandSequence}</dd></dl></div>
      <button className="strategy-launch" onClick={props.onOpenStrategy}><GitBranch size={16} /><span>科技与舰队</span><b>{props.cluster.technology?.researchedIds.length ?? 0} 项科技</b><ArrowRight size={13} /></button>
      <div className="cluster-resource-strip" aria-live="polite" aria-label={`权威资源快照，时间 ${safeTick}`}>
        <span><small>能源</small><b>{props.cluster.resources.energy}</b></span>
        <span><small>材料</small><b>{props.cluster.resources.materials}</b></span>
        <span><small>知识</small><b>{props.cluster.resources.knowledge}</b></span>
        <span><small>影响</small><b>{props.cluster.resources.influence}</b></span>
        <em>T+{safeTick} · {props.cluster.stateHash.slice(0, 6).toUpperCase()}</em>
      </div>
      <div className="cluster-objectives">
        <Objective label="探索边界" value={`${progress.explored}/${CLUSTER_VICTORY_REQUIREMENTS.explored}`} done={progress.explored >= CLUSTER_VICTORY_REQUIREMENTS.explored} />
        <Objective label="殖民前哨" value={`${progress.controlled}/${CLUSTER_VICTORY_REQUIREMENTS.controlled}`} done={progress.controlled >= CLUSTER_VICTORY_REQUIREMENTS.controlled} />
        <Objective label="开发模板" value={`${progress.developed}/${CLUSTER_VICTORY_REQUIREMENTS.developed}`} done={progress.developed >= CLUSTER_VICTORY_REQUIREMENTS.developed} />
        <Objective label="同源归一" value={`${progress.integratedLineages}/${progress.totalLineages}`} done={progress.integratedLineages === progress.totalLineages} />
        <Objective label="控制心锚" value={progress.coreControlled ? '已稳定' : '未完成'} done={progress.coreControlled} />
      </div>
      <div className="intent-bars"><div className="intent-heading"><span>文明路线沉淀</span><Eye size={13} /></div><IntentBar label="联邦" value={routePercent(props.cluster, 'federation')} /><IntentBar label="同化" value={routePercent(props.cluster, 'assimilation')} /><IntentBar label="强权" value={routePercent(props.cluster, 'hegemony') + routePercent(props.cluster, 'eradication')} /></div>
      {props.brain && <div className="directive-proof"><span>{brainLabel}提案 · #{props.brain.directiveId.slice(-8)}</span><b>{props.brain.priorities[0]}</b><small>规则核验后有效至 Tick {props.brain.validUntilTick}</small></div>}
      <button className={`caretaker-toggle ${props.caretaker ? 'on' : ''}`} disabled={delegationActive} onClick={props.onCaretaker}><Bot size={16} /><span>AI 托管</span><i><b /></i></button>
      <p className="caretaker-copy">{props.caretaker ? '已授权探索、殖民、研究与有限改编；战争承诺仍由你决定。' : '顾问模式：大脑给出计划，但不会自动改变星图。'}</p>
      <button className={`delegation-launch ${delegationActive ? 'active' : ''}`} onClick={() => setDelegationOpen(true)}><Clock3 size={15} /><span>{delegationActive ? props.delegation?.status === 'awaiting_handoff' ? '托管到期 · 等待交接' : '长期托管运行中' : '签订长期托管合同'}</span><ArrowRight size={13} /></button>
    </section>

    <section className="map-canvas" aria-label="24 节点星团星图">
      <MapGestureViewport className="cluster-map-gesture" label="星团星图">
        <div className="cluster-map-world">
          <PixiWorldMap kind="cluster" cluster={props.cluster} selectedId={props.selected} />
          <div className="world-hit-layer" aria-label="星图交互目标">
            {clusterSystems.flatMap((system) => visibleIds.has(system.id)
              ? [<button data-system-id={system.id} className={`system-marker world-hit-target ${props.cluster.systems[system.id].owner} ${system.major ? 'major' : 'minor'} ${props.cluster.systems[system.id].status === 'unknown' ? 'frontier' : ''} ${props.selected === system.id ? 'active' : ''}`} style={{ left: `${system.x}%`, top: `${system.y}%` }} onClick={() => selectSystem(system.id)} aria-label={props.cluster.systems[system.id].status === 'unknown' ? '选择未知星域信号' : `选择${system.name}`} key={system.id} />]
              : [])}
          </div>
        </div>
      </MapGestureViewport>
      <div className="tick-readout"><Gauge size={14} /> Tick · {safeTick.toString().padStart(5, '0')} · HASH {props.cluster.stateHash.toUpperCase()}</div>
    </section>

    <section className="command-deck">
      <div className="civilization-core"><div className="core-glyph"><Sparkles size={22} /></div><div><small>星团归一进度</small><b>凝聚度 {progress.overall}%</b><div className="core-meter"><i style={{ width: `${progress.overall}%` }} /></div></div></div>
      <div className="command-row">{commands.map((command) => {
        const Icon = command.icon
        const enabled = legalActions.includes(command.id)
        const cost = command.id === 'conquer' ? effectiveRoute ? UNITY_ROUTE_RULES[effectiveRoute] : undefined : CLUSTER_COMMAND_COSTS[command.id]
        const costText = cost ? formatClusterCost('resources' in cost ? cost.resources : cost, 'fleet' in cost ? cost.fleet : 0) : ''
        return <button aria-label={`${command.label}：${enabled ? `${command.detail}；${costText}` : actionRequirement(command.id)}`} className={`command-button ${command.id}`} disabled={!enabled} onClick={() => issue(command.id)} key={command.id}><Icon size={20} /><span><b>{command.label}</b><small>{enabled ? `${command.detail} · ${costText}` : actionRequirement(command.id)}</small></span></button>
      })}</div>
      <div className="execution-row"><span className="realtime-lock"><Gauge size={14} /> 世界持续推进 · 1×</span><button className="issue-order" disabled={!suggestedAction} onClick={() => suggestedAction && issue(suggestedAction)}><Crosshair size={18} /> {suggestedAction ? `执行${actionName(suggestedAction)}` : '请选择可行动节点'} <ArrowRight size={16} /></button></div>
    </section>

    <aside className="selected-system panel-soft">
      <span className={`system-owner ${selectedState.owner}`}>{ownerName(selectedState.owner, selectedState)}</span>
      <h2>{selectedState.status === 'unknown' ? '未解析信号' : selectedSystem.name}</h2>{selectedState.status !== 'unknown' ? <PlanetReadout systemName={selectedSystem.name} planetIndices={planetAtlasIndices(props.cluster.seed, selectedSystem.id)} /> : null}<p>{selectedState.status === 'unknown' ? '必须先派遣探针，真实归属仍被战争迷雾遮蔽。' : selectedSystem.subtitle}</p><strong>{selectedState.status === 'unknown' ? '情报等级 · FRONTIER' : `${statusName(selectedState.status)} · ${selectedSystem.value}`}</strong>
      {legalActions.includes('develop') && <div className="system-choice-grid"><span>发展模板</span>{specializations.map((item) => <button className={specialization === item ? 'selected' : ''} onClick={() => setSpecialization(item)} key={item}>{specializationLabels[item]}</button>)}</div>}
      {legalActions.includes('conquer') && <div className="system-choice-grid unity"><span>统一手段</span>{unityRoutes.map((item) => {
        const rule = UNITY_ROUTE_RULES[item]
        const cost = formatClusterCost(rule.resources, rule.fleet)
        return <button disabled={!availableRoutes.includes(item)} className={effectiveRoute === item ? 'selected' : ''} onClick={() => setRoute(item)} aria-label={`${unityRouteLabels[item]}，${cost}。${rule.consequence}`} title={`${cost} · ${rule.consequence}`} key={item}>{unityRouteLabels[item]}<small>{cost}</small></button>
      })}</div>}
      <button className="selected-primary" disabled={!suggestedAction} onClick={() => suggestedAction && issue(suggestedAction)}>{suggestedAction ? `${actionName(suggestedAction)} · ${selectedSystem.name}` : '当前没有合法指令'} <ArrowRight size={14} /></button>
    </aside>

    <aside className="events-glass"><span>权威实时战报</span>{props.events.slice(-3).reverse().map((event, index) => <p key={`${event}-${index}`}>{event}</p>)}</aside>
    {progress.victoryReady && <button className="ascend-button" onClick={props.onComplete}>星团归一 · 拉远至星系 <ArrowRight size={16} /></button>}
    {delegationOpen && <div className="delegation-modal" role="dialog" aria-modal="true" aria-label="长期 AI 托管合同"><section>
      <button className="delegation-close" onClick={() => setDelegationOpen(false)} aria-label="关闭长期托管"><X size={18} /></button>
      <div className="delegation-heading"><ShieldCheck size={24} /><div><span>SERVER AUTHORITY</span><h2>{delegationActive ? '文明正在远航' : '签订长期托管合同'}</h2></div></div>
      {delegationActive ? <>
        <p>本地模拟已经停止，服务端统一大脑按合同接管第 4 层。任何战争、根绝或不可逆政治承诺仍会停下等待你。</p>
        <div className="delegation-proof"><span>{props.delegation?.directiveSource === 'model-gateway' ? 'LLM 统一大脑' : '确定性规则大脑'}</span><b>{props.delegation?.directiveSummary}</b><small>合同到期 · {formatDelegationTime(props.delegation?.expiresAtMs)}</small></div>
        {props.delegationState === 'error' && <p className="delegation-error">{props.delegationError}</p>}
        <button className="delegation-primary" disabled={props.delegationState === 'handoff'} onClick={props.onHandoff}>{props.delegationState === 'handoff' ? '正在核验事件链…' : '接回文明并查看报告'} <ArrowRight size={15} /></button>
      </> : <>
        <p>长战局不依赖浏览器后台计时。服务器会取得临时权威租约，按 10Hz 语义批量推进，只在新战略出现时调用统一大脑。</p>
        <div className="delegation-duration" aria-label="托管时长">{([1, 4, 8, 12] as const).map((hours) => <button className={delegationDuration === hours ? 'selected' : ''} onClick={() => setDelegationDuration(hours)} key={hours}><b>{hours}</b><span>小时</span></button>)}</div>
        <ul><li>探索、扩张、开发与科技研究</li><li>允许一次性有限舰队改编</li><li>每种资源至少保留 18% 或 20 点</li><li>不授权战争、根绝与外交承诺</li></ul>
        {props.delegationState === 'error' && <p className="delegation-error">{props.delegationError}</p>}
        <button className="delegation-primary" disabled={props.delegationState === 'starting'} onClick={() => props.onStartDelegation(delegationDuration)}>{props.delegationState === 'starting' ? '正在重放检查点…' : `托管 ${delegationDuration} 小时`} <ArrowRight size={15} /></button>
      </>}
    </section></div>}
  </main>
}

function PlanetReadout({ systemName, planetIndices }: { systemName: string; planetIndices: number[] }) {
  return <div className="planet-readout" aria-label={`${systemName}的轨道行星`}>
    {planetIndices.map((planetIndex, index) => <span className="planet-atlas" style={planetAtlasStyle(planetIndex)} aria-label={`轨道行星 ${index + 1}`} key={planetIndex + index} />)}
  </div>
}

function planetAtlasIndices(seed: number, systemId: string) {
  return [0, 1, 2].map((slot) => atlasIndex(seed, systemId, 0x9e3779b9 ^ (slot * 0x45d9f3b)))
}

function atlasIndex(seed: number, id: string, salt: number) {
  let hash = (seed ^ salt) >>> 0
  for (const character of id) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619)
  return (hash >>> 0) % 25
}

function planetAtlasStyle(index: number): CSSProperties {
  const column = index % 5
  const row = Math.floor(index / 5)
  return {
    backgroundImage: 'url(/assets/planets/planet-atlas-25-v1.webp)',
    backgroundPosition: `${column * 25}% ${row * 25}%`,
  }
}

function Objective({ label, value, done }: { label: string; value: string; done: boolean }) { return <div className={done ? 'done' : ''}><i>{done ? '✓' : '·'}</i><span>{label}</span><b>{value}</b></div> }
function IntentBar({ label, value }: { label: string; value: number }) { return <div className="intent-bar"><span>{label}</span><i><b style={{ width: `${value}%` }} /></i><em>{value}%</em></div> }
function ownerName(owner: ClusterSystemState['owner'], state: ClusterSystemState) { if (state.integrated) return '已纳入共同体'; return ({ self: '我方控制', neutral: '中立 / 可接触', rival: '敌对文明', unknown: '战争迷雾' })[owner] }
function statusName(status: ClusterSystemState['status']) { return ({ unknown: '未知', surveyed: '已勘探', outpost: '前哨', colony: '整合区', developed: '专业化节点' })[status] }
function actionName(action?: string) { return ({ explore: '探索', expand: '扩张', develop: '开发', conquer: '统一', research: '研究科技', refit: '调整舰队' } as Record<string, string>)[action ?? 'explore'] ?? '制定战略' }
function actionRequirement(action: ClusterCommandType) { return ({ explore: '选择相邻未知信号', expand: '选择邻接的无主星域', develop: '选择我方前哨', conquer: '选择已接触同源首都' })[action] }
function routePercent(cluster: ClusterCampaignState, route: UnityRoute) { const total = Object.values(cluster.routeScores).reduce((sum, value) => sum + value, 0); return total ? Math.round(cluster.routeScores[route] / total * 100) : route === 'federation' ? 34 : route === 'assimilation' ? 33 : route === 'hegemony' ? 33 : 0 }
function dominantFleetArchetype(cluster: ClusterCampaignState) {
  const composition = cluster.fleetComposition ?? { assault: 4, guard: 4, disruptor: 4 }
  return (Object.keys(composition) as Array<'assault' | 'guard' | 'disruptor'>).sort((left, right) => composition[right] - composition[left] || left.localeCompare(right))[0]
}
function formatDelegationTime(timestamp?: number) { return timestamp ? new Intl.DateTimeFormat('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(timestamp)) : '等待服务端确认' }
function formatClusterCost(resources: Partial<ClusterCampaignState['resources']>, fleet = 0) {
  const labels: Array<[keyof ClusterCampaignState['resources'], string]> = [['energy', '能'], ['materials', '材'], ['knowledge', '知'], ['influence', '影']]
  const parts = labels.flatMap(([key, label]) => resources[key] ? [`${label}−${resources[key]}`] : [])
  if (fleet) parts.push(`战力−${fleet}`)
  return parts.join(' · ') || '无资源成本'
}
