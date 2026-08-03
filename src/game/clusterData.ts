import type { ClusterSpecialization, SystemNode, UnityRoute } from './types'

export const clusterSystems: SystemNode[] = [
  { id: 'astraea', name: '阿斯特莱亚', subtitle: '首都节点 · 母星底座', x: 50, y: 52, major: true, revealOwner: 'self', suggestedSpecialization: 'heritage', yields: { energy: 2, knowledge: 1, influence: 1 }, value: '母星遗产 · 持续供能' },
  { id: 'verdant', name: '绿澜之域', subtitle: '同源分支 · 苔冠议庭', x: 27, y: 26, major: true, lineageId: 'verdant', revealOwner: 'neutral', suggestedSpecialization: 'materials', yields: { materials: 2, energy: 1 }, value: '血缘证据 · 生态矿脉' },
  { id: 'redline', name: '赤焰前哨', subtitle: '同源分支 · 裂隙同盟', x: 20, y: 66, major: true, lineageId: 'redline', revealOwner: 'rival', suggestedSpecialization: 'shipyard', yields: { materials: 1, influence: 1 }, value: '敌对舰阵 · 军港' },
  { id: 'stillness', name: '静谧深渊', subtitle: '同源分支 · 无声圣所', x: 76, y: 72, major: true, lineageId: 'stillness', revealOwner: 'neutral', suggestedSpecialization: 'knowledge', yields: { knowledge: 2, influence: 1 }, value: '灵能遗迹 · 稀有晶体' },
  { id: 'cluster-heart', name: '星团心锚', subtitle: '尺度跃迁的核心锚点', x: 51, y: 18, major: true, core: true, revealOwner: 'neutral', suggestedSpecialization: 'heritage', yields: { energy: 1, materials: 1, knowledge: 1, influence: 1 }, value: '控制后可封存整个星团' },
  { id: 'ember', name: '曜光之环', subtitle: '古老恒星 · 丰饶轨道', x: 75, y: 27, major: true, revealOwner: 'neutral', suggestedSpecialization: 'energy', yields: { energy: 3 }, value: '能源 · 轨道' },
  { id: 'echo', name: '回声暗面', subtitle: '折叠航道 · 信号失真', x: 90, y: 52, major: true, revealOwner: 'neutral', suggestedSpecialization: 'knowledge', yields: { knowledge: 2 }, value: '未解信号 · 暗物质' },
  { id: 'pearl', name: '灰珍珠', subtitle: '无主岩质世界', x: 37, y: 40, major: false, revealOwner: 'neutral', suggestedSpecialization: 'materials', yields: { materials: 2 }, value: '高密度矿脉' },
  { id: 'marrow', name: '髓海', subtitle: '富有机质卫星群', x: 39, y: 74, major: false, revealOwner: 'neutral', suggestedSpecialization: 'materials', yields: { materials: 1, energy: 1 }, value: '有机材料' },
  { id: 'dawnforge', name: '曙铸', subtitle: '高辐射恒星炉', x: 65, y: 43, major: false, revealOwner: 'neutral', suggestedSpecialization: 'energy', yields: { energy: 2 }, value: '恒星能源' },
  { id: 'lull', name: '眠潮', subtitle: '低温潮汐走廊', x: 62, y: 63, major: false, revealOwner: 'neutral', suggestedSpecialization: 'knowledge', yields: { knowledge: 1, energy: 1 }, value: '异常观测' },
  { id: 'dust-crown', name: '尘冠', subtitle: '外缘尘埃盘', x: 12, y: 44, major: false, revealOwner: 'neutral', suggestedSpecialization: 'materials', yields: { materials: 2 }, value: '轻金属尘带' },
  { id: 'glassway', name: '晶路', subtitle: '晶体航道节点', x: 34, y: 15, major: false, revealOwner: 'neutral', suggestedSpecialization: 'knowledge', yields: { knowledge: 1, materials: 1 }, value: '折射航标' },
  { id: 'cobalt', name: '钴蓝井', subtitle: '磁约束能量井', x: 66, y: 13, major: false, revealOwner: 'neutral', suggestedSpecialization: 'energy', yields: { energy: 2 }, value: '磁能潮汐' },
  { id: 'mycelium', name: '菌纱界', subtitle: '苔冠议庭孢子园', x: 15, y: 18, major: false, lineageId: 'verdant', revealOwner: 'neutral', suggestedSpecialization: 'materials', yields: { materials: 2 }, value: '同源生态圈' },
  { id: 'bloom', name: '绿脉', subtitle: '苔冠议庭边境', x: 18, y: 35, major: false, lineageId: 'verdant', revealOwner: 'neutral', suggestedSpecialization: 'heritage', yields: { influence: 1, materials: 1 }, value: '族谱档案' },
  { id: 'ashgate', name: '烬门', subtitle: '裂隙同盟补给站', x: 11, y: 80, major: false, lineageId: 'redline', revealOwner: 'rival', suggestedSpecialization: 'shipyard', yields: { materials: 1 }, value: '装甲坞站' },
  { id: 'iron-choir', name: '铁谣', subtitle: '裂隙同盟铸舰场', x: 31, y: 88, major: false, lineageId: 'redline', revealOwner: 'rival', suggestedSpecialization: 'shipyard', yields: { materials: 2 }, value: '重型船坞' },
  { id: 'dreamwell', name: '梦井', subtitle: '无声圣所冥想环', x: 87, y: 84, major: false, lineageId: 'stillness', revealOwner: 'neutral', suggestedSpecialization: 'knowledge', yields: { knowledge: 2 }, value: '灵能回声' },
  { id: 'nullsong', name: '零歌', subtitle: '无声圣所警戒线', x: 90, y: 68, major: false, lineageId: 'stillness', revealOwner: 'rival', suggestedSpecialization: 'heritage', yields: { influence: 1 }, value: '思想屏障' },
  { id: 'pilgrim', name: '远行者', subtitle: '漂泊殖民船墓场', x: 47, y: 91, major: false, revealOwner: 'neutral', suggestedSpecialization: 'heritage', yields: { influence: 1, knowledge: 1 }, value: '航行史料' },
  { id: 'aurora', name: '极光脊', subtitle: '等离子航道', x: 62, y: 84, major: false, revealOwner: 'neutral', suggestedSpecialization: 'energy', yields: { energy: 2 }, value: '等离子潮' },
  { id: 'reliquary', name: '星匣', subtitle: '先驱文明容器', x: 82, y: 42, major: false, revealOwner: 'neutral', suggestedSpecialization: 'knowledge', yields: { knowledge: 2 }, value: '先驱遗物' },
  { id: 'edge', name: '外缘灯塔', subtitle: '星团边界航标', x: 94, y: 24, major: false, revealOwner: 'neutral', suggestedSpecialization: 'shipyard', yields: { energy: 1, materials: 1 }, value: '远航补给' },
]

