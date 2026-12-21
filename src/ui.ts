import {
  HANGAR_NODES,
  MODIFIERS,
  MODIFIER_IDS,
  SECTORS,
  SECTOR_IDS,
  SHIPS,
  SHIP_IDS,
  hangarCost,
} from './game/content'
import type { AppPhase, SaveData, World } from './game/types'
import { livingBoss } from './game/world'

export interface UiHandlers {
  onStart: () => void
  onSelectShip: (id: SaveData['selectedShip']) => void
  onSelectSector: (id: SaveData['selectedSector']) => void
  onToggleMod: (id: SaveData['modifiers'][number]) => void
  onBuy: (id: string) => void
  onDraft: (index: number) => void
  onReroll: () => void
  onSkip: () => void
  onBanishMode: () => void
  onPause: () => void
  onResume: () => void
  onQuit: () => void
  onToggle: (key: 'twinStick' | 'mute' | 'reducedMotion' | 'zoom') => void
  onSkill: () => void
  onResultsContinue: () => void
}

function fmtTime(t: number): string {
  const m = Math.floor(t / 60)
  const s = Math.floor(t % 60)
  return `${m}:${s.toString().padStart(2, '0')}`
}

export function renderUi(
  root: HTMLElement,
  phase: AppPhase,
  save: SaveData,
  world: World | null,
  banishMode: boolean,
  handlers: UiHandlers,
): void {
  if (phase === 'hangar') {
    root.innerHTML = hangarHtml(save)
  } else if (phase === 'playing' && world) {
    root.innerHTML = hudHtml(world, save)
  } else if (phase === 'draft' && world) {
    root.innerHTML = hudHtml(world, save) + draftHtml(world, banishMode)
  } else if (phase === 'paused' && world) {
    root.innerHTML = hudHtml(world, save) + pauseHtml(save)
  } else if (phase === 'results' && world) {
    root.innerHTML = resultsHtml(world, save)
  } else {
    root.innerHTML = ''
  }
  bind(root, handlers)
}

function hangarHtml(save: SaveData): string {
  const ships = SHIP_IDS.map((id) => {
    const ship = SHIPS[id]
    const unlocked = save.unlockedShips.includes(id)
    const selected = save.selectedShip === id
    return `<button class="card ${selected ? 'selected' : ''} ${unlocked ? '' : 'locked'}" data-ship="${id}" data-testid="ship-${id}">
      <h3>${ship.name}</h3>
      <p>${ship.title} · ${ship.skillName}</p>
      <p>${ship.blurb}</p>
      <p>${unlocked ? 'Ready' : `Locked · ${ship.unlockCost} shards`}</p>
    </button>`
  }).join('')

  const sectors = SECTOR_IDS.map((id) => {
    const s = SECTORS[id]
    return `<button class="card ${save.selectedSector === id ? 'selected' : ''}" data-sector="${id}" data-testid="sector-${id}">
      <h3>${s.name}</h3>
      <p>${s.blurb}</p>
    </button>`
  }).join('')

  const mods = MODIFIER_IDS.map((id) => {
    const m = MODIFIERS[id]
    const on = save.modifiers.includes(id)
    return `<button class="card ${on ? 'selected' : ''}" data-mod="${id}" data-testid="mod-${id}">
      <h3>${m.name}</h3>
      <p>${m.desc}</p>
      <p>+${Math.round(m.shardBonus * 100)}% shards</p>
    </button>`
  }).join('')

  const tree = HANGAR_NODES.map((node) => {
    const rank = save.upgrades[node.id] ?? 0
    const locked = node.requires ? (save.upgrades[node.requires] ?? 0) <= 0 : false
    const maxed = rank >= node.max
    const cost = hangarCost(node, rank)
    return `<button class="card ${maxed ? 'selected' : ''} ${locked ? 'locked' : ''}" data-buy="${node.id}" data-testid="upgrade-${node.id}" ${locked || maxed ? 'disabled' : ''}>
      <h3>${node.name} · ${rank}/${node.max}</h3>
      <p>${node.desc}</p>
      <p>${maxed ? 'MAX' : locked ? `Requires ${node.requires}` : `${cost} shards`}</p>
    </button>`
  }).join('')

  return `<div class="hangar" data-testid="hangar">
    <div>
      <h1 class="brand">NEON VANGUARD</h1>
      <p class="sub">Banked shards: <strong data-testid="bank-shards">${save.shards}</strong> · Runs ${save.stats.runs} · Wins ${save.stats.wins}</p>
    </div>
    <div class="row">
      <button data-toggle="twinStick" class="${save.settings.twinStick ? 'on' : ''}" data-testid="toggle-twin">${save.settings.twinStick ? 'Twin-Stick' : 'Auto-Fire'}</button>
      <button data-toggle="zoom" data-testid="toggle-zoom">Zoom: ${save.settings.zoom}</button>
      <button data-toggle="reducedMotion" class="${save.settings.reducedMotion ? 'on' : ''}">Reduced Motion</button>
      <button data-toggle="mute" class="${save.settings.mute ? 'on' : ''}" data-testid="toggle-mute">${save.settings.mute ? 'Muted' : 'Sound On'}</button>
    </div>
    <button class="primary start-run" data-start data-testid="start-run">Launch Run</button>
    <div class="hangar-grid">
      <div class="panel" style="padding:12px">
        <h3>Hangar Ships</h3>
        <div class="ships">${ships}</div>
        <h3>Sectors</h3>
        <div class="sectors">${sectors}</div>
        <h3>Hazard Modifiers</h3>
        <div class="mods">${mods}</div>
      </div>
      <div class="panel" style="padding:12px">
        <h3>Permanent Upgrades</h3>
        <div class="tree">${tree}</div>
      </div>
    </div>
  </div>`
}

