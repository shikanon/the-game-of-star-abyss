import { expect, type Page } from '@playwright/test'
import { componentGroups } from '../../src/game/data'
import { clusterSystemById } from '../../src/game/clusterData'
import { civilizationNodeIds, galaxyNodeById } from '../../src/game/galaxyData'
import { councilOrders } from '../../src/game/turnEngine'
import type { ClusterCommandType, ClusterSpecialization, UnityRoute } from '../../src/game/types'

export const tribePlan = [
  ['scout', 'forage'], ['scout', 'forage'], ['scout', 'forage'], ['scout', 'forage'],
  ['scout', 'share'], ['scout', 'forage'], ['scout', 'forage'], ['scout', 'share'],
  ['scout', 'share'], ['scout', 'share'], ['scout', 'share'], ['share', 'alliance'],
] as const

export const homeworldPlan = [
  ['industry', 'research'], ['industry', 'gene-project'], ['industry', 'gene-project'],
  ['industry', 'research'], ['industry', 'research'], ['research', 'reform'],
  ['industry', 'research'], ['industry', 'research'], ['research', 'reform'],
  ['industry', 'gene-project'], ['industry', 'gene-project'], ['research', 'gene-project'],
] as const

export const clusterPlan: Array<{
  type: ClusterCommandType
  targetId: string
  specialization?: ClusterSpecialization
  route?: UnityRoute
}> = [
  { type: 'expand', targetId: 'pearl' },
  { type: 'develop', targetId: 'pearl', specialization: 'materials' },
  { type: 'explore', targetId: 'verdant' },
  { type: 'conquer', targetId: 'verdant', route: 'federation' },
  { type: 'conquer', targetId: 'redline', route: 'hegemony' },
  { type: 'explore', targetId: 'lull' },
  { type: 'explore', targetId: 'stillness' },
  { type: 'conquer', targetId: 'stillness', route: 'federation' },
  { type: 'explore', targetId: 'glassway' },
  { type: 'expand', targetId: 'glassway' },
  { type: 'develop', targetId: 'glassway', specialization: 'knowledge' },
  { type: 'explore', targetId: 'cluster-heart' },
  { type: 'expand', targetId: 'cluster-heart' },
  { type: 'develop', targetId: 'cluster-heart', specialization: 'heritage' },
  { type: 'explore', targetId: 'marrow' },
  { type: 'explore', targetId: 'cobalt' },
  { type: 'explore', targetId: 'mycelium' },
]

const routeLabels: Record<UnityRoute, string> = {
  federation: '联邦',
  assimilation: '同化',
  hegemony: '霸权',
  eradication: '根绝',
}

const specializationLabels: Record<ClusterSpecialization, string> = {
  energy: '能源环',
  materials: '材料熔炉',
  knowledge: '科研阵列',
  shipyard: '军港',
  heritage: '文明遗产',
}

export async function beginCampaign(page: Page, name = '回归观测共同体') {
  await page.addInitScript((seed) => {
    Object.defineProperty(globalThis.crypto, 'getRandomValues', {
      configurable: true,
      value: <T extends ArrayBufferView | null>(array: T) => {
        if (!array) throw new TypeError('Expected an integer typed array')
        const values = array as unknown as { length: number; [index: number]: number }
        for (let index = 0; index < values.length; index += 1) values[index] = (seed + index * 0x9e3779b9) >>> 0
        return array
      },
    })
  }, 0x51a451a5)
  await page.goto('/')
  await page.getByRole('button', { name: '离线进入' }).click()
  await expect(page).toHaveTitle(/Star Abyss/)
  await expect(page.getByRole('main')).toContainText('让一颗星')
  await page.getByLabel('文明名').fill(name)
  await page.getByRole('radio', { name: /起源/ }).click()
  await page.getByRole('button', { name: /开始创世/ }).click()
  await expect(page.getByText('物种文字编辑器')).toBeVisible()
  const sprite = page.locator('.sprite-sheet-animator')
  await expect(sprite).toHaveAttribute('data-animation-motion', 'idle')
  expect(await sprite.evaluate((node) => getComputedStyle(node).backgroundImage)).toContain('glassborne-animation-sheet-v1.webp')
}

