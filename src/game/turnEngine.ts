import type { CampaignDifficulty, CouncilOrder, CouncilResourceKey, CouncilState, DoctrineAxis, SocialAxis, SpeciesBlueprint } from './types'

export const COUNCIL_ACTION_POINTS = 2
export const COUNCIL_PROGRESS_TARGET = 12
export const COUNCIL_TURN_TARGET = 12
export const DOCTRINE_COMMITMENT_MIN = 2

export const councilOrders: Record<2 | 3, CouncilOrder[]> = {
  2: [
    { id: 'scout', title: '派出回声侦察者', detail: '揭开相邻氏族的需求、恐惧与可谈条件。', icon: 'compass', cost: 1, resourceDelta: { knowledge: 2 }, progressDelta: 1, socialDelta: { neutral: 1 }, inheritedStat: 'intellect', tags: ['scout'] },
    { id: 'forage', title: '分散采集潮汐谷', detail: '允许小队自行寻找食物，供给增加但秩序更松散。', icon: 'landmark', cost: 1, resourceDelta: { supply: 3, unity: -1 }, progressDelta: 0, socialDelta: { chaotic: 2 }, inheritedStat: 'agility', tags: ['economy'] },
    { id: 'share', title: '开放公共储藏室', detail: '消耗一部分食物，换取危机中的共同信任。', icon: 'shield', cost: 1, resourceDelta: { supply: -1, unity: 3 }, progressDelta: 1, socialDelta: { lawful: 2 }, inheritedStat: 'recovery', tags: ['aid'] },
    { id: 'alliance', title: '献出共鸣盟约', detail: '以记忆和威望担保条约，吸纳一个同源氏族。', icon: 'handshake', cost: 1, resourceDelta: { knowledge: -1, unity: 1 }, progressDelta: 2, socialDelta: { lawful: 1, neutral: 1 }, inheritedStat: 'mentalResistance', tags: ['diplomacy'] },
    { id: 'raid', title: '突袭鸣骨高原', detail: '夺取补给并迫使敌对氏族谈判，失败会留下世仇。', icon: 'swords', cost: 1, resourceDelta: { supply: 2, unity: -1 }, progressDelta: 1, socialDelta: { chaotic: 2 }, inheritedStat: 'power', tags: ['war'] },
    { id: 'ritual', title: '举行共同节律仪式', detail: '让分散营地同时回应同一段信号。', icon: 'sparkles', cost: 1, resourceDelta: { knowledge: -1, unity: 2 }, progressDelta: 1, socialDelta: { lawful: 1 }, inheritedStat: 'control', tags: ['ritual'] },
  ],
  3: [
    { id: 'industry', title: '接通极昼能源网', detail: '把地区产能接入全球工程，但会短暂压低民意。', icon: 'landmark', cost: 1, resourceDelta: { supply: 3, unity: -1 }, progressDelta: 1, doctrineDelta: { mechanical: 1 }, inheritedStat: 'resistance', tags: ['economy'] },
    { id: 'research', title: '建立轨道观测阵列', detail: '公开深空数据，为所有飞升路线积累研究。', icon: 'compass', cost: 1, resourceDelta: { knowledge: 3, supply: -1 }, progressDelta: 1, socialDelta: { neutral: 1 }, inheritedStat: 'intellect', tags: ['science'] },
    { id: 'reform', title: '召开全球共同体大会', detail: '用地区自治换取发射计划的政治合法性。', icon: 'handshake', cost: 1, resourceDelta: { unity: 3, knowledge: -1 }, progressDelta: 1, socialDelta: { lawful: 1, neutral: 1 }, inheritedStat: 'mentalResistance', tags: ['diplomacy'] },
    { id: 'gene-project', title: '培育活体推进器', detail: '把原初构型放大为可穿越大气层的生命工程。', icon: 'shield', cost: 1, resourceDelta: { knowledge: -1, supply: -1 }, progressDelta: 1, doctrineDelta: { biological: 2 }, inheritedStat: 'vitality', tags: ['doctrine', 'biological'] },
    { id: 'psi-project', title: '点燃行星共鸣场', detail: '让多个地区以同一心智节律协作航天工程。', icon: 'sparkles', cost: 1, resourceDelta: { knowledge: -2, unity: 1 }, progressDelta: 1, doctrineDelta: { psionic: 2 }, inheritedStat: 'anomaly', tags: ['doctrine', 'psionic'] },
    { id: 'machine-project', title: '部署自治制造群', detail: '把飞船拆成可并行复制的标准模块。', icon: 'swords', cost: 1, resourceDelta: { supply: -2, knowledge: 1 }, progressDelta: 1, doctrineDelta: { mechanical: 2 }, inheritedStat: 'accuracy', tags: ['doctrine', 'mechanical'] },
  ],
}

