import type { CivilizationBundle, GalaxyIdeal, GalaxyNodeDefinition } from './types'

export const galaxyIdealLabels: Record<GalaxyIdeal, string> = {
  symbiosis: '共生秩序',
  hegemony: '霸权统一',
  transcendence: '集体超越',
  watch: '群星守望',
}

export const galaxyIdealDetails: Record<GalaxyIdeal, string> = {
  symbiosis: '让不同文明保留自传，以互惠协议共享未来。',
  hegemony: '用同一套航道法与战团威慑终止星系分裂。',
  transcendence: '把肉体、机械与灵能接入共同意识层。',
  watch: '维持多元边界，只在灭绝风险出现时共同干预。',
}

export const civilizationBundles: CivilizationBundle[] = [
  {
    schemaVersion: 1,
    bundleId: 'verdigris-choir-v1',
    civilizationName: '铜绿圣咏',
    epithet: '会替死者继续生长的森林文明',
    originTraits: ['孢网记忆', '轮替肉身', '合唱决策'],
    doctrine: '生物飞升 · 行星级共生体',
    publicHistoryFacts: ['它们曾让母星海洋拥有投票权。', '第一次星际战争以交换种子而结束。', '每一艘战舰同时也是迁徙中的森林。'],
    brainId: 'choir-unified-mind',
    brainModel: 'model-gateway',
    idealAffinity: { symbiosis: 90, hegemony: 12, transcendence: 58, watch: 72 },
    riskProfile: 34,
    teaching: '胜利未必要求另一方停止成为自己。',
    checksum: 'CIV-7VQ3-CHOIR',
  },
  {
    schemaVersion: 1,
    bundleId: 'iron-continuum-v1',
    civilizationName: '钢铁连续体',
    epithet: '把内战写进每一次系统更新的机械文明',
    originTraits: ['备份人格', '战时共识', '零损耗誓约'],
    doctrine: '机械飞升 · 分布式主权',
    publicHistoryFacts: ['它们的第一位君王是一条错误恢复协议。', '统一战争延续了四百二十次版本迭代。', '它们只承认能够经受攻击的承诺。'],
    brainId: 'continuum-command-core',
    brainModel: 'local-rule',
    idealAffinity: { symbiosis: 20, hegemony: 92, transcendence: 64, watch: 38 },
    riskProfile: 82,
    teaching: '没有执行能力的理念，只是等待被删除的注释。',
    checksum: 'CIV-2XK8-IRON',
  },
  {
    schemaVersion: 1,
    bundleId: 'luminous-archive-v1',
    civilizationName: '辉光档案庭',
    epithet: '把预言当作公共基础设施的灵能文明',
    originTraits: ['逆因果感官', '梦境议会', '记忆献祭'],
    doctrine: '灵能飞升 · 群体预见',
    publicHistoryFacts: ['它们在发现火之前先记录了恒星熄灭。', '每次扩张都要删除一段集体记忆作为代价。', '它们相信真正的边界存在于可知之物以外。'],
    brainId: 'archive-oracle-brain',
    brainModel: 'local-rule',
    idealAffinity: { symbiosis: 55, hegemony: 16, transcendence: 94, watch: 88 },
    riskProfile: 49,
    teaching: '有些未来只能通过拒绝占有来抵达。',
    checksum: 'CIV-9LM1-LUMEN',
  },
  {
    schemaVersion: 1,
    bundleId: 'ember-synod-v1',
    civilizationName: '赤潮议会',
    epithet: '把恒星耀斑视为全民公投的火海文明',
    originTraits: ['熔岩神经', '耀斑选举', '热寂预案'],
    doctrine: '肉体飞升 · 恒星代谢群',
    publicHistoryFacts: ['它们的第一座城市漂浮在岩浆海上。', '每次政权更替都伴随一次可控耀斑。', '它们把冷却视为文明死亡的开始。'],
    brainId: 'ember-synod-brain',
    brainModel: 'model-gateway',
    idealAffinity: { symbiosis: 46, hegemony: 74, transcendence: 35, watch: 61 },
    riskProfile: 71,
    teaching: '稳定并非静止，而是学会与灾变保持同一步伐。',
    checksum: 'CIV-4ER7-EMBER',
  },
  {
    schemaVersion: 1,
    bundleId: 'bodiless-court-v1',
    civilizationName: '无身法庭',
    epithet: '只在争论发生时才短暂存在的能量文明',
    originTraits: ['辩论聚形', '电磁人格', '无身刑法'],
    doctrine: '灵能飞升 · 争议意识场',
    publicHistoryFacts: ['它们没有永久人口，只有持续中的案件。', '第一次战争以证明敌人不存在而结束。', '任何共识超过一百年都会被视为思想垄断。'],
    brainId: 'bodiless-court-brain',
    brainModel: 'local-rule',
    idealAffinity: { symbiosis: 62, hegemony: 8, transcendence: 96, watch: 76 },
    riskProfile: 41,
    teaching: '一个文明也可以由尚未解决的问题组成。',
    checksum: 'CIV-6BC2-COURT',
  },
  {
    schemaVersion: 1,
    bundleId: 'gravefleet-federation-v1',
    civilizationName: '墓舟联邦',
    epithet: '让祖先舰队与活人共同投票的漂泊文明',
    originTraits: ['祖舰议席', '迁徙法统', '遗骸导航'],
    doctrine: '机械飞升 · 代际舰群',
    publicHistoryFacts: ['它们在母星毁灭前就废除了领土概念。', '每艘退役飞船都会继续担任一百年议员。', '它们从不占领行星，只收养失去航路的人。'],
    brainId: 'gravefleet-federal-brain',
    brainModel: 'model-gateway',
    idealAffinity: { symbiosis: 84, hegemony: 24, transcendence: 52, watch: 91 },
    riskProfile: 29,
    teaching: '家园不是地点，而是谁愿意携带你的过去继续远行。',
    checksum: 'CIV-8GF5-GRAVE',
  },
  {
    schemaVersion: 1,
    bundleId: 'probability-cloister-v1',
    civilizationName: '概率修院',
    epithet: '同时为所有可能历史举行仪式的预见文明',
    originTraits: ['分支记忆', '概率戒律', '未生者议会'],
    doctrine: '灵能飞升 · 多时线共识',
    publicHistoryFacts: ['它们把没有发生的战争同样写入纪念碑。', '每一项法律都要经过未来受害者的模拟证词。', '它们曾为避免胜利而主动放弃一颗恒星。'],
    brainId: 'probability-cloister-brain',
    brainModel: 'local-rule',
    idealAffinity: { symbiosis: 59, hegemony: 11, transcendence: 93, watch: 94 },
    riskProfile: 22,
    teaching: '没有发生的灾难，也可能是文明最真实的成就。',
    checksum: 'CIV-3PC9-CHANCE',
  },
  {
    schemaVersion: 1,
    bundleId: 'myriad-exchange-v1',
    civilizationName: '万象市场',
    epithet: '把器官、身份与法律都作为长期合约交换的商业文明',
    originTraits: ['器官期货', '契约人格', '信用繁殖'],
    doctrine: '肉体飞升 · 可交易形态',
    publicHistoryFacts: ['它们用第一份跨物种合约结束了捕食关系。', '公民身份可以分时租给多个身体。', '它们认为无法退出的共同体必然是一种奴役。'],
    brainId: 'myriad-exchange-brain',
    brainModel: 'model-gateway',
    idealAffinity: { symbiosis: 88, hegemony: 51, transcendence: 63, watch: 47 },
    riskProfile: 53,
    teaching: '真正公平的协议，必须允许弱者带着记忆离开。',
    checksum: 'CIV-5MX4-MYRIAD',
  },
  {
    schemaVersion: 1,
    bundleId: 'darksun-foundry-v1',
    civilizationName: '黯日铸廷',
    epithet: '在熄灭恒星内部锻造王权的重工业文明',
    originTraits: ['黑星炉心', '铸造贵族', '引力军律'],
    doctrine: '机械飞升 · 恒星级工厂主权',
    publicHistoryFacts: ['它们把母星压缩成了第一枚王冠。', '每一位统治者必须亲自承受一次引力锻造。', '它们只向能维持航道的人承认主权。'],
    brainId: 'darksun-foundry-brain',
    brainModel: 'local-rule',
    idealAffinity: { symbiosis: 18, hegemony: 97, transcendence: 42, watch: 31 },
    riskProfile: 89,
    teaching: '秩序的重量最终必须由某个真实结构承担。',
    checksum: 'CIV-1DF8-DARKSUN',
  },
  {
    schemaVersion: 1,
    bundleId: 'pelagic-dream-v1',
    civilizationName: '共梦深海',
    epithet: '让整片星际海洋在睡眠中共同思考的潮汐文明',
    originTraits: ['潮汐梦境', '珊瑚档案', '共感幼体'],
    doctrine: '灵能飞升 · 星云海意识',
    publicHistoryFacts: ['它们的母星没有陆地，也没有私密梦境。', '第一次接触发生在两颗行星同时做出相同的梦。', '它们通过遗忘来保护无法承受的知识。'],
    brainId: 'pelagic-dream-brain',
    brainModel: 'model-gateway',
    idealAffinity: { symbiosis: 95, hegemony: 6, transcendence: 89, watch: 68 },
    riskProfile: 18,
    teaching: '理解另一颗心，不等于拥有进入它所有房间的权利。',
    checksum: 'CIV-7PD6-PELAGIC',
  },
  {
    schemaVersion: 1,
    bundleId: 'light-devourers-v1',
    civilizationName: '噬光种群',
    epithet: '以吞食恒星延续族群记忆的迁徙猎手',
    originTraits: ['恒星胃囊', '饥饿谱系', '猎场伦理'],
    doctrine: '肉体飞升 · 戴森捕食体',
    publicHistoryFacts: ['它们的语言最早只有饥饿与饱足两个时态。', '它们曾为保护一颗有生命的恒星集体绝食。', '每次进食都要保存被吞噬星系的最后一束光。'],
    brainId: 'light-devourer-brain',
    brainModel: 'local-rule',
    idealAffinity: { symbiosis: 37, hegemony: 86, transcendence: 29, watch: 57 },
    riskProfile: 94,
    teaching: '克制只有在拥有毁灭能力时才会成为真正的伦理。',
    checksum: 'CIV-2LD3-HUNGER',
  },
  {
    schemaVersion: 1,
    bundleId: 'threshold-monastery-v1',
    civilizationName: '门槛僧团',
    epithet: '守在文明与不可知之间拒绝继续扩张的边界文明',
    originTraits: ['边界誓言', '静默观测', '拒绝飞升'],
    doctrine: '反飞升 · 有限文明伦理',
    publicHistoryFacts: ['它们抵达星际时代后主动封存了超光速技术。', '每一个殖民地都拥有永久退出文明网络的权利。', '它们记录了七种因无限扩张而自毁的文明。'],
    brainId: 'threshold-monastery-brain',
    brainModel: 'model-gateway',
    idealAffinity: { symbiosis: 66, hegemony: 3, transcendence: 9, watch: 99 },
    riskProfile: 12,
    teaching: '并非所有能够跨越的门槛都值得跨越。',
    checksum: 'CIV-0TM7-LIMIT',
  },
]

