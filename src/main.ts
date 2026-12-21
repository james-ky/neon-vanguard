import './style.css'
import { GameAudio } from './game/audio'
import { HANGAR_NODES, hangarCost } from './game/content'
import { Input } from './game/input'
import { bankRun, loadSave, writeSave } from './game/persist'
import { drawSticks, renderWorld } from './game/render'
import {
  chooseDraft,
  createWorld,
  doBanish,
  doSkipDraft,
  forceEnd,
  gainXp,
  rerollDraft,
  stepWorld,
} from './game/world'
import type { AppPhase, SaveData, World, ZoomMode } from './game/types'
import { renderUi } from './ui'

const canvasNode = document.querySelector<HTMLCanvasElement>('#game')
const uiNode = document.querySelector<HTMLDivElement>('#ui')
if (!canvasNode || !uiNode) throw new Error('Missing root nodes')

const gfx = canvasNode.getContext('2d')
if (!gfx) throw new Error('Canvas unsupported')

const canvas: HTMLCanvasElement = canvasNode
const uiRoot: HTMLDivElement = uiNode
const ctx: CanvasRenderingContext2D = gfx

let save: SaveData = loadSave()
let phase: AppPhase = 'hangar'
let world: World | null = null
let banishMode = false
let last = performance.now()
let acc = 0
let hudStamp = ''
const STEP = 1 / 60
const audio = new GameAudio()
audio.setMuted(save.settings.mute)
const input = new Input(canvas, save.settings)
const stars = Array.from({ length: 90 }, () => ({
  x: Math.random() * 2000,
  y: Math.random() * 2000,
  z: 0.3 + Math.random() * 0.7,
}))

function persist(): void {
  writeSave(save)
}

function resize(): void {
  const dpr = Math.min(2, window.devicePixelRatio || 1)
  const w = window.innerWidth
  const h = window.innerHeight
  canvas.width = Math.floor(w * dpr)
  canvas.height = Math.floor(h * dpr)
  canvas.style.width = `${w}px`
  canvas.style.height = `${h}px`
}

function unlockAudio(): void {
  void audio.unlock()
}

function syncUi(): void {
  renderUi(uiRoot, phase, save, world, banishMode, handlers)
  hudStamp = ''
}

function refreshHud(): void {
  if (!world || phase !== 'playing') return
  const p = world.player
  const stamp = `${p.hp.toFixed(0)}|${p.xp.toFixed(0)}|${p.level}|${world.kills}|${world.time.toFixed(0)}|${p.skillCd.toFixed(1)}|${world.warningTime.toFixed(1)}`
  if (stamp === hudStamp) return
  hudStamp = stamp
  const hp = uiRoot.querySelector('.bar.hp > span') as HTMLElement | null
  const xp = uiRoot.querySelector('.bar.xp > span') as HTMLElement | null
  const shield = uiRoot.querySelector('.bar.shield > span') as HTMLElement | null
  const meta = uiRoot.querySelector('.meta')
  const skill = uiRoot.querySelector('.skill-btn small')
  if (hp) hp.style.width = `${Math.max(0, p.hp / p.maxHp) * 100}%`
  if (xp) xp.style.width = `${Math.max(0, p.xp / p.xpToNext) * 100}%`
  if (shield && p.maxShield > 0) shield.style.width = `${(p.shield / p.maxShield) * 100}%`
  if (meta) {
    const m = Math.floor(world.time / 60)
    const s = Math.floor(world.time % 60)
    meta.textContent = `${world.shipId.toUpperCase()} · LV ${p.level} · ${m}:${s.toString().padStart(2, '0')} · Kills ${world.kills}`
  }
  if (skill) skill.textContent = p.skillCd <= 0 ? 'READY' : p.skillCd.toFixed(1)
  const banner = uiRoot.querySelector('[data-testid="boss-banner"]')
  if (world.warningTime > 0 && !banner) syncUi()
  if (world.warningTime <= 0 && banner) syncUi()
}

function startRun(): void {
  unlockAudio()
  world = createWorld({
    shipId: save.selectedShip,
    sectorId: save.selectedSector,
    modifiers: save.modifiers,
    hangar: save.upgrades,
  })
  phase = 'playing'
  banishMode = false
  syncUi()
}

function finishRun(): void {
  if (!world) return
  save = bankRun(save, world.shardsEarned, world.kills, world.time, world.victory)
  persist()
}

function cycleZoom(z: ZoomMode): ZoomMode {
  if (z === 'normal') return 'wide'
  if (z === 'wide') return 'close'
  return 'normal'
}

