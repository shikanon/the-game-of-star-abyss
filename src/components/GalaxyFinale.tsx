import {
  ArrowRight,
  BookOpenText,
  Bot,
  BrainCircuit,
  Crown,
  Eye,
  Handshake,
  Orbit,
  RadioTower,
  ScanSearch,
  Shield,
  Sparkles,
  Swords,
  Telescope,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { createGalaxyMap, galaxyIdealDetails, galaxyIdealLabels, getCivilizationBundleForNode } from '../game/galaxyData'
import { getGalaxyProgress, getLegalGalaxyActions, isGalaxyCivilizationResolved } from '../game/galaxyEngine'
import { fleetLabels, opponentCombatProfile, resolveBattlegroupPower, scenarioLabels } from '../game/strategyTech'
import type { DomainEvent, GalaxyCampaignState, GalaxyCommandType, GalaxyIdeal, Trait } from '../game/types'
import { FactionFleetIcon } from './FactionFleetIcon'
import { MapGestureViewport } from './MapGestureViewport'
import { PixiWorldMap } from './PixiWorldMap'

type GalaxyFinaleProps = {
  galaxy: GalaxyCampaignState
  traits: Trait[]
  events: DomainEvent[]
  realtimeEvents: string[]
  selected: string
  tick: number
  archiveHash?: string
  cloudArchiveId?: string
  onSelect: (nodeId: string) => void
  onCommand: (command: GalaxyCommandType, targetId?: string, options?: { ideal?: GalaxyIdeal; battlegroupId?: string }) => void
  onComplete: () => void
}

const ideals: Array<{ id: GalaxyIdeal; icon: typeof Crown }> = [
  { id: 'symbiosis', icon: Handshake },
  { id: 'hegemony', icon: Crown },
  { id: 'transcendence', icon: BrainCircuit },
  { id: 'watch', icon: Telescope },
]

const actionMeta: Record<Exclude<GalaxyCommandType, 'commit'>, { label: string; detail: string; icon: typeof Eye }> = {
  observe: { label: '阅读自传', detail: '洞察 −6', icon: ScanSearch },
  negotiate: { label: '派遣使团', detail: '授权 −12', icon: Handshake },
  project: { label: '投射理念', detail: '洞察 −12 · 授权 −5', icon: RadioTower },
  campaign: { label: '调动战团', detail: '战力 −18 · 授权 −4', icon: Swords },
  stabilize: { label: '修复连续性', detail: '洞察 −12 · 授权 −8', icon: Shield },
}

export function GalaxyFinale({ galaxy, traits, events, realtimeEvents, selected, tick, archiveHash, cloudArchiveId, onSelect, onCommand, onComplete }: GalaxyFinaleProps) {
  const [selectedBattlegroupId, setSelectedBattlegroupId] = useState(galaxy.battlegroups[0]?.id ?? '')
  const map = useMemo(() => createGalaxyMap(galaxy.seed), [galaxy.seed])
  const progress = getGalaxyProgress(galaxy)
  const selectedDefinition = map.nodeById.get(selected) ?? map.nodeById.get('choir')!
  const selectedState = galaxy.nodes[selectedDefinition.id]
  const selectedBundle = getCivilizationBundleForNode(selectedDefinition.id)
  const combatProfile = selectedBundle ? opponentCombatProfile(selectedBundle.bundleId) : undefined
  const legalActions = getLegalGalaxyActions(galaxy, selectedDefinition.id).filter((action): action is Exclude<GalaxyCommandType, 'commit'> => action !== 'commit')
  const stateHash = galaxy.stateHash.toUpperCase()
  const selectedBattlegroup = galaxy.battlegroups.find((group) => group.id === selectedBattlegroupId && group.integrity > 20)
    ?? galaxy.battlegroups.find((group) => group.integrity > 20)
  const combatForecast = combatProfile && selectedBattlegroup ? resolveBattlegroupPower({
    basePower: selectedBattlegroup.power,
    archetype: selectedBattlegroup.archetype ?? 'assault',
    opponent: combatProfile.archetype,
    scenario: combatProfile.scenario,
    technology: galaxy.technology,
  }) : undefined

  useEffect(() => {
    if (selectedBattlegroup && selectedBattlegroup.id !== selectedBattlegroupId) setSelectedBattlegroupId(selectedBattlegroup.id)
  }, [selectedBattlegroup, selectedBattlegroupId])

  return <main className="galaxy-command-layout">
    <aside className="galaxy-doctrine panel-soft">
      <div className="galaxy-kicker"><Orbit size={15} /> 第 5 层 · 星系终局</div>
      <h1>{galaxy.ending ? galaxy.ending.title : '让世界拥有你的形状'}</h1>
      <p>{galaxy.ending?.detail ?? '读懂异源文明的自传，再决定要与它们对话、改写，还是以战团强制结算。'}</p>
      <div className="galaxy-progress">
        <ProgressLine label="文明解密" value={progress.discoveredCivilizations} max={progress.totalCivilizations} />
        <ProgressLine label="异源结算" value={progress.resolvedCivilizations} max={progress.totalCivilizations} />
        <ProgressLine label="理念工程" value={progress.coreProgress} max={100} suffix="%" />
      </div>
      <div className="galaxy-resources" aria-live="polite" aria-label={`星系权威资源，时间 ${tick}`}>
        <span><i className="cyan" />洞察 <b>{galaxy.resources.insight}</b></span>
        <span><i className="gold" />授权 <b>{galaxy.resources.mandate}</b></span>
        <span><i className="red" />战力 <b>{galaxy.resources.force}</b></span>
        <em>T+{tick} · {stateHash.slice(0, 6)}</em>
      </div>
      <div className="galaxy-continuity"><span>星系压力 <b>{galaxy.pressure}/100</b></span><span className={galaxy.playerIntegrity <= 35 ? 'critical' : ''}>文明连续性 <b>{galaxy.playerIntegrity}/110</b></span></div>
      <div className="galaxy-legacy">
        <span>你带来的四层证据</span>
        {traits.map((trait) => <em className={trait.tone} key={trait.id}>{trait.label}</em>)}
      </div>
      <div className="galaxy-events">
        <span><Bot size={13} /> 统一大脑决策流 · T+{tick}</span>
        {(realtimeEvents.slice(-3).length ? realtimeEvents.slice(-3) : ['十二个陌生文明正在读取你的公开自传。']).map((event, index) => <p key={`${event}-${index}`}>{event}</p>)}
      </div>
    </aside>

    <section className="galaxy-board" aria-label="星系理念战场">
      <MapGestureViewport className="galaxy-map-gesture" label="星系理念战场">
        <div className="galaxy-map-world">
          <PixiWorldMap kind="galaxy" galaxy={galaxy} nodes={map.nodes} edges={map.edges} selectedId={selectedDefinition.id} selectedBattlegroupId={selectedBattlegroup?.id} />
          <div className="world-hit-layer" aria-label="星系交互目标">
            {map.nodes.map((definition) => {
              const state = galaxy.nodes[definition.id]
              const active = selectedDefinition.id === definition.id
              const resolved = isGalaxyCivilizationResolved(galaxy, definition.id)
              const bundle = state.discovered ? getCivilizationBundleForNode(definition.id) : undefined
              const profile = bundle ? opponentCombatProfile(bundle.bundleId) : undefined
              return <button
                aria-label={`${definition.name}，${state.discovered ? definition.subtitle : '尚未解密'}`}
                className={`galaxy-node world-hit-target ${definition.kind} ${state.stance} ${active ? 'active' : ''} ${resolved ? 'resolved' : ''}`}
                key={definition.id}
                style={{ left: `${definition.x}%`, top: `${definition.y}%` }}
                onClick={() => onSelect(definition.id)}
              >{bundle && profile ? <FactionFleetIcon bundleId={bundle.bundleId} archetype={profile.archetype} className="galaxy-node-fleet-icon" /> : null}</button>
            })}
            {galaxy.battlegroups.map((group, index) => {
              const node = map.nodeById.get(group.nodeId)!
              return <button type="button" className={`battlegroup-token world-hit-target ${selectedBattlegroup?.id === group.id ? 'selected' : ''}`} key={group.id} style={{ left: `calc(${node.x}% + ${index * 20 - 10}px)`, top: `calc(${node.y}% - 30px)` }} title={`${group.name} · 战力 ${group.power} · 完整度 ${group.integrity}%`} aria-label={`选择${group.name}，战力${group.power}，完整度${group.integrity}%`} disabled={group.integrity <= 20} onClick={() => setSelectedBattlegroupId(group.id)}><FactionFleetIcon doctrine={galaxy.technology?.doctrine ?? 'biological'} archetype={group.archetype ?? 'assault'} className="battlegroup-token-icon" /></button>
            })}
          </div>
        </div>
      </MapGestureViewport>
      <div className="galaxy-clock">随机星图 {galaxy.mapId.toUpperCase()} · 10 HZ · 无暂停 · {stateHash}</div>
      {!galaxy.selectedIdeal && <IdealCommitment onCommit={(ideal) => onCommand('commit', undefined, { ideal })} />}
      {galaxy.ending && <div className="galaxy-ending-callout">
        <Sparkles size={18} />
        <div><b>{galaxy.ending.title}</b><span>终态 {stateHash} · {archiveHash ? `档案 ${archiveHash.toUpperCase()} 已封存${cloudArchiveId ? ` · 云签 ${cloudArchiveId.toUpperCase()}` : ''}` : '事件档案正在后台封存'}</span></div>
        <button onClick={onComplete}>{archiveHash ? '查看' : '生成'}《文明创世史》 <ArrowRight size={15} /></button>
      </div>}
    </section>

    <aside className="civilization-dossier panel-soft">
      <div className="dossier-type">{selectedDefinition.kind === 'civilization' ? 'CIVILIZATION BUNDLE' : selectedDefinition.kind === 'core' ? 'FINAL PROJECT' : 'STRATEGIC NODE'}</div>
      <h2>{selectedDefinition.kind === 'civilization' && !selectedState.discovered ? '加密文明镜像' : selectedDefinition.name}</h2>
      {selectedBundle ? <>
        <p className="civilization-epithet">{selectedState.discovered ? selectedBundle.epithet : '阅读它的公开历史，才能让异己从威胁轮廓变成可理解的文明。'}</p>
        <div className="brain-signature"><Bot size={14} /><span>{selectedBundle.brainModel === 'model-gateway' ? 'LLM 统一大脑 / 规则回退' : '本地确定性统一大脑'}</span><b>{selectedState.discovered ? selectedBundle.checksum : 'REDACTED'}</b></div>
        {selectedState.opponentPosture && <div className={`opponent-posture ${selectedState.opponentPosture}`}>当前战略姿态 · {selectedState.opponentPosture === 'translate' ? '翻译理念' : selectedState.opponentPosture === 'contest' ? '争夺叙事' : '升级对抗'}</div>}
        <div className="alignment-meter"><span>理念响应</span><b>{selectedState.alignment}%</b><i><em style={{ width: `${selectedState.alignment}%` }} /></i></div>
        {selectedState.discovered && <>
          <div className="dossier-tags">{selectedBundle.originTraits.map((trait) => <span key={trait}>{trait}</span>)}</div>
          <strong className="dossier-doctrine">{selectedBundle.doctrine}</strong>
          {combatProfile && <div className="dossier-combat-profile"><FactionFleetIcon bundleId={selectedBundle.bundleId} archetype={combatProfile.archetype} className="dossier-fleet-icon" /><div><span>{scenarioLabels[combatProfile.scenario]}</span><b>{fleetLabels[combatProfile.archetype]} · {combatProfile.signatureTechnology}</b>{combatForecast && <small className={combatForecast.counterMultiplier > 1 ? 'advantage' : combatForecast.counterMultiplier < 1 ? 'disadvantage' : ''}>{combatForecast.counterMultiplier > 1 ? '我方舰种克制' : combatForecast.counterMultiplier < 1 ? '我方舰种受制' : '舰种对等'} · 有效战力 {combatForecast.effectivePower}</small>}</div></div>}
          <div className="autobiography-facts"><span>公开自传</span>{selectedBundle.publicHistoryFacts.map((fact) => <p key={fact}>{fact}</p>)}</div>
        </>}
      </> : <>
        <p className="civilization-epithet">{selectedDefinition.kind === 'core' ? `在十二个异源文明完成结算后，以“${galaxy.selectedIdeal ? galaxyIdealLabels[galaxy.selectedIdeal] : '未定理念'}”完成两阶段终局工程。` : selectedDefinition.subtitle}</p>
        {selectedDefinition.kind === 'core' && <div className="alignment-meter"><span>工程完成度</span><b>{galaxy.coreProgress}%</b><i><em style={{ width: `${galaxy.coreProgress}%` }} /></i></div>}
      </>}
      {legalActions.includes('campaign') ? <div className="battlegroup-selector" aria-label="选择出征战团">
        <span>出征棋子</span>
        {galaxy.battlegroups.map((group) => <button type="button" disabled={group.integrity <= 20} className={selectedBattlegroup?.id === group.id ? 'selected' : ''} onClick={() => setSelectedBattlegroupId(group.id)} key={group.id}><FactionFleetIcon doctrine={galaxy.technology?.doctrine ?? 'biological'} archetype={group.archetype ?? 'assault'} className="battlegroup-selector-icon" /><span><b>{group.name}</b><small>{fleetLabels[group.archetype ?? 'assault']} · 战力 {group.power} · 完整度 {group.integrity}%</small></span></button>)}
      </div> : null}
      <div className="galaxy-actions">
        {legalActions.length ? legalActions.map((action) => {
          const meta = actionMeta[action]
          const Icon = meta.icon
          const detail = action === 'campaign' && selectedBattlegroup ? `${meta.detail} · ${selectedBattlegroup.name} ${selectedBattlegroup.integrity}%` : meta.detail
          return <button className={action} key={action} onClick={() => onCommand(action, selectedDefinition.id, action === 'campaign' ? { battlegroupId: selectedBattlegroup?.id } : undefined)}><Icon size={17} /><span><b>{selectedDefinition.kind === 'core' ? '推进终局工程' : meta.label}</b><small>{detail}</small></span><ArrowRight size={14} /></button>
        }) : <div className="no-galaxy-action">{galaxy.ending ? '终局已经封存。' : !galaxy.selectedIdeal ? '先确定一种星际理念。' : isGalaxyCivilizationResolved(galaxy, selectedDefinition.id) ? '这部异源自传已经完成结算。' : selectedDefinition.kind === 'core' ? `还需结算 ${progress.totalCivilizations - progress.resolvedCivilizations} 个异源文明。` : '选择一个异源文明节点。'}</div>}
      </div>
      <div className="chronicle-counter"><BookOpenText size={15} /><span>{archiveHash ? `${events.length} 条权威事实 · 档案 ${archiveHash.toUpperCase()} 已封存${cloudArchiveId ? ` · 云端已签名` : ''}` : `${events.length} 条权威事实正在等待终局封存`}</span></div>
    </aside>
  </main>
}

function IdealCommitment({ onCommit }: { onCommit: (ideal: GalaxyIdeal) => void }) {
  return <div className="ideal-commitment" role="dialog" aria-label="选择星际理念">
    <div><span>不可逆选择</span><h2>你要世界变成什么样？</h2><p>统一大脑将以这个理念解释对手、规划行动；之后只能承担它的收益与代价。</p></div>
    <section>{ideals.map(({ id, icon: Icon }) => <button key={id} onClick={() => onCommit(id)}><Icon size={20} /><span><b>{galaxyIdealLabels[id]}</b><small>{galaxyIdealDetails[id]}</small></span><ArrowRight size={14} /></button>)}</section>
  </div>
}

function ProgressLine({ label, value, max, suffix = '' }: { label: string; value: number; max: number; suffix?: string }) {
  return <div><span>{label}</span><i><em style={{ width: `${Math.min(100, value / max * 100)}%` }} /></i><b>{value}{suffix}{suffix ? '' : `/${max}`}</b></div>
}
