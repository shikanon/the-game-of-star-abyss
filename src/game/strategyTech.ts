import type {
  ClusterCampaignState,
  ClusterResources,
  CombatScenarioId,
  DoctrineAxis,
  FleetArchetype,
  FleetComposition,
  TechnologyNode,
  TechnologyState,
} from './types'

export const doctrineLabels: Record<DoctrineAxis, string> = {
  biological: '肉体飞升',
  psionic: '灵能飞升',
  mechanical: '机械飞升',
}

export const scenarioLabels: Record<CombatScenarioId, string> = {
  skirmish: '遭遇战',
  rift: '裂隙异常',
  siege: '持久围城',
}

export const scenarioDetails: Record<CombatScenarioId, string> = {
  skirmish: '短接敌、高机动与先手火力占优。',
  rift: '传感器失真，电子战与相位稳定决定战果。',
  siege: '长时间交换火力，恢复、装甲和后勤最重要。',
}

export const fleetLabels: Record<FleetArchetype, string> = {
  assault: '突击群',
  guard: '屏卫群',
  disruptor: '干扰群',
}

export const fleetDetails: Record<FleetArchetype, string> = {
  assault: '高机动火力，撕开干扰群的薄弱阵列。',
  guard: '厚重护航与拦截网，压住突击群的爆发。',
  disruptor: '传感欺骗与相位武器，绕过屏卫群正面。',
}

export const FLEET_COUNTER_TARGET: Record<FleetArchetype, FleetArchetype> = {
  assault: 'disruptor',
  disruptor: 'guard',
  guard: 'assault',
}

const bioCapstones = ['bio-eternal-metabolism', 'bio-pack-ambush', 'bio-ecology-jump']
const psiCapstones = ['psi-first-collapse', 'psi-collective-will', 'psi-void-tempest']
const mechCapstones = ['mech-saturation-strike', 'mech-zero-loss-wall', 'mech-predictive-lock']

/**
 * Three authored doctrine trees. Tier 3 requires both its own branch and a
 * neighbouring Tier 1 discovery; capstones are mutually exclusive, so a
 * campaign has a readable strategic identity instead of eventually owning all
 * answers.
 */
