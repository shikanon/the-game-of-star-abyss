import { expect, test } from '@playwright/test'
import { reachCluster } from './flows'

test('faction technology paths and fleet refit are live authoritative controls', async ({ page }, testInfo) => {
  await reachCluster(page, '科技航路共同体')
  await page.getByRole('button', { name: /科技与舰队/ }).click()

  const lab = page.getByRole('dialog', { name: '科技与舰队战略中心' })
  await expect(lab).toBeVisible()
  await expect(lab.getByText('选择一条文明擅长的战争语言')).toBeVisible()
  await expect(lab.getByRole('button', { name: /基因重写，可研究/ })).toBeVisible()
  await expect(lab.locator('.technology-node-icon')).toHaveCount(12)
  await expect(lab.locator('.fleet-type .faction-fleet-icon')).toHaveCount(3)
  await expect(lab.locator('.fleet-type.assault .faction-fleet-icon')).toHaveCSS('background-image', /biological-fleet-matrix-v1/)
  await expect(lab.getByText('突击').first()).toBeVisible()

  await lab.getByRole('button', { name: /基因重写，可研究/ }).click()
  await lab.getByRole('button', { name: /投入研究/ }).click()
  await expect(lab.getByRole('button', { name: /基因重写，已完成/ })).toBeVisible()
  await expect(lab.getByRole('button', { name: /再生船壳，可研究/ })).toBeVisible()

  const assaultCount = lab.locator('.fleet-type.assault .fleet-stepper strong')
  await expect(assaultCount).toHaveText('4')
  await lab.getByRole('button', { name: '增加突击群' }).click()
  await expect(assaultCount).toHaveText('5')

  await lab.getByRole('button', { name: '裂隙异常' }).click()
  await expect(lab.getByRole('button', { name: '裂隙异常' })).toHaveClass(/selected/)
  await expect(lab.getByText(/裂隙异常有效战力/).first()).toBeAttached()
  await lab.getByRole('button', { name: /灵能飞升/ }).click()
  await lab.getByRole('button', { name: /预兆阵列，异源范式/ }).click()
  await expect(lab.getByRole('button', { name: /非本文明范式/ })).toBeDisabled()

  await page.screenshot({ path: `/tmp/star-abyss-tech-fleet-${testInfo.project.name}.png`, fullPage: false })
  await lab.getByRole('button', { name: /关闭科技与舰队/ }).click()
  await expect(lab).toBeHidden()
})