export async function completeBiology(page: Page) {
  for (const group of componentGroups) {
    await page.getByRole('tab', { name: new RegExp(`^${escapeRegex(group.title)}`) }).click()
    await page.getByRole('button', { name: new RegExp(`^${escapeRegex(group.choices[0].name)}`) }).click()
  }
  await expect(page.getByText(`${componentGroups.length}/${componentGroups.length} 槽`)).toBeVisible()
  await page.getByRole('button', { name: /锁定蓝图，进入荒原/ }).click()

  for (let guard = 0; guard < 24; guard += 1) {
    const reproduce = page.getByRole('button', { name: /让生命繁殖/ })
    if (await reproduce.isVisible()) {
      await reproduce.click()
      await continueTransition(page, 2, '部落')
      return
    }
    const recover = page.getByRole('button', { name: /从伤痕中复原/ })
    if (await recover.isVisible()) {
      await recover.click()
      continue
    }
    const actions = page.locator('button.text-action')
    await expect(actions.first()).toBeVisible()
    const count = await actions.count()
    let bestIndex = 0
    let bestMargin = Number.NEGATIVE_INFINITY
    for (let index = 0; index < count; index += 1) {
      const text = await actions.nth(index).innerText()
      const match = text.match(/(-?\d+)\s*·\s*难度\s*(\d+)/)
      if (!match) continue
      const margin = Number(match[1]) - Number(match[2])
      if (margin > bestMargin) {
        bestMargin = margin
        bestIndex = index
      }
    }
    await actions.nth(bestIndex).click()
    if (guard === 0) await expect(page.locator('.sprite-sheet-animator')).toHaveAttribute('data-animation-motion', /attack|hurt/)
  }
  throw new Error('L1 did not reach reproduction within the recoverable action bound')
}

export async function completeCouncilLayer(page: Page, layer: 2 | 3) {
  const plan = layer === 2 ? tribePlan : homeworldPlan
  for (const [turnIndex, orderIds] of plan.entries()) {
    for (const orderId of orderIds) {
      const title = councilOrders[layer].find((order) => order.id === orderId)?.title
      if (!title) throw new Error(`Unknown L${layer} council order: ${orderId}`)
      await page.locator('.council-order-list button').filter({ hasText: title }).click()
    }
    await page.getByRole('button', { name: /提交 2 项计划/ }).click()
    await expect(page.locator('.turn-state b')).toContainText(turnIndex === 11 ? '第 12 回合 · 已结算' : `第 ${turnIndex + 2} 回合`)
  }

  if (layer === 3) {
    await page.getByRole('button', { name: /肉体飞升/ }).click()
    await expect(page.getByRole('button', { name: /肉体飞升/ })).toHaveClass(/selected/)
  }
  const completeName = layer === 2 ? /部落归一，拉远镜头/ : /发射飞船，进入星团/
  await page.getByRole('button', { name: completeName }).click()
  await continueTransition(page, layer + 1, layer === 2 ? '母星' : '星团')
}

export async function reachCluster(page: Page, name?: string) {
  await beginCampaign(page, name)
  await completeBiology(page)
  await completeCouncilLayer(page, 2)
  await completeCouncilLayer(page, 3)
  await expect(page.getByRole('main').getByText('第 4 层 · 星团')).toBeVisible()
}

export async function completeCluster(page: Page) {
  for (const [index, step] of clusterPlan.entries()) {
    const marker = page.locator(`[data-system-id="${step.targetId}"]`)
    await expect(marker).toBeVisible()
    await marker.click()
    await expect(marker).toHaveClass(/active/)
    if (step.specialization) {
      await page.locator('.system-choice-grid button').filter({ hasText: specializationLabels[step.specialization] }).click()
    }
    if (step.route) {
      await page.locator('.system-choice-grid.unity button').filter({ hasText: routeLabels[step.route] }).click()
    }
    const command = page.locator(`button.command-button.${step.type}`)
    await expect(command).toBeEnabled()
    await command.click()
    await expect(page.locator('.fleet-card dd').nth(2)).toHaveText(`#${index + 1}`)
  }
  await expect(page.getByText('探索边界').locator('..')).toContainText(/12\/12|1[3-9]\/12|2[0-4]\/12/)
  await expect(page.getByText('同源归一').locator('..')).toContainText('3/3')
  await expect(page.getByRole('button', { name: /星团归一 · 拉远至星系/ })).toBeVisible()
  await page.getByRole('button', { name: /星团归一 · 拉远至星系/ }).click()
  await continueTransition(page, 5, '星系')
}

