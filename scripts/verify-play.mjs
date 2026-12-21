import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'

const BASE = process.env.PREVIEW_URL || 'http://127.0.0.1:4173/'
const OUT = '/opt/cursor/artifacts'
fs.mkdirSync(OUT, { recursive: true })

function assert(cond, msg) {
  if (!cond) throw new Error(msg)
}

async function shot(page, name) {
  const file = path.join(OUT, name)
  await page.screenshot({ path: file, fullPage: false })
  return file
}

async function dragMove(page, from, to) {
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(to.x, to.y, { steps: 12 })
  await page.waitForTimeout(350)
  await page.mouse.up()
}

async function runViewport(browser, label, contextOpts) {
  const context = await browser.newContext(contextOpts)
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (err) => errors.push(String(err)))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })

  await page.goto(BASE, { waitUntil: 'networkidle' })
  await page.evaluate(() => localStorage.clear())
  await page.reload({ waitUntil: 'networkidle' })

  await page.waitForSelector('[data-testid="hangar"]')
  await shot(page, `${label}_hangar.png`)

  const canvasBox = await page.locator('#game').boundingBox()
  assert(canvasBox && canvasBox.width > 100 && canvasBox.height > 100, `${label}: canvas missing`)
  const canvasMetrics = await page.evaluate(() => {
    const c = document.querySelector('#game')
    return { w: c.width, h: c.height, cw: c.clientWidth, ch: c.clientHeight }
  })
  assert(Math.abs(canvasBox.width - canvasMetrics.cw) < 2, `${label}: canvas CSS width mismatch`)
  assert(canvasMetrics.w >= canvasMetrics.cw, `${label}: canvas backing store too small`)

  await page.click('[data-testid="start-run"]')
  await page.waitForSelector('[data-testid="hud"]')
  await page.waitForTimeout(400)

  const before = await page.evaluate(() => window.__nv.snapshot())
  const cx = canvasBox.x + canvasBox.width * 0.45
  const cy = canvasBox.y + canvasBox.height * 0.62
  await dragMove(page, { x: cx, y: cy }, { x: cx + 70, y: cy - 40 })
  await page.waitForTimeout(900)
  const afterMove = await page.evaluate(() => window.__nv.snapshot())
  assert(afterMove.phase === 'playing', `${label}: run did not stay in playing`)
  assert(
    Math.hypot(afterMove.x - before.x, afterMove.y - before.y) > 8,
    `${label}: ship did not move (${before.x},${before.y} -> ${afterMove.x},${afterMove.y})`,
  )
  await shot(page, `${label}_combat.png`)

  await page.evaluate(() => {
    const w = window.__nv.world()
    if (!w) return
    w.pickups.push({
      id: 4242,
      x: w.player.x + 6,
      y: w.player.y,
      vx: 0,
      vy: 0,
      value: 3,
      magnet: true,
      life: 4,
    })
  })
  await page.waitForTimeout(400)
  const afterXp = await page.evaluate(() => window.__nv.snapshot())
  assert(afterXp.xp > afterMove.xp || afterXp.level > afterMove.level, `${label}: XP shard was not collected`)

  await page.evaluate(() => window.__nv.grantXp(80))
  await page.waitForSelector('[data-testid="draft-modal"]')
  await shot(page, `${label}_draft.png`)
  await page.click('[data-testid="draft-0"]')
  await page.waitForSelector('[data-testid="hud"]')
  const afterDraft = await page.evaluate(() => window.__nv.snapshot())
  assert(afterDraft.phase === 'playing', `${label}: draft selection did not resume play`)
  assert(afterDraft.level >= 2, `${label}: level did not increase`)

  await page.click('[data-testid="pause-btn"]')
  await page.waitForSelector('[data-testid="pause-menu"]')
  await shot(page, `${label}_pause.png`)
  await page.click('[data-testid="resume-btn"]')
  await page.waitForSelector('[data-testid="hud"]')

  await page.evaluate(() => window.__nv.forceEnd(true))
  await page.waitForSelector('[data-testid="results"]')
  const earned = Number(await page.locator('[data-testid="earned-shards"]').innerText())
  assert(earned > 0, `${label}: no shards earned`)
  await shot(page, `${label}_results.png`)
  await page.click('[data-testid="results-continue"]')
  await page.waitForSelector('[data-testid="hangar"]')
  const bank = Number(await page.locator('[data-testid="bank-shards"]').innerText())
  assert(bank >= earned, `${label}: hangar shards ${bank} < earned ${earned}`)
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('neon-vanguard-save-v1') || '{}'))
  assert(stored.shards >= earned, `${label}: localStorage shards not persisted`)
  await shot(page, `${label}_hangar_after.png`)

  assert(errors.length === 0, `${label}: page errors: ${errors.join(' | ')}`)
  await context.close()
  return { label, earned, bank, moved: true }
}

const browser = await chromium.launch({
  executablePath: '/usr/bin/google-chrome',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
  headless: true,
})

try {
  const iphone = await runViewport(browser, 'iphone', {
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 3,
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  })
  const desktop = await runViewport(browser, 'desktop', {
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
  })
  console.log(JSON.stringify({ ok: true, iphone, desktop }, null, 2))
} finally {
  await browser.close()
}
