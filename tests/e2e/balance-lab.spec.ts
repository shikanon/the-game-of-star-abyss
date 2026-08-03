import { expect, test } from '@playwright/test'
import { beginCampaign } from './flows'

test('balance laboratory recalculates component, path and numeric changes', async ({ page }) => {
  await beginCampaign(page, '平衡检验共同体')
  await page.getByRole('button', { name: '打开游戏设置' }).click()
  await page.getByRole('button', { name: /打开数值平衡实验室/ }).click()
  const lab = page.getByRole('dialog', { name: '数值平衡实验室' })
  await expect(lab).toBeVisible()
  await expect(lab.getByText('五阶成长曲线')).toBeVisible()

  const score = lab.locator('.balance-kpi').first().locator('b')
  const initialScore = await score.innerText()
  await lab.getByRole('button', { name: '力量 增加' }).click()
  await expect(score).not.toHaveText(initialScore)

  await lab.locator('.balance-path-strip button').filter({ hasText: '灵能飞升' }).click()
  await expect(lab.locator('.balance-path-strip button').filter({ hasText: '灵能飞升' })).toHaveClass(/selected/)
  await lab.getByRole('button', { name: /运行对局演算/ }).click()
  await expect(lab.getByText(/第 2 次演算/)).toBeVisible()
})