const handlers = {
  onStart: () => startRun(),
  onSelectShip: (id: SaveData['selectedShip']) => {
    if (!save.unlockedShips.includes(id)) {
      const node = id === 'aegis' ? 'unlock_aegis' : 'unlock_specter'
      handlers.onBuy(node)
      return
    }
    save.selectedShip = id
    persist()
    syncUi()
  },
  onSelectSector: (id: SaveData['selectedSector']) => {
    save.selectedSector = id
    persist()
    syncUi()
  },
  onToggleMod: (id: SaveData['modifiers'][number]) => {
    save.modifiers = save.modifiers.includes(id) ? save.modifiers.filter((m) => m !== id) : [...save.modifiers, id]
    persist()
    syncUi()
  },
  onBuy: (id: string) => {
    const node = HANGAR_NODES.find((n) => n.id === id)
    if (!node) return
    if (node.requires && (save.upgrades[node.requires] ?? 0) <= 0) return
    const rank = save.upgrades[id] ?? 0
    if (rank >= node.max) return
    const cost = hangarCost(node, rank)
    if (save.shards < cost) return
    save.shards -= cost
    save.upgrades[id] = rank + 1
    if (id === 'unlock_aegis' && !save.unlockedShips.includes('aegis')) save.unlockedShips.push('aegis')
    if (id === 'unlock_specter' && !save.unlockedShips.includes('specter')) save.unlockedShips.push('specter')
    persist()
    audio.ui()
    syncUi()
  },
  onDraft: (index: number) => {
    if (!world) return
    if (banishMode) {
      doBanish(world, index)
      banishMode = false
      if (world.draft.length === 0) phase = 'playing'
      syncUi()
      return
    }
    chooseDraft(world, index)
    audio.ui()
    phase = world.draft.length > 0 ? 'draft' : 'playing'
    syncUi()
  },
  onReroll: () => {
    if (!world) return
    rerollDraft(world)
    syncUi()
  },
  onSkip: () => {
    if (!world) return
    doSkipDraft(world)
    phase = 'playing'
    syncUi()
  },
  onBanishMode: () => {
    banishMode = !banishMode
    syncUi()
  },
  onPause: () => {
    if (phase !== 'playing' || !world) return
    world.paused = true
    phase = 'paused'
    syncUi()
  },
  onResume: () => {
    if (!world) return
    world.paused = false
    phase = 'playing'
    syncUi()
  },
  onQuit: () => {
    if (world && !world.over) {
      forceEnd(world, false)
      finishRun()
    }
    world = null
    phase = 'hangar'
    syncUi()
  },
  onToggle: (key: 'twinStick' | 'mute' | 'reducedMotion' | 'zoom') => {
    if (key === 'zoom') save.settings.zoom = cycleZoom(save.settings.zoom)
    else save.settings[key] = !save.settings[key]
    input.setSettings(save.settings)
    audio.setMuted(save.settings.mute)
    persist()
    syncUi()
  },
  onSkill: () => {
    unlockAudio()
    input.queueSkill()
  },
  onResultsContinue: () => {
    world = null
    phase = 'hangar'
    syncUi()
  },
}

function drainEvents(w: World): void {
  for (const ev of w.events) {
    if (ev.type === 'fire') audio.fire()
    else if (ev.type === 'pop') audio.pop()
    else if (ev.type === 'xp') audio.xp(ev.n ?? 0)
    else if (ev.type === 'level') {
      audio.level()
      phase = 'draft'
      syncUi()
    } else if (ev.type === 'boss') audio.klaxon()
    else if (ev.type === 'dash') audio.dash()
    else if (ev.type === 'hit') audio.hit()
    else if (ev.type === 'explode') audio.explode()
    else if (ev.type === 'win') audio.win()
    else if (ev.type === 'lose') audio.lose()
  }
  w.events.length = 0
}

function frame(now: number): void {
  const dt = Math.min(0.05, (now - last) / 1000)
  last = now
  const sample = input.sample()
  if (sample.pause) {
    if (phase === 'playing') handlers.onPause()
    else if (phase === 'paused') handlers.onResume()
  }

  if (world && (phase === 'playing' || phase === 'draft' || phase === 'paused')) {
    if (phase === 'playing') {
      acc += dt
      while (acc >= STEP) {
        stepWorld(world, sample, STEP)
        acc -= STEP
      }
    }
    drainEvents(world)
    if (world.draft.length > 0 && phase !== 'draft') {
      phase = 'draft'
      world.paused = false
      syncUi()
    } else if (world.draft.length > 0 && phase === 'draft' && !uiRoot.querySelector('[data-testid="draft-modal"]')) {
      syncUi()
    }
    if (world.over && (phase === 'playing' || phase === 'draft' || phase === 'paused')) {
      finishRun()
      phase = 'results'
      syncUi()
    } else if (phase === 'playing') {
      refreshHud()
    }
  }

  const dpr = Math.min(2, window.devicePixelRatio || 1)
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  if (world && phase !== 'hangar') {
    renderWorld(ctx, world, window.innerWidth, window.innerHeight, save.settings, stars, dpr)
    drawSticks(ctx, input.moveStick, input.aimStick, 1)
  } else {
    ctx.fillStyle = '#05010a'
    ctx.fillRect(0, 0, window.innerWidth, window.innerHeight)
  }
  requestAnimationFrame(frame)
}

window.addEventListener('resize', resize)
window.addEventListener('pointerdown', unlockAudio, { once: false })
document.addEventListener('visibilitychange', () => {
  if (document.hidden && phase === 'playing') handlers.onPause()
})

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {})
  })
}

declare global {
  interface Window {
    __nv?: {
      phase: () => AppPhase
      save: () => SaveData
      world: () => World | null
      startRun: () => void
      grantXp: (n: number) => void
      forceEnd: (victory: boolean) => void
      snapshot: () => Record<string, unknown>
    }
  }
}

window.__nv = {
  phase: () => phase,
  save: () => save,
  world: () => world,
  startRun: () => startRun(),
  grantXp: (n: number) => {
    if (world) gainXp(world, n)
  },
  forceEnd: (victory: boolean) => {
    if (!world) return
    forceEnd(world, victory)
  },
  snapshot: () => ({
    phase,
    shards: save.shards,
    time: world?.time ?? 0,
    hp: world?.player.hp ?? 0,
    level: world?.player.level ?? 0,
    xp: world?.player.xp ?? 0,
    kills: world?.kills ?? 0,
    enemies: world?.enemies.length ?? 0,
    pickups: world?.pickups.length ?? 0,
    draft: world?.draft.map((d) => d.name) ?? [],
    x: world?.player.x ?? 0,
    y: world?.player.y ?? 0,
  }),
}

resize()
syncUi()
requestAnimationFrame(frame)
