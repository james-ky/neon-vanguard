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

async function runViewport(browser, label, contextOpts) {
  const context = await browser.newContext(contextOpts)
  const page = await context.newPage()
  const errors = []
  const missing = []
  page.on('pageerror', (err) => errors.push(String(err)))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  page.on('response', (res) => {
    if (res.status() >= 400) missing.push(`${res.status()} ${res.url()}`)
  })

  await page.goto(BASE, { waitUntil: 'networkidle' })
  await page.evaluate(() => localStorage.clear())
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForSelector('[data-testid="hangar"]')
  await shot(page, `${label}_hangar.png`)

  const musicHead = await page.evaluate(async () => {
    const res = await fetch('./audio/neon-sunset-80s-synthwave.mp3', { method: 'HEAD' })
    return { ok: res.ok, status: res.status, url: res.url }
  })
  assert(musicHead.ok, `${label}: music 404 ${musicHead.status} ${musicHead.url}`)

  await page.click('[data-testid="open-map"]')
  await page.waitForSelector('[data-testid="map-screen"]')
  assert(await page.locator('[data-testid="level-t1-drift"]').isEnabled(), `${label}: first node locked`)
  assert(await page.locator('[data-testid="level-t1-swarm"]').isDisabled(), `${label}: second node should start locked`)
  await shot(page, `${label}_map.png`)
  await page.click('[data-testid="map-back"]')
  await page.waitForSelector('[data-testid="hangar"]')

  await page.evaluate(() => {
    const save = JSON.parse(localStorage.getItem('neon-vanguard-save-v1') || '{}')
    save.shards = 200
    localStorage.setItem('neon-vanguard-save-v1', JSON.stringify(save))
  })
  await page.reload({ waitUntil: 'networkidle' })
  await page.click('[data-testid="open-skills"]')
  await page.waitForSelector('[data-testid="skills-screen"]')
  const scroller = page.locator('[data-testid="skills-scroll"]')
  await scroller.evaluate((el) => {
    el.scrollTop = 220
  })
  const before = await scroller.evaluate((el) => el.scrollTop)
  assert(before > 40, `${label}: could not scroll skill tree (${before})`)
  await page.locator('[data-testid="upgrade-salvage"]').evaluate((el) => el.click())
  await page.waitForTimeout(80)
  const after = await page.locator('[data-testid="skills-scroll"]').evaluate((el) => el.scrollTop)
  assert(Math.abs(after - before) < 4, `${label}: skill tree jumped from ${before} to ${after}`)
  const rankText = await page.locator('[data-testid="upgrade-salvage"] h3').innerText()
  assert(rankText.includes('1/5'), `${label}: salvage did not rank up (${rankText})`)
  await shot(page, `${label}_skills.png`)
  await page.click('[data-testid="skills-back"]')

  await page.click('[data-testid="toggle-music"]')
  const muted = await page.evaluate(() => JSON.parse(localStorage.getItem('neon-vanguard-save-v1') || '{}').settings?.musicMute)
  assert(muted === true, `${label}: music mute did not persist`)
  await page.click('[data-testid="toggle-music"]')

  await page.click('[data-testid="start-run"]')
  await page.waitForSelector('[data-testid="hud"]')
  await page.waitForTimeout(300)
  await shot(page, `${label}_combat.png`)

  const beam = await page.evaluate(async () => {
    const w = window.__nv.world()
    if (!w) return { ok: false, reason: 'no world' }
    w.enemies = []
    w.player.iframe = 0
    w.player.hp = w.player.maxHp
    const boss = {
      id: 9001,
      kind: 'monolith',
      boss: true,
      elite: true,
      x: w.player.x,
      y: w.player.y - 240,
      vx: 0,
      vy: 0,
      hp: 9999,
      maxHp: 9999,
      shield: 0,
      radius: 46,
      speed: 0,
      damage: 22,
      xp: 80,
      color: '#ff6b4a',
      flash: 0,
      stun: 0,
      slow: 1,
      state: 'fight',
      timer: 9,
      angle: 0,
      phase: 1,
      aux: 0,
    }
    w.enemies.push(boss)
    w.bossAlive = true
    const start = performance.now()
    while (performance.now() - start < 2500) {
      const tel = w.telegraphs.find((t) => t.kind === 'beam')
      const shot = w.beams[0]
      const seg = shot || tel
      if (seg) {
        const dx = seg.x2 - seg.x
        const dy = seg.y2 - seg.y
        return {
          ok: true,
          len: Math.hypot(dx, dy),
          x2: seg.x2,
          y2: seg.y2,
          firing: Boolean(shot),
          viewW: w.viewW,
          viewH: w.viewH,
          camScale: w.camScale,
          playerY: w.player.y,
        }
      }
      await new Promise((r) => setTimeout(r, 40))
    }
    return { ok: false, reason: 'no beam', telegraphs: w.telegraphs.length, beams: w.beams.length }
  })
  assert(beam.ok, `${label}: beam never appeared ${JSON.stringify(beam)}`)
  assert(beam.len > 400, `${label}: beam too short ${beam.len}`)
  await shot(page, `${label}_beam.png`)

  await page.evaluate(() => window.__nv.forceEnd(true))
  await page.waitForSelector('[data-testid="results"]')
  await page.click('[data-testid="results-continue"]')
  await page.waitForSelector('[data-testid="hangar"]')
  await page.click('[data-testid="open-map"]')
  await page.waitForSelector('[data-testid="map-screen"]')
  assert(await page.locator('[data-testid="level-t1-swarm"]').isEnabled(), `${label}: victory did not unlock next node`)
  await shot(page, `${label}_map_unlocked.png`)

  assert(missing.length === 0, `${label}: HTTP errors ${missing.join(' | ')}`)
  assert(errors.length === 0, `${label}: page errors ${errors.join(' | ')}`)
  await context.close()
  return { label, beam, musicHead }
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
