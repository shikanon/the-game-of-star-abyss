import { expect, test, type Locator } from '@playwright/test'
import { reachCluster } from './flows'

test('mobile landscape supports tap, drag, pinch and reset without accidental commands', async ({ page, browserName }, testInfo) => {
  test.skip(testInfo.project.name === 'desktop-chromium', 'touch behavior is covered by mobile projects')
  const consoleProblems: string[] = []
  page.on('console', (message) => {
    if (message.type() !== 'error' && message.type() !== 'warning') return
    if (/GL Driver Message.*GPU stall due to ReadPixels/.test(message.text())) return
    consoleProblems.push(`${message.type()}: ${message.text()}`)
  })

  await reachCluster(page, `触控回归-${browserName}`)
  const viewport = page.locator('.cluster-map-gesture')
  const world = page.locator('.cluster-map-gesture > .map-gesture-world')
  const pearl = page.locator('[data-system-id="pearl"]')
  await pearl.tap()
  await expect(pearl).toHaveClass(/active/)
  const pixiWorld = page.locator('[data-world-renderer="cluster"]')
  await expect(pixiWorld.locator('canvas')).toBeVisible()
  await expect(pixiWorld.locator('canvas')).toHaveAttribute('width', /\d+/)
  await expect(page.locator('.selected-system')).toContainText('灰珍珠')
  const planetReadout = page.locator('.selected-system .planet-readout .planet-atlas')
  await expect(planetReadout).toHaveCount(3)
  expect(await planetReadout.first().evaluate((node) => getComputedStyle(node).backgroundImage)).toContain('planet-atlas-25-v1.webp')
  expect(await planetReadout.first().evaluate((node) => getComputedStyle(node).animationName)).toBe('none')
  expect(await elementsOverlap(page.locator('.map-gesture-controls'), page.locator('.selected-system'))).toBe(false)
  expect(await elementsOverlap(page.locator('.legacy-strip'), page.locator('.issue-order'))).toBe(false)
  const selectedBeforeDrag = await page.locator('.selected-system h2').innerText()

  const box = await viewport.boundingBox()
  if (!box) throw new Error('cluster gesture viewport has no layout box')

  if (browserName === 'chromium') {
    const client = await page.context().newCDPSession(page)
    const dragStartX = Math.round(box.x + box.width * .65)
    const dragStartY = Math.round(box.y + box.height * .55)
    const dragEndX = Math.round(box.x + box.width * .42)
    const dragEndY = Math.round(box.y + box.height * .42)
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: dragStartX, y: dragStartY, id: 1, radiusX: 4, radiusY: 4, force: 1 }],
    })
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: dragEndX, y: dragEndY, id: 1, radiusX: 4, radiusY: 4, force: 1 }],
    })
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await expect(world).toHaveAttribute('style', /translate3d\(-/)
    await expect(page.locator('.selected-system h2')).toHaveText(selectedBeforeDrag)
    await expect(page.locator('.fleet-card dd').nth(2)).toHaveText('#0')

    const centerX = Math.round(box.x + box.width / 2)
    const centerY = Math.round(box.y + box.height / 2)
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [
        { x: centerX - 35, y: centerY, id: 1, radiusX: 4, radiusY: 4, force: 1 },
        { x: centerX + 35, y: centerY, id: 2, radiusX: 4, radiusY: 4, force: 1 },
      ],
    })
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [
        { x: centerX - 75, y: centerY, id: 1, radiusX: 4, radiusY: 4, force: 1 },
        { x: centerX + 75, y: centerY, id: 2, radiusX: 4, radiusY: 4, force: 1 },
      ],
    })
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await expect(world).toHaveAttribute('style', /scale\((1\.[1-9]|2)/)
  } else {
    // Playwright WebKit exposes native tap but not a multi-point touch stream.
    // It still covers the iPhone-sized layout, marker activation and toolbar;
    // Chromium above is the OS-level drag/pinch proof.
    await page.getByRole('button', { name: '放大星图' }).tap()
    await expect(world).toHaveAttribute('style', /scale\(1\.2\)/)
  }

  await page.getByRole('button', { name: '重置星图位置' }).tap()
  await expect(world).toHaveAttribute('style', /translate3d\(0px, 0px, 0px\) scale\(1\)/)
  await expect(page.locator('.fleet-card dd').nth(2)).toHaveText('#0')
  await page.screenshot({ path: `/tmp/star-abyss-mobile-${browserName}.png`, fullPage: false })
  expect(consoleProblems).toEqual([])
})

async function elementsOverlap(first: Locator, second: Locator) {
  const [left, right] = await Promise.all([first.boundingBox(), second.boundingBox()])
  if (!left || !right) throw new Error('expected both mobile HUD elements to have layout boxes')
  return left.x < right.x + right.width
    && left.x + left.width > right.x
    && left.y < right.y + right.height
    && left.y + left.height > right.y
}