function hudHtml(world: World, save: SaveData): string {
  const p = world.player
  const hp = Math.max(0, p.hp / p.maxHp)
  const xp = Math.max(0, p.xp / p.xpToNext)
  const shield = p.maxShield > 0 ? p.shield / p.maxShield : 0
  const skillReady = p.skillCd <= 0
  const boss = livingBoss(world)
  return `<div class="hud" data-testid="hud">
    <div class="hud-top">
      <div class="bars">
        <div class="meta">${SHIPS[world.shipId].name} · LV ${p.level} · ${fmtTime(world.time)} · Kills ${world.kills}</div>
        <div class="bar hp"><span style="width:${hp * 100}%"></span></div>
        ${p.maxShield > 0 ? `<div class="bar shield"><span style="width:${shield * 100}%"></span></div>` : ''}
        <div class="bar xp"><span style="width:${xp * 100}%"></span></div>
      </div>
      <div class="hud-actions">
        <button data-pause data-testid="pause-btn">II</button>
      </div>
    </div>
    ${world.warningTime > 0 ? `<div class="banner" data-testid="boss-banner">${world.warning}</div>` : ''}
    ${boss ? `<div class="banner" style="top:auto;bottom:28%;font-size:14px">${boss.kind === 'monolith' ? 'THE MONOLITH' : 'VORTEX WEAVER'}</div>` : ''}
    <button class="skill-btn" data-skill data-testid="skill-btn">${SHIPS[world.shipId].skillName}<small>${skillReady ? 'READY' : p.skillCd.toFixed(1)}</small></button>
    <div class="hint">${save.settings.twinStick ? 'Twin-stick: left move, right aim' : 'Drag anywhere to fly · auto-fire on'}</div>
  </div>`
}

function draftHtml(world: World, banishMode: boolean): string {
  const cards = world.draft.map((opt, i) => `<button class="card draft-card" data-draft="${i}" data-testid="draft-${i}" style="border-color:${opt.color}">
    <div class="kind" style="color:${opt.color}">${opt.kind}${opt.level > 1 ? ` · r${opt.level}` : ''}</div>
    <h3>${opt.name}</h3>
    <p>${opt.desc}</p>
  </button>`).join('')
  return `<div class="overlay" data-testid="draft-modal">
    <div class="panel modal">
      <h2>LEVEL ${world.player.level} DRAFT</h2>
      <p class="sub">${banishMode ? 'Tap a card to banish it from this run.' : 'Choose one upgrade.'}</p>
      <div class="draft-cards">${cards}</div>
      <div class="modal-actions">
        <button data-reroll data-testid="reroll-btn" ${world.rerolls <= 0 ? 'disabled' : ''}>Reroll (${world.rerolls})</button>
        <button data-skip data-testid="skip-btn">Skip</button>
        <button data-banish data-testid="banish-btn" class="${banishMode ? 'on' : ''}" ${world.banishes <= 0 ? 'disabled' : ''}>Banish (${world.banishes})</button>
      </div>
    </div>
  </div>`
}