export const technologyNodes: TechnologyNode[] = [
  node('bio-gene-weave', 'biological', '适应工程', 1, '基因重写', '战舰在任务间重排组织结构，缩短修复周期。', { knowledge: 10, materials: 5 }, [], { siege: .05 }, { guard: .03 }),
  node('bio-regenerative-hull', 'biological', '适应工程', 2, '再生船壳', '活体外壳把围城损伤转为可控制的代谢压力。', { knowledge: 17, materials: 10 }, ['bio-gene-weave'], { siege: .08 }, { guard: .05 }),
  node('bio-eternal-metabolism', 'biological', '适应工程', 3, '恒星代谢巢', '舰群直接吞吐恒星辐射，形成极难耗尽的围城生态。', { knowledge: 26, energy: 18 }, ['bio-regenerative-hull', 'bio-spore-sense'], { siege: .14 }, { guard: .08 }, undefined, bioCapstones),

  node('bio-living-thruster', 'biological', '猎食舰群', 1, '活体推进', '肌束喷口让舰体在近距遭遇中突然变向。', { knowledge: 10, energy: 6 }, [], { skirmish: .05 }, { assault: .04 }),
  node('bio-hunter-nerve', 'biological', '猎食舰群', 2, '猎杀神经', '整个战团共享一次捕食反射，集中撕开脆弱节点。', { knowledge: 16, energy: 11 }, ['bio-living-thruster'], { skirmish: .08 }, { assault: .06 }),
  node('bio-pack-ambush', 'biological', '猎食舰群', 3, '群体伏击', '舰群在同一生物节律中完成无通信突袭。', { knowledge: 25, materials: 17 }, ['bio-hunter-nerve', 'bio-gene-weave'], { skirmish: .14 }, { assault: .09 }, .03, bioCapstones),

  node('bio-spore-sense', 'biological', '共生网络', 1, '孢网感知', '漂浮孢子替代单点雷达，在异常空间维持触觉。', { knowledge: 11, influence: 4 }, [], { rift: .05 }, { disruptor: .04 }),
  node('bio-symbiotic-compute', 'biological', '共生网络', 2, '共生计算', '多物种神经节分担航路推演，拒绝单点失明。', { knowledge: 17, influence: 9 }, ['bio-spore-sense'], { rift: .09 }, { disruptor: .05 }),
  node('bio-ecology-jump', 'biological', '共生网络', 3, '生态跃迁', '舰队把裂隙转成短暂生态位，在敌方盲区迁徙。', { knowledge: 27, energy: 16 }, ['bio-symbiotic-compute', 'bio-living-thruster'], { rift: .14 }, { disruptor: .09 }, .03, bioCapstones),

  node('psi-omen-array', 'psionic', '预见航路', 1, '预兆阵列', '把数秒后的交火结果投影进导航员直觉。', { knowledge: 11, influence: 4 }, [], { skirmish: .06 }, { assault: .03 }),
  node('psi-probability-route', 'psionic', '预见航路', 2, '概率航路', '战团只进入命中率最高的一组未来。', { knowledge: 18, energy: 9 }, ['psi-omen-array'], { skirmish: .09 }, { assault: .05 }),
  node('psi-first-collapse', 'psionic', '预见航路', 3, '先手坍缩', '观察即锁定战果，让遭遇战在敌方开火前结束。', { knowledge: 28, influence: 15 }, ['psi-probability-route', 'psi-mind-chorus'], { skirmish: .15 }, { assault: .08 }, .04, psiCapstones),

  node('psi-mind-chorus', 'psionic', '意志护幕', 1, '心智合唱', '船员共享恐惧与疼痛，避免局部崩溃扩散。', { knowledge: 10, influence: 5 }, [], { siege: .05 }, { guard: .04 }),
  node('psi-aegis', 'psionic', '意志护幕', 2, '灵能护幕', '集体意志将持续炮火重译为可承受的精神噪声。', { knowledge: 17, energy: 10 }, ['psi-mind-chorus'], { siege: .08 }, { guard: .06 }),
  node('psi-collective-will', 'psionic', '意志护幕', 3, '集体意志', '亿万意识轮流承受同一场围城，没有单一节点会被耗尽。', { knowledge: 27, influence: 17 }, ['psi-aegis', 'psi-rift-resonance'], { siege: .14 }, { guard: .09 }, undefined, psiCapstones),

  node('psi-rift-resonance', 'psionic', '虚空共鸣', 1, '裂隙共鸣', '导航员听见异常空间的节拍与裂口。', { knowledge: 11, energy: 5 }, [], { rift: .06 }, { disruptor: .04 }),
  node('psi-phase-projection', 'psionic', '虚空共鸣', 2, '相位投射', '攻击从对手认知之外的角度进入现实。', { knowledge: 18, influence: 9 }, ['psi-rift-resonance'], { rift: .09 }, { disruptor: .06 }),
  node('psi-void-tempest', 'psionic', '虚空共鸣', 3, '虚空风暴', '把敌方传感与指挥都拖入同一场可控幻觉。', { knowledge: 29, energy: 16 }, ['psi-phase-projection', 'psi-omen-array'], { rift: .15 }, { disruptor: .09 }, .04, psiCapstones),

  node('mech-autonomous-foundry', 'mechanical', '自治火力', 1, '自治工厂', '舰载工厂在遭遇途中复制弹药与无人机。', { knowledge: 10, materials: 6 }, [], { skirmish: .05 }, { assault: .04 }),
  node('mech-swarm-control', 'mechanical', '自治火力', 2, '蜂群火控', '分布式火控将第一轮齐射压缩到同一微秒。', { knowledge: 17, materials: 11 }, ['mech-autonomous-foundry'], { skirmish: .08 }, { assault: .06 }),
  node('mech-saturation-strike', 'mechanical', '自治火力', 3, '饱和突击', '以可替换单元填满所有反应窗口，迫使干扰阵列过载。', { knowledge: 26, energy: 18 }, ['mech-swarm-control', 'mech-standard-dock'], { skirmish: .14 }, { assault: .09 }, .03, mechCapstones),

  node('mech-standard-dock', 'mechanical', '壁垒工程', 1, '标准化船坞', '所有护航构件可在任意军港无缝更换。', { knowledge: 10, materials: 6 }, [], { siege: .05 }, { guard: .04 }),
  node('mech-self-repair-armor', 'mechanical', '壁垒工程', 2, '自愈装甲', '纳米单元隔离破口，保持阵线形状。', { knowledge: 16, materials: 12 }, ['mech-standard-dock'], { siege: .09 }, { guard: .06 }),
  node('mech-zero-loss-wall', 'mechanical', '壁垒工程', 3, '零损耗壁垒', '战损被预测、转移并吸收到可替换的外围结构。', { knowledge: 27, materials: 19 }, ['mech-self-repair-armor', 'mech-quantum-radar'], { siege: .15 }, { guard: .09 }, undefined, mechCapstones),

  node('mech-quantum-radar', 'mechanical', '认知电子战', 1, '量子雷达', '跨相位校验传感数据，识别裂隙中的假目标。', { knowledge: 11, energy: 5 }, [], { rift: .06 }, { disruptor: .04 }),
  node('mech-cognitive-jam', 'mechanical', '认知电子战', 2, '认知干扰', '以对手最可信的数据格式投递错误战场。', { knowledge: 18, energy: 10 }, ['mech-quantum-radar'], { rift: .09 }, { disruptor: .06 }),
  node('mech-predictive-lock', 'mechanical', '认知电子战', 3, '预测封锁', '模拟每次规避并提前占满航路，让屏卫阵线失去正面。', { knowledge: 28, materials: 17 }, ['mech-cognitive-jam', 'mech-autonomous-foundry'], { rift: .14 }, { disruptor: .09 }, .04, mechCapstones),

  lineageNode('lineage-verdant-spore-logistics', 'verdant', '苔冠孢路', '苔冠议庭把补给改造成会自行寻找舰队的孢流。', { knowledge: 14, influence: 8 }, { siege: .05 }, { guard: .03 }),
  lineageNode('lineage-redline-formation', 'redline', '裂隙阵列学', '裂隙同盟公开其经内战磨炼的舰阵切换纪律。', { knowledge: 14, materials: 9 }, { skirmish: .05 }, { assault: .03 }, .02),
  lineageNode('lineage-stillness-null-signal', 'stillness', '无声零讯号', '无声圣所允许战团在不产生可侦测意图的情况下协同。', { knowledge: 15, influence: 7 }, { rift: .06 }, { disruptor: .03 }),
]