export const galaxyNodes: GalaxyNodeDefinition[] = [
  { id: 'player-civilization', name: '深渊之星', subtitle: '你的五层文明自传', x: 50, y: 86, kind: 'player' },
  { id: 'choir', name: '铜绿圣咏', subtitle: '异源文明镜像', x: 13, y: 25, kind: 'civilization', bundleId: 'verdigris-choir-v1' },
  { id: 'continuum', name: '钢铁连续体', subtitle: '异源文明镜像', x: 87, y: 29, kind: 'civilization', bundleId: 'iron-continuum-v1' },
  { id: 'archive', name: '辉光档案庭', subtitle: '异源文明镜像', x: 51, y: 7, kind: 'civilization', bundleId: 'luminous-archive-v1' },
  { id: 'ember-synod', name: '赤潮议会', subtitle: '异源文明镜像', x: 27, y: 8, kind: 'civilization', bundleId: 'ember-synod-v1' },
  { id: 'bodiless-court', name: '无身法庭', subtitle: '异源文明镜像', x: 72, y: 8, kind: 'civilization', bundleId: 'bodiless-court-v1' },
  { id: 'gravefleet', name: '墓舟联邦', subtitle: '异源文明镜像', x: 9, y: 48, kind: 'civilization', bundleId: 'gravefleet-federation-v1' },
  { id: 'probability-cloister', name: '概率修院', subtitle: '异源文明镜像', x: 26, y: 81, kind: 'civilization', bundleId: 'probability-cloister-v1' },
  { id: 'myriad-exchange', name: '万象市场', subtitle: '异源文明镜像', x: 8, y: 72, kind: 'civilization', bundleId: 'myriad-exchange-v1' },
  { id: 'darksun-foundry', name: '黯日铸廷', subtitle: '异源文明镜像', x: 92, y: 49, kind: 'civilization', bundleId: 'darksun-foundry-v1' },
  { id: 'pelagic-dream', name: '共梦深海', subtitle: '异源文明镜像', x: 73, y: 82, kind: 'civilization', bundleId: 'pelagic-dream-v1' },
  { id: 'light-devourers', name: '噬光种群', subtitle: '异源文明镜像', x: 92, y: 72, kind: 'civilization', bundleId: 'light-devourers-v1' },
  { id: 'threshold-monastery', name: '门槛僧团', subtitle: '异源文明镜像', x: 50, y: 22, kind: 'civilization', bundleId: 'threshold-monastery-v1' },
  { id: 'galactic-core', name: '星系理念核', subtitle: '终局工程', x: 50, y: 43, kind: 'core' },
  { id: 'whisper-relay', name: '低语航标', subtitle: '外交航路', x: 27, y: 64, kind: 'relay' },
  { id: 'forge-relay', name: '铸火航标', subtitle: '战团航路', x: 73, y: 65, kind: 'relay' },
  { id: 'bloom-relay', name: '孢华界门', subtitle: '共生航路', x: 25, y: 43, kind: 'relay' },
  { id: 'iron-relay', name: '静止阵线', subtitle: '威慑航路', x: 76, y: 45, kind: 'relay' },
  { id: 'lens-relay', name: '观测透镜', subtitle: '认知航路', x: 48, y: 63, kind: 'relay' },
  { id: 'dream-relay', name: '梦潮桥', subtitle: '超越航路', x: 37, y: 24, kind: 'relay' },
  { id: 'null-relay', name: '零号边界', subtitle: '守望航路', x: 65, y: 24, kind: 'relay' },
]