const crisisByLayer: Record<2 | 3, Array<{ title: string; resource: CouncilResourceKey; delta: number }>> = {
  2: [
    { title: '漫长旱季逼近，储藏消耗增加。', resource: 'supply', delta: -1 },
    { title: '旧氏族散播盟约将夺走自由的传言。', resource: 'unity', delta: -1 },
    { title: '共同威胁迫使各营地公开真实立场。', resource: 'knowledge', delta: 1 },
    { title: '迁徙兽群压缩了各营地的采集半径。', resource: 'supply', delta: -1 },
    { title: '旧盟友要求重新谈判边界。', resource: 'unity', delta: -1 },
    { title: '一座古老祭场被重新发现。', resource: 'knowledge', delta: 1 },
    { title: '幼体数量激增，公共储藏面临新的分配争议。', resource: 'supply', delta: -1 },
    { title: '边境氏族带回一套可验证的远行星图。', resource: 'knowledge', delta: 1 },
    { title: '两支旧敌请求在共同水源旁交换人质。', resource: 'unity', delta: 1 },
    { title: '迁徙路线突然改道，分散营地被迫共享猎场。', resource: 'supply', delta: -1 },
    { title: '年轻猎手拒绝继承旧日世仇。', resource: 'unity', delta: 1 },
    { title: '最后一个孤立氏族公开了自己的祖先记忆。', resource: 'knowledge', delta: 1 },
  ],
  3: [
    { title: '极昼电网过载，工业库存被迫检修。', resource: 'supply', delta: -1 },
    { title: '范式试验引发全球伦理争论。', resource: 'unity', delta: -1 },
    { title: '发射窗口提前，轨道数据获得紧急加速。', resource: 'knowledge', delta: 1 },
    { title: '全球物流被异常气候切断一段时间。', resource: 'supply', delta: -1 },
    { title: '反对派要求公开范式试验的代价。', resource: 'unity', delta: -1 },
    { title: '近轨观测捕获了罕见的深空脉冲。', resource: 'knowledge', delta: 1 },
    { title: '全球城市要求分享飞升工程的直接收益。', resource: 'unity', delta: -1 },
    { title: '自动化矿带提前完成了下一批轨道材料。', resource: 'supply', delta: 1 },
    { title: '一次失败试验迫使三条范式路线公开风险。', resource: 'knowledge', delta: 1 },
    { title: '赤道发射场遭遇百年风暴，工业被迫转入保全。', resource: 'supply', delta: -1 },
    { title: '第一批轨道居民向地表发送共同誓词。', resource: 'unity', delta: 1 },
    { title: '深空窗口最终稳定，飞船进入不可逆发射倒计时。', resource: 'knowledge', delta: 1 },
  ],
}

export function createCouncilState(layer: 2 | 3, difficulty: CampaignDifficulty = 'frontier'): CouncilState {
  const resourceModifier = difficulty === 'origin' ? 2 : difficulty === 'abyss' ? -1 : 0
  return {
    schemaVersion: 1,
    layer,
    turn: 0,
    selectedOrderIds: [],
    resources: layer === 2 ? { supply: 7 + resourceModifier, unity: 5 + resourceModifier, knowledge: 4 + resourceModifier } : { supply: 6 + resourceModifier, unity: 6 + resourceModifier, knowledge: 5 + resourceModifier },
    progress: 0,
    social: { lawful: 0, neutral: 0, chaotic: 0 },
    doctrineProgress: { biological: 0, psionic: 0, mechanical: 0 },
    stability: difficulty === 'origin' ? 7 : difficulty === 'abyss' ? 5 : 6,
    setbacks: 0,
    difficulty,
    reports: [],
  }
}

