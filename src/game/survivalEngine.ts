import type { CampaignDifficulty, SpeciesBlueprint, Stats, SurvivalActionId, SurvivalRecord, SurvivalState } from './types'

export type SurvivalAction = {
  id: SurvivalActionId
  title: string
  stat: keyof Stats
  difficulty: number
  intent: string
  success: string
  failure: string
}

export type SurvivalEncounter = {
  id: string
  title: string
  copy: string
  actions: SurvivalAction[]
}

export const survivalEncounters: SurvivalEncounter[] = [
  {
    id: 'black-tide',
    title: '黑潮正在吞没礁床',
    copy: '盲目的捕食体循着震动而来。你第一次意识到：活下去，本身就是一种立场。',
    actions: [
      { id: 'signal', title: '制造假信号，扰乱猎群', stat: 'intellect', difficulty: 7, intent: '借认知结构制造多组不存在的回声。', success: '猎群被引向空无的潮沟。', failure: '回声暴露了你的藏身处。' },
      { id: 'breakthrough', title: '撕开包围，正面破局', stat: 'power', difficulty: 8, intent: '把构型力量集中在第一次直接冲撞。', success: '包围被撕开，你夺得了栖息地。', failure: '冲撞留下了深层裂伤。' },
      { id: 'flee', title: '抢在合围前潜入裂隙', stat: 'agility', difficulty: 7, intent: '沿着黑潮尚未闭合的缝隙离开。', success: '裂隙在身后闭合。', failure: '狭窄岩层磨损了你的外壳。' },
    ],
  },
  {
    id: 'acid-rain',
    title: '酸雨把天空烧成白色',
    copy: '栖息地正在失去遮蔽。饱足感下降，而新的巢穴仍隔着一段暴露荒原。',
    actions: [
      { id: 'endure', title: '展开表层，承受异常侵蚀', stat: 'abnormalResistance', difficulty: 6, intent: '让外层组织承担整场酸雨。', success: '腐蚀停在了旧表层。', failure: '酸雨穿透了尚未成熟的结构。' },
      { id: 'burrow', title: '解析地层，寻找地下热源', stat: 'intellect', difficulty: 8, intent: '从矿物温差推算一条安全路径。', success: '地下热脉成了新的巢穴。', failure: '热脉判断失误，消耗了储备。' },
      { id: 'migrate', title: '在风暴成形前完成迁徙', stat: 'speed', difficulty: 7, intent: '用速度换取更完整的栖息地。', success: '你越过了雨幕边缘。', failure: '迁徙慢了一拍，组织受到灼伤。' },
    ],
  },
  {
    id: 'other-heart',
    title: '你听见另一个心跳',
    copy: '远处传来的信号不是敌意。它和你一样，也在为延续寻找一个答案。',
    actions: [
      { id: 'share', title: '共享能量，修复它的伤口', stat: 'recovery', difficulty: 6, intent: '把自己的恢复循环暂时开放给同类。', success: '两段循环第一次互相保全。', failure: '能量交换失衡，恢复被拖慢。' },
      { id: 'display', title: '展示力量，划出安全边界', stat: 'power', difficulty: 8, intent: '用一次可控威慑换来彼此退让。', success: '对方承认了你的边界。', failure: '威慑失控，关系变得脆弱。' },
      { id: 'resonate', title: '同步节律，建立共同信号', stat: 'mentalResistance', difficulty: 6, intent: '在不丢失自我的前提下建立第一段共识。', success: '共同信号在荒原上持续回响。', failure: '外来节律扰乱了你的自我边界。' },
    ],
  },
  {
    id: 'winter-of-ash',
    title: '火山灰遮蔽了恒星',
    copy: '没有光，也没有稳定的猎场。你必须为未来的繁殖保留最后一段完整循环。',
    actions: [
      { id: 'anchor', title: '锚定热源，进入低耗休眠', stat: 'resistance', difficulty: 7, intent: '用抗性延长沉寂期。', success: '漫长黑夜没有夺走你的循环。', failure: '休眠舱壁出现不可逆裂纹。' },
      { id: 'shed', title: '脱落外层，以组织换时间', stat: 'vitality', difficulty: 6, intent: '牺牲非必要组织保存核心。', success: '你以蜕变换取了下一季。', failure: '脱落比预期更接近崩解。' },
      { id: 'guard', title: '守住温巢，驱离掠食者', stat: 'physicalResistance', difficulty: 7, intent: '让肉体承担最后的防线。', success: '温巢被保住，卵囊开始发光。', failure: '防线破裂，留下难以愈合的伤。' },
    ],
  },
  {
    id: 'first-nest',
    title: '第一座巢穴等待命名',
    copy: '另一个心跳已经靠近。此刻的选择会决定后代将如何理解“我们”。',
    actions: [
      { id: 'nest', title: '构筑可共享的巢穴', stat: 'control', difficulty: 6, intent: '把栖息地变成可重复的秩序。', success: '巢穴为后代留下了共同坐标。', failure: '结构不稳，需要重新编织。' },
      { id: 'teach', title: '传递生存记忆', stat: 'intellect', difficulty: 7, intent: '把每次伤痕写成可学习的信号。', success: '后代出生时已经拥有你的经验。', failure: '记忆传递出现了断层。' },
      { id: 'join', title: '让两个个体同步繁殖', stat: 'recovery', difficulty: 6, intent: '以共同循环保证延续。', success: '第一代后代在同步信号中睁眼。', failure: '循环需要更多时间复原。' },
    ],
  },
]