export const technologyById = new Map(technologyNodes.map((node) => [node.id, node]))

export type TechnologyAvailability = 'researched' | 'available' | 'locked' | 'excluded' | 'foreign'

export function doctrineAxisForLabel(label: string | undefined): DoctrineAxis {
  if (label === '灵能飞升' || label?.includes('灵能')) return 'psionic'
  if (label === '机械飞升' || label?.includes('机械')) return 'mechanical'
  return 'biological'
}

export function createTechnologyState(doctrine: DoctrineAxis = 'biological'): TechnologyState {
  return { schemaVersion: 1, doctrine, researchedIds: [] }
}

export function migrateTechnologyState(saved: TechnologyState | undefined, doctrine: DoctrineAxis): TechnologyState {
  const researchedIds = Array.isArray(saved?.researchedIds)
    ? [...new Set(saved.researchedIds.filter((id) => technologyById.has(id)))].sort()
    : []
  return { schemaVersion: 1, doctrine, researchedIds }
}

export function createFleetComposition(): FleetComposition {
  return { assault: 4, guard: 4, disruptor: 4 }
}

export function migrateFleetComposition(saved?: Partial<FleetComposition>): FleetComposition {
  const values: FleetComposition = {
    assault: safeFleetCount(saved?.assault),
    guard: safeFleetCount(saved?.guard),
    disruptor: safeFleetCount(saved?.disruptor),
  }
  const total = values.assault + values.guard + values.disruptor
  if (total !== 12) return createFleetComposition()
  return values
}