function pauseHtml(save: SaveData): string {
  return `<div class="overlay" data-testid="pause-menu">
    <div class="panel modal">
      <h2>PAUSED</h2>
      <div class="modal-actions">
        <button class="primary" data-resume data-testid="resume-btn">Resume</button>
        <button data-toggle="zoom">Zoom: ${save.settings.zoom}</button>
        <button data-toggle="twinStick">${save.settings.twinStick ? 'Twin-Stick' : 'Auto-Fire'}</button>
        <button data-toggle="reducedMotion">${save.settings.reducedMotion ? 'Motion Reduced' : 'Full Juice'}</button>
        <button data-toggle="mute">${save.settings.mute ? 'Muted' : 'Sound On'}</button>
        <button data-quit data-testid="quit-btn">Hangar</button>
      </div>
    </div>
  </div>`
}

function resultsHtml(world: World, save: SaveData): string {
  return `<div class="overlay" data-testid="results">
    <div class="panel modal results">
      <h2>${world.victory ? 'SECTOR CLEAR' : 'HULL BREACH'}</h2>
      <p>Time ${fmtTime(world.time)} · Level ${world.player.level} · Kills ${world.kills}</p>
      <p>Shards banked: <strong data-testid="earned-shards">${world.shardsEarned}</strong></p>
      <p class="sub">Hangar total: ${save.shards}</p>
      <div class="modal-actions">
        <button class="primary" data-continue data-testid="results-continue">Return to Hangar</button>
      </div>
    </div>
  </div>`
}

function bind(root: HTMLElement, h: UiHandlers): void {
  root.querySelector('[data-start]')?.addEventListener('click', h.onStart)
  root.querySelectorAll<HTMLElement>('[data-ship]').forEach((el) => {
    el.addEventListener('click', () => h.onSelectShip(el.dataset.ship as SaveData['selectedShip']))
  })
  root.querySelectorAll<HTMLElement>('[data-sector]').forEach((el) => {
    el.addEventListener('click', () => h.onSelectSector(el.dataset.sector as SaveData['selectedSector']))
  })
  root.querySelectorAll<HTMLElement>('[data-mod]').forEach((el) => {
    el.addEventListener('click', () => h.onToggleMod(el.dataset.mod as SaveData['modifiers'][number]))
  })
  root.querySelectorAll<HTMLElement>('[data-buy]').forEach((el) => {
    el.addEventListener('click', () => h.onBuy(el.dataset.buy ?? ''))
  })
  root.querySelectorAll<HTMLElement>('[data-draft]').forEach((el) => {
    el.addEventListener('click', () => h.onDraft(Number(el.dataset.draft)))
  })
  root.querySelector('[data-reroll]')?.addEventListener('click', h.onReroll)
  root.querySelector('[data-skip]')?.addEventListener('click', h.onSkip)
  root.querySelector('[data-banish]')?.addEventListener('click', h.onBanishMode)
  root.querySelector('[data-pause]')?.addEventListener('click', h.onPause)
  root.querySelector('[data-resume]')?.addEventListener('click', h.onResume)
  root.querySelector('[data-quit]')?.addEventListener('click', h.onQuit)
  root.querySelector('[data-continue]')?.addEventListener('click', h.onResultsContinue)
  root.querySelectorAll<HTMLElement>('[data-toggle]').forEach((el) => {
    el.addEventListener('click', () => h.onToggle(el.dataset.toggle as 'twinStick' | 'mute' | 'reducedMotion' | 'zoom'))
  })
  const skill = root.querySelector('[data-skill]')
  skill?.addEventListener('pointerdown', (e) => {
    e.preventDefault()
    e.stopPropagation()
    h.onSkill()
  })
}