export const clusterEdges: ReadonlyArray<readonly [string, string]> = [
  ['astraea', 'pearl'], ['astraea', 'dawnforge'], ['astraea', 'lull'], ['astraea', 'marrow'], ['astraea', 'redline'],
  ['pearl', 'verdant'], ['pearl', 'glassway'], ['pearl', 'dust-crown'], ['verdant', 'bloom'], ['verdant', 'mycelium'],
  ['bloom', 'dust-crown'], ['glassway', 'mycelium'], ['glassway', 'cluster-heart'], ['cluster-heart', 'cobalt'],
  ['cobalt', 'ember'], ['ember', 'dawnforge'], ['ember', 'edge'], ['edge', 'echo'], ['echo', 'reliquary'],
  ['reliquary', 'dawnforge'], ['echo', 'nullsong'], ['nullsong', 'stillness'], ['stillness', 'dreamwell'],
  ['stillness', 'lull'], ['lull', 'aurora'], ['aurora', 'pilgrim'], ['pilgrim', 'marrow'], ['marrow', 'redline'],
  ['redline', 'ashgate'], ['ashgate', 'iron-choir'], ['iron-choir', 'pilgrim'],
]

export const clusterSystemById = new Map(clusterSystems.map((system) => [system.id, system]))
export const lineageCapitalIds = ['verdant', 'redline', 'stillness'] as const

export const specializationLabels: Record<ClusterSpecialization, string> = {
  energy: '能源环', materials: '材料熔炉', knowledge: '科研阵列', shipyard: '军港', heritage: '文明遗产',
}

export const unityRouteLabels: Record<UnityRoute, string> = {
  federation: '联邦', assimilation: '同化', hegemony: '霸权', eradication: '根绝',
}
