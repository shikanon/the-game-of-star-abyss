const adjectives = [
  '暴掠', '沉默', '燎原', '深空', '绯红', '不眠', '碎星', '澄澈', '无畏', '寂潮',
  '逐光', '古老', '逆熵', '鸣响', '苍穹', '遗忘', '恒燃', '静默', '跃迁', '游牧',
]

const nouns = [
  '秦王', '观测者', '旅者', '铸星者', '潮汐', '远征军', '执灯人', '群岛', '信使', '造物主',
  '星图师', '归航者', '共鸣体', '守夜人', '记录官', '远眺者', '风暴眼', '探针', '开拓者', '遗民',
]

export function randomNickname() {
  const adjective = adjectives[randomIndex(adjectives.length)]
  const noun = nouns[randomIndex(nouns.length)]
  return `${adjective}的${noun}`
}

function randomIndex(length: number) {
  if (typeof crypto !== 'undefined' && 'getRandomValues' in crypto) {
    const bucket = new Uint32Array(1)
    crypto.getRandomValues(bucket)
    return bucket[0] % length
  }
  return Math.floor(Math.random() * length)
}
