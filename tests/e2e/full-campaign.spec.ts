import { expect, test } from '@playwright/test'
import {
  assertRealtimeSnapshotChanges,
  beginCampaign,
  completeBiology,
  completeCluster,
  completeCouncilLayer,
  completeGalaxy,
} from './flows'

test('desktop player can complete all five layers with live authoritative data', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'the full campaign is the desktop control path')
  const consoleProblems: string[] = []
  const pageErrors: string[] = []
  page.on('console', (message) => {
    if (message.type() !== 'error' && message.type() !== 'warning') return
    if (/GL Driver Message.*GPU stall due to ReadPixels/.test(message.text())) return
    consoleProblems.push(`${message.type()}: ${message.text()}`)
  })
  page.on('pageerror', (error) => pageErrors.push(error.message))

  await beginCampaign(page, '五层回归共同体')
  await expect(page.locator('#root')).not.toBeEmpty()
  await expect(page.locator('vite-error-overlay')).toHaveCount(0)
  await expect(page.locator('.epoch-clock')).toContainText('纪元0000年')
  await expect.poll(() => page.locator('.epoch-clock b').innerText(), { timeout: 8_000 }).toBe('纪元0001年')
  await completeBiology(page)
  await completeCouncilLayer(page, 2)
  await completeCouncilLayer(page, 3)

  const clusterTick = await assertRealtimeSnapshotChanges(page, '.tick-readout', 3_000)
  expect(clusterTick.after).not.toBe(clusterTick.before)
  const clusterEconomy = await assertRealtimeSnapshotChanges(page, '.cluster-resource-strip', 8_000)
  expect(clusterEconomy.after).not.toBe(clusterEconomy.before)
  await completeCluster(page)

  await expect(page.getByText('第 5 层 · 星系终局')).toBeVisible()
  await expect(page.locator('[data-world-renderer="galaxy"] canvas')).toBeVisible()
  await page.getByRole('button', { name: /共生秩序/ }).click()
  await expect(page.getByRole('dialog', { name: '选择星际理念' })).toBeHidden()
  const galaxyTick = await assertRealtimeSnapshotChanges(page, '.galaxy-resources', 3_000)
  expect(galaxyTick.after).not.toBe(galaxyTick.before)
  const galaxyEconomy = await assertRealtimeSnapshotChanges(page, '.galaxy-clock', 8_000)
  expect(galaxyEconomy.after).not.toBe(galaxyEconomy.before)
  // completeGalaxy expects the irreversible commitment dialog. Reloading the
  // current save is a real persistence action and keeps the already committed
  // state, so continue through the remaining player actions inline.
  await page.reload()
  await expect(page.getByText('第 5 层 · 星系终局')).toBeVisible()
  await completeGalaxy(page, true)

  const book = page.locator('.galaxy-ending-callout button')
  await expect(book).toContainText(/查看|生成/)
  await book.click()
  const chronicle = page.locator('.chronicle-modal')
  await expect(chronicle).toBeVisible()
  await expect.poll(() => chronicle.locator('.chronicle-body p').count()).toBeGreaterThanOrEqual(5)
  await expect(chronicle.locator('.chronicle-facts')).toContainText(/档案 [A-Z0-9]+ · 终态 [A-Z0-9]+/)
  const factHeading = await chronicle.locator('.chronicle-title').innerText()
  const eventCount = Number(factHeading.match(/(\d+) 条权威事实/)?.[1] ?? 0)
  expect(eventCount).toBeGreaterThanOrEqual(90)
  await expect.poll(() => chronicle.locator('.chronicle-timeline article').count()).toBe(eventCount)
  await expect(chronicle.locator('.chronicle-timeline')).toContainText('完整事件年表')
  await page.screenshot({ path: '/tmp/star-abyss-full-campaign-chronicle.png', fullPage: false })

  expect(pageErrors).toEqual([])
  expect(consoleProblems).toEqual([])
})