export function migrateCouncilState(layer: 2 | 3, saved: CouncilState | undefined, legacyTurn = 0) {
  if (saved?.schemaVersion === 1 && saved.layer === layer) {
    const difficulty: CampaignDifficulty = saved.difficulty === 'origin' || saved.difficulty === 'abyss' ? saved.difficulty : 'frontier'
    const initial = createCouncilState(layer, difficulty)
    return {
      ...initial,
      ...saved,
      selectedOrderIds: Array.isArray(saved.selectedOrderIds) ? saved.selectedOrderIds.filter((id) => councilOrders[layer].some((order) => order.id === id)).slice(0, COUNCIL_ACTION_POINTS) : [],
      progress: clamp(safeInt(saved.progress, 0), 0, COUNCIL_PROGRESS_TARGET),
      stability: clamp(safeInt(saved.stability, initial.stability), 0, 8),
      setbacks: clamp(safeInt(saved.setbacks, 0), 0, 12),
      difficulty,
    }
  }
  const initial = createCouncilState(layer)
  const turn = Math.max(0, Math.min(COUNCIL_TURN_TARGET, Number.isInteger(legacyTurn) ? legacyTurn : 0))
  return { ...initial, turn, progress: Math.min(COUNCIL_PROGRESS_TARGET, turn * 2) }
}

export function toggleCouncilOrder(state: CouncilState, orderId: string): CouncilState {
  const available = councilOrders[state.layer]
  const order = available.find((candidate) => candidate.id === orderId)
  if (!order) return state
  if (state.selectedOrderIds.includes(orderId)) return { ...state, selectedOrderIds: state.selectedOrderIds.filter((id) => id !== orderId) }
  const spent = state.selectedOrderIds.reduce((total, id) => total + (available.find((candidate) => candidate.id === id)?.cost ?? 0), 0)
  if (spent + order.cost > COUNCIL_ACTION_POINTS) return state
  if (!canFundCouncilOrder(state, order)) return state
  return { ...state, selectedOrderIds: [...state.selectedOrderIds, orderId] }
}

export function canFundCouncilOrder(state: CouncilState, order: CouncilOrder) {
  const selected = state.selectedOrderIds.flatMap((id) => {
    const candidate = councilOrders[state.layer].find((item) => item.id === id)
    return candidate ? [candidate] : []
  })
  return (Object.keys(state.resources) as CouncilResourceKey[]).every((key) => {
    const committedCost = [...selected, order].reduce((total, candidate) => total + Math.max(0, -(candidate.resourceDelta[key] ?? 0)), 0)
    return committedCost <= state.resources[key]
  })
}

export function resolveCouncilTurn(state: CouncilState, blueprint: SpeciesBlueprint | null): CouncilState {
  if (!state.selectedOrderIds.length) return state
  const orders = state.selectedOrderIds.flatMap((id) => {
    const order = councilOrders[state.layer].find((candidate) => candidate.id === id)
    return order ? [order] : []
  })
  const resources = { ...state.resources }
  const social = { ...state.social }
  const doctrineProgress = { ...state.doctrineProgress }
  const lines: string[] = []
  let progress = state.progress
  let inheritedProof: string | undefined

  for (const order of orders) {
    applyDelta(resources, order.resourceDelta)
    applyDelta(social, order.socialDelta)
    applyDelta(doctrineProgress, order.doctrineDelta)
    progress += order.progressDelta
    lines.push(`${order.title}：${formatDelta(order.resourceDelta)}${order.progressDelta ? `，统一进度 +${order.progressDelta}` : ''}。`)
    if (!inheritedProof && blueprint && order.inheritedStat && blueprint.stats[order.inheritedStat] >= 7) {
      const bonusResource: CouncilResourceKey = order.tags.includes('economy') ? 'supply' : order.tags.includes('war') ? 'unity' : 'knowledge'
      resources[bonusResource] += 1
      inheritedProof = `${blueprint.speciesName}的${statName(order.inheritedStat)}达到 ${blueprint.stats[order.inheritedStat]}，令“${order.title}”额外产生 1 点${resourceName(state.layer, bonusResource)}。`
    }
  }

  const crisis = crisisByLayer[state.layer][state.turn % crisisByLayer[state.layer].length]
  resources[crisis.resource] += crisis.delta
  lines.push(`${crisis.title} ${resourceName(state.layer, crisis.resource)} ${signed(crisis.delta)}。`)
  for (const key of Object.keys(resources) as CouncilResourceKey[]) resources[key] = clamp(resources[key], 0, 20)
  const exhausted = (Object.keys(resources) as CouncilResourceKey[]).filter((key) => resources[key] === 0)
  const stabilityLoss = exhausted.length ? Math.min(2, exhausted.length) : 0
  const stabilityGain = orders.some((order) => order.tags.includes('aid') || order.tags.includes('diplomacy')) ? 1 : 0
  const stability = clamp(state.stability - stabilityLoss + stabilityGain, 0, 8)
  const setback = stability === 0
  if (stabilityLoss) lines.push(`${exhausted.map((key) => resourceName(state.layer, key)).join('、')}耗尽，文明稳定度 −${stabilityLoss}。`)
  if (stabilityGain) lines.push('互助或外交行动暂时稳住了共同体。')
  if (setback) lines.push('共同体失去连续性，本期统一成果回退 1；下一期必须优先恢复资源。')

  const nextTurn = state.turn + 1
  return {
    ...state,
    turn: nextTurn,
    selectedOrderIds: [],
    resources,
    // Progress is a completion meter, not an overflowing score. Capping it at
    // the visible target keeps the end-state truthful (never "5/4") while
    // social and doctrine deltas retain the consequences of extra actions.
    progress: clamp(progress - (setback ? 1 : 0), 0, COUNCIL_PROGRESS_TARGET),
    social,
    doctrineProgress,
    stability,
    setbacks: state.setbacks + (setback ? 1 : 0),
    reports: [...state.reports, { turn: nextTurn, title: state.layer === 2 ? `第 ${nextTurn} 季度议事结算` : `第 ${nextTurn} 期全球议程结算`, lines, inheritedProof }],
  }
}