export function createSurvivalState(blueprint: SpeciesBlueprint, difficulty: CampaignDifficulty = 'frontier'): SurvivalState {
  const modifier = difficulty === 'origin' ? 3 : difficulty === 'abyss' ? -2 : 0
  const maxVitality = Math.max(7, 10 + blueprint.stats.vitality + Math.floor(blueprint.stats.resistance / 3) + modifier)
  return { schemaVersion: 1, encounter: 0, vitality: maxVitality, maxVitality, adaptation: 0, scars: 0, attempts: 0, collapsed: false, difficulty, records: [] }
}

export function migrateSurvivalState(saved: SurvivalState | undefined, blueprint: SpeciesBlueprint | null): SurvivalState | null {
  if (!blueprint) return null
  const initial = createSurvivalState(blueprint)
  if (!saved || saved.schemaVersion !== 1) return initial
  const recordIds = new Set(survivalEncounters.flatMap((encounter) => encounter.actions.map((action) => action.id)))
  const records = Array.isArray(saved.records) ? saved.records.filter((record): record is SurvivalRecord => Boolean(record && recordIds.has(record.actionId))).slice(-24) : []
  return {
    schemaVersion: 1,
    encounter: clampInt(saved.encounter, 0, survivalEncounters.length),
    vitality: clampInt(saved.vitality, 0, Math.max(initial.maxVitality + 4, 1)),
    maxVitality: clampInt(saved.maxVitality, 8, 30),
    adaptation: clampInt(saved.adaptation, 0, 12),
    scars: clampInt(saved.scars, 0, 8),
    attempts: clampInt(saved.attempts, 0, 40),
    collapsed: Boolean(saved.collapsed),
    difficulty: saved.difficulty === 'origin' || saved.difficulty === 'abyss' ? saved.difficulty : 'frontier',
    records,
  }
}

export function resolveSurvivalAction(state: SurvivalState, blueprint: SpeciesBlueprint, actionId: SurvivalActionId) {
  if (state.collapsed || state.encounter >= survivalEncounters.length) return { state, record: null }
  const encounter = survivalEncounters[state.encounter]
  const action = encounter.actions.find((candidate) => candidate.id === actionId)
  if (!action) return { state, record: null }
  const roll = seededRoll(blueprint.identitySeed, `${encounter.id}:${state.attempts}:${action.id}`) % 4
  const effective = blueprint.stats[action.stat] + state.adaptation + roll - state.scars
  const difficulty = action.difficulty + (state.difficulty === 'origin' ? -1 : state.difficulty === 'abyss' ? 1 : 0)
  const passed = effective >= difficulty
  const damage = passed ? 0 : Math.max(1, Math.min(4, difficulty - effective + 1))
  const vitality = Math.min(state.maxVitality, Math.max(0, state.vitality - damage + (passed && action.stat === 'recovery' ? 1 : 0)))
  const collapsed = vitality <= 0
  const nextEncounter = passed ? state.encounter + 1 : state.encounter
  const adaptation = Math.min(12, state.adaptation + (passed ? 0 : 1))
  const scars = Math.min(8, state.scars + (passed ? 0 : damage >= 3 ? 1 : 0))
  const detail = `${statLabel(action.stat)} ${blueprint.stats[action.stat]} + 适应 ${state.adaptation} + 环境 ${roll} − 伤痕 ${state.scars} ${passed ? '≥' : '<'} 难度 ${difficulty}。${action.intent}${passed ? action.success : `${action.failure} 生命 −${damage}。`}`
  const record: SurvivalRecord = { encounterId: encounter.id, actionId, title: action.title, detail, passed, vitalityAfter: vitality, adaptationAfter: adaptation }
  return {
    state: { ...state, encounter: nextEncounter, vitality, adaptation, scars, attempts: state.attempts + 1, collapsed, records: [...state.records, record] },
    record,
  }
}

export function recoverSurvivalState(state: SurvivalState, blueprint: SpeciesBlueprint) {
  const reset = createSurvivalState(blueprint, state.difficulty)
  const inheritedAdaptation = Math.min(8, Math.max(2, state.adaptation + 2))
  const inheritedScars = Math.min(3, state.scars)
  const recovery: SurvivalRecord = { encounterId: 'recovery', actionId: 'anchor', title: '构型复原', detail: `这一代生命未能延续。蓝图保留 ${inheritedScars} 道伤痕，也把 ${inheritedAdaptation} 点环境适应写入下一代。`, passed: false, vitalityAfter: reset.maxVitality, adaptationAfter: inheritedAdaptation }
  return { ...reset, adaptation: inheritedAdaptation, scars: inheritedScars, records: [...state.records, recovery] }
}

function seededRoll(seed: number, value: string) {
  let hash = seed >>> 0
  for (let index = 0; index < value.length; index += 1) hash = Math.imul(hash ^ value.charCodeAt(index), 0x45d9f3b) >>> 0
  return hash ^ (hash >>> 16)
}

function statLabel(stat: keyof Stats) {
  const labels: Partial<Record<keyof Stats, string>> = { intellect: '智力', power: '力量', agility: '敏捷', abnormalResistance: '异常抗性', speed: '速度', recovery: '恢复', mentalResistance: '精神抗性', resistance: '抗性', vitality: '生命', physicalResistance: '物理抗性', control: '控制' }
  return labels[stat] ?? stat
}

function clampInt(value: unknown, minimum: number, maximum: number) {
  const numeric = typeof value === 'number' && Number.isFinite(value) ? Math.trunc(value) : minimum
  return Math.min(maximum, Math.max(minimum, numeric))
}