export function technologyAvailability(node: TechnologyNode, technology: TechnologyState, cluster?: ClusterCampaignState): TechnologyAvailability {
  if (technology.researchedIds.includes(node.id)) return 'researched'
  if (node.doctrine !== 'lineage' && node.doctrine !== technology.doctrine) return 'foreign'
  if (node.excludes?.some((id) => technology.researchedIds.includes(id))) return 'excluded'
  if (node.requiredLineageId && !isLineageIntegrated(cluster, node.requiredLineageId)) return 'locked'
  if (!node.prerequisites.every((id) => technology.researchedIds.includes(id))) return 'locked'
  return 'available'
}

export function canAffordTechnology(resources: ClusterResources, node: TechnologyNode) {
  return Object.entries(node.cost).every(([key, amount]) => resources[key as keyof ClusterResources] >= (amount ?? 0))
}

export function spendTechnologyCost(resources: ClusterResources, node: TechnologyNode): ClusterResources {
  return {
    energy: resources.energy - (node.cost.energy ?? 0),
    materials: resources.materials - (node.cost.materials ?? 0),
    knowledge: resources.knowledge - (node.cost.knowledge ?? 0),
    influence: resources.influence - (node.cost.influence ?? 0),
  }
}

export function refitFleetComposition(current: FleetComposition, archetype: FleetArchetype, delta: -1 | 1): FleetComposition {
  const next = { ...migrateFleetComposition(current) }
  const others = (Object.keys(next) as FleetArchetype[]).filter((id) => id !== archetype)
  if (delta > 0) {
    const donor = others.sort((a, b) => next[b] - next[a] || a.localeCompare(b))[0]
    if (next[donor] <= 0 || next[archetype] >= 10) return next
    next[donor] -= 1
    next[archetype] += 1
  } else {
    if (next[archetype] <= 1) return next
    const receiver = others.sort((a, b) => next[a] - next[b] || a.localeCompare(b))[0]
    next[archetype] -= 1
    next[receiver] += 1
  }
  return next
}

export function fleetMatchupMultiplier(attacker: FleetArchetype, defender: FleetArchetype, counterBonus = 0) {
  if (attacker === defender) return 1
  if (FLEET_COUNTER_TARGET[attacker] === defender) return 1.18 + Math.min(.05, Math.max(0, counterBonus))
  return .85
}

export function technologyCombatBonuses(technology: TechnologyState | undefined, scenario: CombatScenarioId, archetype: FleetArchetype) {
  const researched = new Set(technology?.researchedIds ?? [])
  let scenarioBonus = 0
  let fleetBonus = 0
  let counterBonus = 0
  for (const node of technologyNodes) {
    if (!researched.has(node.id)) continue
    scenarioBonus += node.scenarioBonus?.[scenario] ?? 0
    fleetBonus += node.fleetBonus?.[archetype] ?? 0
    counterBonus += node.counterBonus ?? 0
  }
  return {
    scenarioBonus: Math.min(.24, scenarioBonus),
    fleetBonus: Math.min(.18, fleetBonus),
    counterBonus: Math.min(.05, counterBonus),
  }
}

export function resolveBattlegroupPower(input: {
  basePower: number
  archetype: FleetArchetype
  opponent: FleetArchetype
  scenario: CombatScenarioId
  technology?: TechnologyState
}) {
  const bonuses = technologyCombatBonuses(input.technology, input.scenario, input.archetype)
  const counterMultiplier = fleetMatchupMultiplier(input.archetype, input.opponent, bonuses.counterBonus)
  const technologyMultiplier = 1 + bonuses.scenarioBonus + bonuses.fleetBonus
  return {
    ...bonuses,
    counterMultiplier,
    technologyMultiplier,
    effectivePower: Math.round(input.basePower * counterMultiplier * technologyMultiplier),
  }
}

export function resolveCompositionPower(input: {
  basePower: number
  composition?: FleetComposition
  opponent: FleetArchetype
  scenario: CombatScenarioId
  technology?: TechnologyState
}) {
  const composition = migrateFleetComposition(input.composition)
  const total = Object.values(composition).reduce((sum, count) => sum + count, 0)
  let weighted = 0
  for (const archetype of Object.keys(composition) as FleetArchetype[]) {
    const result = resolveBattlegroupPower({ ...input, archetype })
    weighted += result.effectivePower * composition[archetype] / total
  }
  return Math.round(weighted)
}