export async function completeGalaxy(page: Page, alreadyCommitted = false) {
  if (!alreadyCommitted) {
    await expect(page.getByRole('dialog', { name: '选择星际理念' })).toBeVisible()
    await page.getByRole('button', { name: /共生秩序/ }).click()
    await expect(page.getByRole('dialog', { name: '选择星际理念' })).toBeHidden()
  }

  for (const nodeId of civilizationNodeIds) {
    const name = galaxyNodeById.get(nodeId)?.name
    if (!name) throw new Error(`Unknown galaxy civilization node: ${nodeId}`)
    const node = page.getByRole('button', { name: new RegExp(`^${escapeRegex(name)}，`) })
    await node.click()
    const observe = page.locator('.galaxy-actions button.observe')
    await expect(observe).toBeVisible()
    await observe.click()
    await expect(node).not.toHaveAttribute('aria-label', /尚未解密/)
    await expect(page.locator('.galaxy-node-fleet-icon')).toHaveCount(nodeId === civilizationNodeIds[0] ? 1 : civilizationNodeIds.indexOf(nodeId) + 1)
    await expect(page.locator('.dossier-fleet-icon')).toHaveCSS('background-image', /alien-battlegroup-matrix-v1/)

    const negotiate = page.locator('.galaxy-actions button.negotiate')
    await expect(negotiate).toBeVisible()
    await clickGalaxyActionAndWait(page, negotiate, node)

    const project = page.locator('.galaxy-actions button.project')
    await expect(project).toBeVisible()
    await clickGalaxyActionAndWait(page, project, node)
    // Opponent unified brains can adopt a contest/escalate posture after the
    // first exchange. A real player must answer that mechanical modifier; the
    // test deliberately adapts instead of assuming a decorative three-click
    // script always resolves every autobiography.
    for (let response = 0; response < 4 && !(await hasResolvedClass(node)); response += 1) {
      // Insight is plentiful on the symbiosis route while mandate is the
      // bottleneck. A second projection costs 5 mandate instead of another
      // negotiation's 12 and keeps the same authored AI counterplay.
      const followUp = page.locator('.galaxy-actions button.project')
      await expect(followUp).toBeVisible()
      await clickGalaxyActionAndWait(page, followUp, node)
    }
    await expect(node).toHaveClass(/resolved/)
  }

  await expect(page.getByText('文明解密').locator('..')).toContainText('12/12')
  await expect(page.getByText('异源结算').locator('..')).toContainText('12/12')
  const coreName = galaxyNodeById.get('galactic-core')?.name
  if (!coreName) throw new Error('Missing galactic core definition')
  await page.getByRole('button', { name: new RegExp(`^${escapeRegex(coreName)}，`) }).click()
  for (const progress of ['50%', '100%']) {
    const project = page.locator('.galaxy-actions button.project')
    await expect(project).toBeVisible()
    await project.click()
    await expect(page.locator('.civilization-dossier .alignment-meter')).toContainText(progress)
  }
  await expect(page.locator('.galaxy-ending-callout')).toContainText('万种共生宪章')
}

export async function continueTransition(page: Page, layer: number, name: string) {
  const dialog = page.getByRole('dialog').filter({ hasText: '尺度跃迁' })
  await expect(dialog).toContainText('一个发光节点')
  await dialog.getByRole('button', { name: new RegExp(`看见第 ${layer} 层 · ${escapeRegex(name)}`) }).click()
  await expect(dialog).toBeHidden()
}

export async function assertRealtimeSnapshotChanges(page: Page, selector: string, timeout = 8_000) {
  const readout = page.locator(selector)
  await expect(readout).toBeVisible()
  const before = await readout.innerText()
  await expect.poll(() => readout.innerText(), { timeout }).not.toBe(before)
  return { before, after: await readout.innerText() }
}

export function clusterSystemName(id: string) {
  return clusterSystemById.get(id)?.name ?? id
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

async function hasResolvedClass(locator: ReturnType<Page['locator']>) {
  return locator.evaluate((element) => element.classList.contains('resolved'))
}

async function clickGalaxyActionAndWait(page: Page, action: ReturnType<Page['locator']>, node: ReturnType<Page['locator']>) {
  const meter = page.locator('.civilization-dossier .alignment-meter b')
  const before = await meter.innerText()
  await action.click()
  await expect.poll(async () => {
    if (await hasResolvedClass(node)) return 'resolved'
    return meter.innerText()
  }).not.toBe(before)
}