export function canCompleteCouncil(state: CouncilState, doctrine: string) {
  const progressReady = state.progress >= COUNCIL_PROGRESS_TARGET
  const doctrineReady = state.layer === 2 || doctrineProgressForLabel(state, doctrine) >= DOCTRINE_COMMITMENT_MIN
  return state.turn >= COUNCIL_TURN_TARGET && progressReady && state.stability > 0 && doctrineReady
}

export function doctrineProgressForLabel(state: CouncilState, doctrine: string) {
  if (doctrine === '肉体飞升') return state.doctrineProgress.biological
  if (doctrine === '灵能飞升') return state.doctrineProgress.psionic
  if (doctrine === '机械飞升') return state.doctrineProgress.mechanical
  return 0
}

export function dominantSocialAxis(state: CouncilState): SocialAxis {
  let best: SocialAxis = 'neutral'
  for (const axis of ['lawful', 'chaotic'] as const) {
    if (state.social[axis] > state.social[best]) best = axis
  }
  return best
}

export function doctrineAxisLabel(axis: DoctrineAxis) {
  return axis === 'biological' ? '肉体飞升' : axis === 'psionic' ? '灵能飞升' : '机械飞升'
}

function applyDelta<T extends string>(target: Record<T, number>, delta?: Partial<Record<T, number>>) {
  if (!delta) return
  for (const [key, value] of Object.entries(delta) as Array<[T, number]>) target[key] += value
}

function formatDelta(delta: Partial<Record<CouncilResourceKey, number>>) {
  const entries = Object.entries(delta) as Array<[CouncilResourceKey, number]>
  return entries.length ? entries.map(([key, value]) => `${key === 'supply' ? '供给' : key === 'unity' ? '共同体' : '知识'} ${signed(value)}`).join('，') : '局势保持稳定'
}

function resourceName(layer: 2 | 3, key: CouncilResourceKey) {
  const names = layer === 2 ? { supply: '食物', unity: '凝聚力', knowledge: '威望' } : { supply: '工业', unity: '民意', knowledge: '研究' }
  return names[key]
}

function statName(key: keyof SpeciesBlueprint['stats']) {
  const names: Partial<Record<keyof SpeciesBlueprint['stats'], string>> = { intellect: '智力', agility: '敏捷', recovery: '恢复', mentalResistance: '精神抗性', power: '力量', control: '控制', resistance: '抗性', vitality: '生命', anomaly: '异常', accuracy: '命中' }
  return names[key] ?? key
}

function signed(value: number) {
  return `${value >= 0 ? '+' : ''}${value}`
}

function clamp(value: number, minimum: number, maximum: number) {
  return Math.min(maximum, Math.max(minimum, value))
}

function safeInt(value: unknown, fallback: number) {
  return typeof value === 'number' && Number.isFinite(value) ? Math.trunc(value) : fallback
}