export type CombatProfile = {
  archetype: FleetArchetype
  scenario: CombatScenarioId
  signatureTechnology: string
}

export const lineageCombatProfiles: Record<'verdant' | 'redline' | 'stillness', CombatProfile> = {
  verdant: { archetype: 'guard', scenario: 'siege', signatureTechnology: '再生花冠壁垒' },
  redline: { archetype: 'assault', scenario: 'skirmish', signatureTechnology: '裂隙灼击阵列' },
  stillness: { archetype: 'disruptor', scenario: 'rift', signatureTechnology: '无声相位航路' },
}

export const opponentCombatProfiles: Record<string, CombatProfile> = {
  'verdigris-choir-v1': { archetype: 'guard', scenario: 'siege', signatureTechnology: '轮替森林船壳' },
  'iron-continuum-v1': { archetype: 'guard', scenario: 'siege', signatureTechnology: '零损耗更新阵线' },
  'luminous-archive-v1': { archetype: 'disruptor', scenario: 'rift', signatureTechnology: '逆因果预兆阵列' },
  'ember-synod-v1': { archetype: 'assault', scenario: 'skirmish', signatureTechnology: '耀斑突击公投' },
  'bodiless-court-v1': { archetype: 'disruptor', scenario: 'rift', signatureTechnology: '无身认知干扰' },
  'gravefleet-federation-v1': { archetype: 'guard', scenario: 'siege', signatureTechnology: '祖舰护航法统' },
  'probability-cloister-v1': { archetype: 'disruptor', scenario: 'skirmish', signatureTechnology: '概率规避戒律' },
  'myriad-exchange-v1': { archetype: 'assault', scenario: 'skirmish', signatureTechnology: '器官火力期货' },
  'darksun-foundry-v1': { archetype: 'guard', scenario: 'siege', signatureTechnology: '黑星引力壁垒' },
  'pelagic-dream-v1': { archetype: 'disruptor', scenario: 'rift', signatureTechnology: '共梦深海回声' },
  'light-devourers-v1': { archetype: 'assault', scenario: 'skirmish', signatureTechnology: '噬光猎场神经' },
  'threshold-monastery-v1': { archetype: 'guard', scenario: 'rift', signatureTechnology: '有限边界封锁' },
}

export function opponentCombatProfile(bundleId: string): CombatProfile {
  return opponentCombatProfiles[bundleId] ?? { archetype: 'guard', scenario: 'siege', signatureTechnology: '标准异源舰阵' }
}

function node(
  id: string,
  doctrine: DoctrineAxis,
  branch: string,
  tier: 1 | 2 | 3,
  name: string,
  detail: string,
  cost: Partial<ClusterResources>,
  prerequisites: string[],
  scenarioBonus?: Partial<Record<CombatScenarioId, number>>,
  fleetBonus?: Partial<Record<FleetArchetype, number>>,
  counterBonus?: number,
  capstoneIds?: string[],
): TechnologyNode {
  return { id, doctrine, branch, tier, name, detail, cost, prerequisites, scenarioBonus, fleetBonus, counterBonus, excludes: tier === 3 ? capstoneIds?.filter((candidate) => candidate !== id) : undefined }
}

function lineageNode(
  id: string,
  lineage: 'verdant' | 'redline' | 'stillness',
  name: string,
  detail: string,
  cost: Partial<ClusterResources>,
  scenarioBonus: Partial<Record<CombatScenarioId, number>>,
  fleetBonus: Partial<Record<FleetArchetype, number>>,
  counterBonus?: number,
): TechnologyNode {
  return { id, doctrine: 'lineage', branch: '同源科技', tier: 2, name, detail, cost, prerequisites: [], requiredLineageId: lineage, scenarioBonus, fleetBonus, counterBonus }
}

function isLineageIntegrated(cluster: ClusterCampaignState | undefined, lineageId: string) {
  const state = cluster?.systems[lineageId]
  return Boolean(state?.owner === 'self' && state.integrated)
}

function safeFleetCount(value: unknown) {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 12 ? value : 4
}