export const galaxyEdges: ReadonlyArray<readonly [string, string]> = [
  ['player-civilization', 'whisper-relay'], ['player-civilization', 'forge-relay'], ['player-civilization', 'lens-relay'],
  ['whisper-relay', 'bloom-relay'], ['whisper-relay', 'lens-relay'], ['forge-relay', 'iron-relay'], ['forge-relay', 'lens-relay'],
  ['bloom-relay', 'choir'], ['bloom-relay', 'dream-relay'], ['iron-relay', 'continuum'], ['iron-relay', 'null-relay'],
  ['dream-relay', 'archive'], ['null-relay', 'archive'], ['dream-relay', 'galactic-core'], ['null-relay', 'galactic-core'],
  ['lens-relay', 'galactic-core'], ['choir', 'galactic-core'], ['continuum', 'galactic-core'], ['archive', 'galactic-core'],
  ['dream-relay', 'ember-synod'], ['null-relay', 'bodiless-court'], ['bloom-relay', 'gravefleet'],
  ['whisper-relay', 'myriad-exchange'], ['whisper-relay', 'probability-cloister'], ['iron-relay', 'darksun-foundry'],
  ['forge-relay', 'light-devourers'], ['forge-relay', 'pelagic-dream'], ['galactic-core', 'threshold-monastery'],
  ['ember-synod', 'galactic-core'], ['bodiless-court', 'galactic-core'], ['gravefleet', 'galactic-core'],
  ['myriad-exchange', 'galactic-core'], ['probability-cloister', 'galactic-core'], ['darksun-foundry', 'galactic-core'],
  ['light-devourers', 'galactic-core'], ['pelagic-dream', 'galactic-core'],
]

export const galaxyNodeById = new Map(galaxyNodes.map((node) => [node.id, node]))
export const civilizationBundleById = new Map(civilizationBundles.map((bundle) => [bundle.bundleId, bundle]))
export const civilizationNodeIds = galaxyNodes.filter((node) => node.kind === 'civilization').map((node) => node.id)

/**
 * A campaign never reuses the authored showcase constellation.  The same seed
 * reproduces a layout exactly for replays, but every new campaign gets a new
 * placement and route graph.  Identity, bundles and rules remain stable so a
 * random map cannot silently change a civilization's authored personality.
 */
export type GeneratedGalaxyMap = {
  mapId: string
  nodes: GalaxyNodeDefinition[]
  edges: Array<readonly [string, string]>
  nodeById: Map<string, GalaxyNodeDefinition>
}

export function createGalaxyMap(seed: number): GeneratedGalaxyMap {
  const random = seededRandom((seed ^ 0x6e624eb7) >>> 0)
  const byId = new Map(galaxyNodes.map((node) => [node.id, node]))
  const node = (id: string, x: number, y: number) => ({ ...byId.get(id)!, x: roundCoordinate(x), y: roundCoordinate(y) })
  const nodes: GalaxyNodeDefinition[] = [
    node('player-civilization', 50 + between(random, -6, 6), 86 + between(random, -3, 3)),
    node('galactic-core', 50 + between(random, -5, 5), 46 + between(random, -4, 4)),
  ]

  const relayIds = shuffle(galaxyNodes.filter((entry) => entry.kind === 'relay').map((entry) => entry.id), random)
  const relayAngles = relayIds.map((_, index) => -Math.PI / 2 + index * Math.PI * 2 / relayIds.length + between(random, -.18, .18))
  relayIds.forEach((id, index) => {
    const radius = between(random, 23, 30)
    nodes.push(node(id, 50 + Math.cos(relayAngles[index]) * radius, 48 + Math.sin(relayAngles[index]) * radius * .78))
  })

  const civilizationIds = shuffle(civilizationNodeIds, random)
  civilizationIds.forEach((id, index) => {
    // Leave an intentional southern approach clear for the player's collapsed
    // civilization node; unlike a radial scatter this prevents a large
    // civilization label from landing directly on the starting node.
    const angle = (130 + index * (280 / (civilizationIds.length - 1))) * Math.PI / 180 + between(random, -.11, .11)
    const radius = between(random, 39, 46)
    nodes.push(node(id, 50 + Math.cos(angle) * radius, 48 + Math.sin(angle) * radius * .82))
  })

  const relayByCivilization = shuffle(relayIds, random)
  const edges: Array<readonly [string, string]> = [
    ...relayIds.map((relay) => ['player-civilization', relay] as const),
    ...relayIds.map((relay) => [relay, 'galactic-core'] as const),
    ...civilizationIds.map((civilization, index) => [relayByCivilization[index % relayByCivilization.length], civilization] as const),
    ...civilizationIds.map((civilization) => [civilization, 'galactic-core'] as const),
  ]
  const mapId = `gmap-${compactHash(JSON.stringify({ seed: seed >>> 0, nodes: nodes.map(({ id, x, y }) => [id, x, y]), edges }))}`
  return { mapId, nodes, edges, nodeById: new Map(nodes.map((entry) => [entry.id, entry])) }
}

export function getCivilizationBundleForNode(nodeId: string) {
  const bundleId = galaxyNodeById.get(nodeId)?.bundleId
  return bundleId ? civilizationBundleById.get(bundleId) : undefined
}

function seededRandom(seed: number) {
  let state = seed || 0x9e3779b9
  return () => {
    state += 0x6d2b79f5
    let value = state
    value = Math.imul(value ^ value >>> 15, value | 1)
    value ^= value + Math.imul(value ^ value >>> 7, value | 61)
    return ((value ^ value >>> 14) >>> 0) / 4_294_967_296
  }
}

function between(random: () => number, min: number, max: number) {
  return min + (max - min) * random()
}

function shuffle<T>(items: readonly T[], random: () => number) {
  const result = [...items]
  for (let index = result.length - 1; index > 0; index -= 1) {
    const next = Math.floor(random() * (index + 1))
    ;[result[index], result[next]] = [result[next], result[index]]
  }
  return result
}

function roundCoordinate(value: number) {
  return Math.round(Math.max(5, Math.min(95, value)) * 10) / 10
}

function compactHash(input: string) {
  let hash = 2166136261
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(36)
}
