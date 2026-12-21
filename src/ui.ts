import { MUSIC_TRACKS, musicTrackById } from './game/audio'
import {
  HANGAR_NODES,
  LEVELS,
  LEVEL_IDS,
  MODIFIERS,
  MODIFIER_IDS,
  SHIPS,
  SHIP_IDS,
  TIER_NAMES,
  WEAPONS,
  hangarCost,
  isLevelUnlocked,
} from './game/content'
import { RARITY_COLOR, RARITY_LABEL } from './game/rarity'
import type { AppPhase, LevelId, MusicTrackPref, SaveData, World } from './game/types'
import { livingBoss } from './game/world'

export interface UiHandlers {
  onStart: () => void
  onSelectShip: (id: SaveData['selectedShip']) => void
  onSelectLevel: (id: LevelId) => void
  onToggleMod: (id: SaveData['modifiers'][number]) => void
  onBuy: (id: string) => void
  onDraft: (index: number) => void
  onReroll: () => void
  onSkip: () => void
  onBanishMode: () => void
  onPause: () => void
  onResume: () => void
  onQuit: () => void
  onToggle: (key: 'twinStick' | 'mute' | 'musicMute' | 'reducedMotion' | 'zoom') => void
  onMusicVolume: (volume: number) => void
  onMusicTrack: (track: MusicTrackPref) => void
  onSkill: () => void
  onResultsContinue: () => void
  onOpenMap: () => void
  onOpenSkills: () => void
  onBackHangar: () => void
}

export interface ScrollMemory {
  hangar: number
  map: number
  skills: number
}

export function captureScroll(root: HTMLElement): ScrollMemory {
  return {
    hangar: (root.querySelector('[data-scroll="hangar"]') as HTMLElement | null)?.scrollTop ?? 0,
    map: (root.querySelector('[data-scroll="map"]') as HTMLElement | null)?.scrollTop ?? 0,
    skills: (root.querySelector('[data-scroll="skills"]') as HTMLElement | null)?.scrollTop ?? 0,
  }
}

export function restoreScroll(root: HTMLElement, memory: ScrollMemory): void {
  const hangar = root.querySelector('[data-scroll="hangar"]') as HTMLElement | null
  const map = root.querySelector('[data-scroll="map"]') as HTMLElement | null
  const skills = root.querySelector('[data-scroll="skills"]') as HTMLElement | null
  if (hangar) hangar.scrollTop = memory.hangar
  if (map) map.scrollTop = memory.map
  if (skills) skills.scrollTop = memory.skills
}

function fmtTime(t: number): string {
  const m = Math.floor(t / 60)
  const s = Math.floor(t % 60)
  return `${m}:${s.toString().padStart(2, '0')}`
}

function trackSwitcher(save: SaveData, nowPlaying: string): string {
  const pref = save.settings.musicTrack
  const buttons = [
    `<button data-track="auto" class="${pref === 'auto' ? 'on' : ''}" data-testid="track-auto">Auto</button>`,
    ...MUSIC_TRACKS.map(
      (track) =>
        `<button data-track="${track.id}" class="${pref === track.id ? 'on' : ''}" data-testid="track-${track.id}">${track.name}</button>`,
    ),
  ].join('')
  return `<div class="track-switcher" data-testid="track-switcher">
    <div class="now-playing" data-testid="now-playing">Now Playing: <strong>${nowPlaying}</strong>${pref === 'auto' ? ' · Auto' : ''}</div>
    <div class="row track-row">${buttons}</div>
  </div>`
}

function settingsRow(save: SaveData, nowPlaying: string): string {
  return `<div class="row settings-row">
    <button data-toggle="twinStick" class="${save.settings.twinStick ? 'on' : ''}" data-testid="toggle-twin">${save.settings.twinStick ? 'Twin-Stick' : 'Auto-Fire'}</button>
    <button data-toggle="zoom" data-testid="toggle-zoom">Zoom: ${save.settings.zoom}</button>
    <button data-toggle="reducedMotion" class="${save.settings.reducedMotion ? 'on' : ''}">Reduced Motion</button>
    <button data-toggle="mute" class="${save.settings.mute ? 'on' : ''}" data-testid="toggle-mute">${save.settings.mute ? 'SFX Muted' : 'SFX On'}</button>
    <button data-toggle="musicMute" class="${save.settings.musicMute ? 'on' : ''}" data-testid="toggle-music">${save.settings.musicMute ? 'Music Off' : 'Music On'}</button>
    <label class="vol">Music
      <input type="range" min="0" max="1" step="0.05" value="${save.settings.musicVolume}" data-music-vol data-testid="music-volume" />
    </label>
  </div>
  ${trackSwitcher(save, nowPlaying)}`
}

export function renderUi(
  root: HTMLElement,
  phase: AppPhase,
  save: SaveData,
  world: World | null,
  banishMode: boolean,
  handlers: UiHandlers,
  nowPlaying = musicTrackById('neon-sunset').name,
): void {
  const memory = captureScroll(root)
  if (phase === 'hangar') {
    root.innerHTML = hangarHtml(save, nowPlaying)
  } else if (phase === 'map') {
    root.innerHTML = mapHtml(save)
  } else if (phase === 'skills') {
    root.innerHTML = skillsHtml(save)
  } else if (phase === 'playing' && world) {
    root.innerHTML = hudHtml(world, save)
  } else if (phase === 'draft' && world) {
    root.innerHTML = hudHtml(world, save) + draftHtml(world, banishMode)
  } else if (phase === 'paused' && world) {
    root.innerHTML = hudHtml(world, save) + pauseHtml(save, world, nowPlaying)
  } else if (phase === 'results' && world) {
    root.innerHTML = resultsHtml(world, save)
  } else {
    root.innerHTML = ''
  }
  restoreScroll(root, memory)
  bind(root, handlers)
  requestAnimationFrame(() => restoreScroll(root, memory))
}

function hangarHtml(save: SaveData, nowPlaying: string): string {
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

  const level = LEVELS[save.selectedLevel]
  const mods = MODIFIER_IDS.map((id) => {
    const m = MODIFIERS[id]
    const on = save.modifiers.includes(id)
    return `<button class="card ${on ? 'selected' : ''}" data-mod="${id}" data-testid="mod-${id}">
      <h3>${m.name}</h3>
      <p>${m.desc}</p>
      <p>+${Math.round(m.shardBonus * 100)}% shards</p>
    </button>`
  }).join('')

  return `<div class="hangar" data-testid="hangar" data-scroll="hangar">
    <div>
      <h1 class="brand">NEON VANGUARD</h1>
      <p class="sub">Banked shards: <strong data-testid="bank-shards">${save.shards}</strong> · Runs ${save.stats.runs} · Wins ${save.stats.wins}</p>
    </div>
    ${settingsRow(save, nowPlaying)}
    <div class="row menu-row">
      <button data-open-map data-testid="open-map">Sector Map</button>
      <button data-open-skills data-testid="open-skills">Skill Tree</button>
    </div>
    <button class="primary start-run" data-start data-testid="start-run">Launch ${level.name}</button>
    <p class="sub selected-level">Selected: ${TIER_NAMES[level.tier]} · ${level.name}</p>
    <div class="hangar-grid">
      <div class="panel hangar-panel">
        <h3>Hangar Ships</h3>
        <div class="ships">${ships}</div>
        <h3>Hazard Modifiers</h3>
        <div class="mods">${mods}</div>
      </div>
    </div>
  </div>`
}

function mapHtml(save: SaveData): string {
  const tiers = [1, 2, 3, 4]
    .map((tier) => {
      const nodes = LEVEL_IDS.filter((id) => LEVELS[id].tier === tier)
        .map((id) => {
          const level = LEVELS[id]
          const unlocked = isLevelUnlocked(save.clearedLevels, id)
          const cleared = save.clearedLevels.includes(id)
          const selected = save.selectedLevel === id
          return `<button class="map-node ${selected ? 'selected' : ''} ${unlocked ? '' : 'locked'} ${cleared ? 'cleared' : ''}" data-level="${id}" data-testid="level-${id}" ${unlocked ? '' : 'disabled'}>
            <span class="node-slot">${level.tier}-${level.slot}</span>
            <strong>${level.name}</strong>
            <small>${unlocked ? (cleared ? 'Cleared' : 'Ready') : 'Locked'}</small>
          </button>`
        })
        .join('<span class="map-path" aria-hidden="true"></span>')
      return `<section class="tier-block">
        <h3>${TIER_NAMES[tier]}</h3>
        <div class="tier-track">${nodes}</div>
      </section>`
    })
    .join('')

  const selected = LEVELS[save.selectedLevel]
  return `<div class="map-screen" data-testid="map-screen" data-scroll="map">
    <div class="screen-head">
      <button data-back data-testid="map-back">Hangar</button>
      <div>
        <h1 class="brand">SECTOR MAP</h1>
        <p class="sub">Clear a node to unlock the next. Higher tiers escalate waves, hulls, and salvage.</p>
      </div>
    </div>
    <div class="map-tiers">${tiers}</div>
    <div class="panel map-detail">
      <h3>${selected.name}</h3>
      <p>${selected.blurb}</p>
      <p class="sub">Duration ${selected.duration > 0 ? fmtTime(selected.duration) : 'Endless'} · Salvage x${selected.shardMul.toFixed(2)}</p>
      <button class="primary start-run" data-start data-testid="map-launch">Launch ${selected.name}</button>
    </div>
  </div>`
}

function skillsHtml(save: SaveData): string {
  const groups: { title: string; ids: string[] }[] = [
    { title: 'Combat Systems', ids: ['hull', 'thrusters', 'firepower', 'cycle'] },
    { title: 'Salvage', ids: ['coils', 'salvage'] },
    { title: 'Draft Protocols', ids: ['reroll', 'banish'] },
    { title: 'Defense', ids: ['plating'] },
    { title: 'Ship Clearance', ids: ['unlock_aegis', 'unlock_specter'] },
  ]
  const body = groups
    .map((group) => {
      const cards = group.ids
        .map((id) => {
          const node = HANGAR_NODES.find((n) => n.id === id)
          if (!node) return ''
          const rank = save.upgrades[node.id] ?? 0
          const locked = node.requires ? (save.upgrades[node.requires] ?? 0) <= 0 : false
          const maxed = rank >= node.max
          const cost = hangarCost(node, rank)
          const req = node.requires ? HANGAR_NODES.find((n) => n.id === node.requires)?.name ?? node.requires : ''
          return `<button class="card ${maxed ? 'selected' : ''} ${locked ? 'locked' : ''}" data-buy="${node.id}" data-testid="upgrade-${node.id}" ${locked || maxed ? 'disabled' : ''}>
            <h3>${node.name} · ${rank}/${node.max}</h3>
            <p>${node.desc}</p>
            <p>${maxed ? 'MAX' : locked ? `Requires ${req}` : `${cost} shards`}</p>
          </button>`
        })
        .join('')
      return `<section class="skill-group"><h3>${group.title}</h3><div class="tree">${cards}</div></section>`
    })
    .join('')

  return `<div class="skills-screen" data-testid="skills-screen">
    <div class="screen-head sticky-head">
      <button data-back data-testid="skills-back">Hangar</button>
      <div>
        <h1 class="brand">SKILL TREE</h1>
        <p class="sub">Banked shards: <strong data-testid="skills-shards">${save.shards}</strong></p>
      </div>
    </div>
    <div class="skills-scroll" data-scroll="skills" data-testid="skills-scroll">${body}</div>
  </div>`
}

function hudHtml(world: World, save: SaveData): string {
  const p = world.player
  const hp = Math.max(0, p.hp / p.maxHp)
  const xp = Math.max(0, p.xp / p.xpToNext)
  const shield = p.maxShield > 0 ? p.shield / p.maxShield : 0
  const skillReady = p.skillCd <= 0
  const boss = livingBoss(world)
  const level = LEVELS[world.levelId]
  return `<div class="hud" data-testid="hud">
    <div class="hud-top">
      <div class="bars">
        <div class="meta">${SHIPS[world.shipId].name} · ${level.name} · LV ${p.level} · ${fmtTime(world.time)} · Kills ${world.kills}</div>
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
  const cards = world.draft.map((opt, i) => {
    const rarity = opt.rarity ?? 'common'
    const rarityColor = RARITY_COLOR[rarity]
    return `<button class="card draft-card rarity-${rarity}" data-draft="${i}" data-testid="draft-${i}" style="border-color:${rarityColor}; box-shadow: 0 0 16px ${rarityColor}55">
    <div class="draft-head">
      <div class="kind" style="color:${opt.color}">${opt.kind}${opt.level > 1 ? ` · r${opt.level}` : ''}</div>
      <span class="rarity-badge" data-testid="rarity-${i}" style="color:${rarityColor}; border-color:${rarityColor}">${RARITY_LABEL[rarity]}</span>
    </div>
    <h3>${opt.name}</h3>
    ${opt.bonus ? `<p class="bonus" data-testid="bonus-${i}">${opt.bonus}</p>` : ''}
    <p>${opt.desc}</p>
  </button>`
  }).join('')
  return `<div class="overlay" data-testid="draft-modal">
    <div class="panel modal">
      <h2>LEVEL ${world.player.level} DRAFT</h2>
      <p class="sub">${banishMode ? 'Tap a card to banish it from this run.' : 'Choose one upgrade.'}</p>
      <div class="draft-cards">${cards}</div>
      <div class="modal-actions">
        <button type="button" data-reroll data-testid="reroll-btn" ${world.rerolls <= 0 ? 'disabled' : ''}>Reroll (${world.rerolls})</button>
        <button type="button" data-skip data-testid="skip-btn">Skip</button>
        <button type="button" data-banish data-testid="banish-btn" class="${banishMode ? 'on' : ''}" ${world.banishes <= 0 ? 'disabled' : ''}>Banish (${world.banishes})</button>
      </div>
    </div>
  </div>`
}

function pauseStatsHtml(world: World): string {
  const p = world.player
  const level = LEVELS[world.levelId]
  const wave = 1 + Math.floor(world.time / 20)
  const weapons = p.weapons
    .map((w) => {
      const def = WEAPONS[w.id]
      const label = w.evolved ? def.evolveName : def.name
      return `<span class="weapon-chip">${label} · ${w.evolved ? 'EVO' : `Lv ${w.level}`}</span>`
    })
    .join('')
  const rows: [string, string][] = [
    ['Hull', `${Math.round(p.hp)} / ${Math.round(p.maxHp)}`],
    ['Shield', `${Math.round(p.shield)} / ${Math.round(p.maxShield)}`],
    ['Damage', `${Math.round(p.damageMul * 100)}%`],
    ['Fire Rate', `${Math.round(p.fireMul * 100)}%`],
    ['Move Speed', `${Math.round(p.speed)}`],
    ['Crit Chance', `${Math.round(p.crit * 100)}%`],
    ['Crit Damage', `${Math.round(p.critMul * 100)}%`],
    ['Pickup Range', `${Math.round(p.magnet)}`],
    ['Sector', level.name],
    ['Tier', String(level.tier)],
    ['Wave', String(wave)],
    ['Kills', String(world.kills)],
    ['Time', fmtTime(world.time)],
    ['Level', String(p.level)],
  ]
  const cells = rows
    .map(([label, value]) => `<div class="stat-cell"><span>${label}</span><strong>${value}</strong></div>`)
    .join('')
  return `<div class="stat-panel" data-testid="stat-panel">
    <h3>Live Stats</h3>
    <div class="stat-grid">${cells}</div>
    <div class="weapon-list" data-testid="stat-weapons">${weapons}</div>
  </div>`
}

function pauseHtml(save: SaveData, world: World, nowPlaying: string): string {
  return `<div class="overlay" data-testid="pause-menu">
    <div class="panel modal pause-modal">
      <h2>PAUSED</h2>
      <div class="pause-scroll">
        ${pauseStatsHtml(world)}
        ${settingsRow(save, nowPlaying)}
      </div>
      <div class="modal-actions pause-actions">
        <button class="primary" data-resume data-testid="resume-btn">Resume</button>
        <button data-quit data-testid="quit-btn">Hangar</button>
      </div>
    </div>
  </div>`
}

function resultsHtml(world: World, save: SaveData): string {
  const level = LEVELS[world.levelId]
  return `<div class="overlay" data-testid="results">
    <div class="panel modal results">
      <h2>${world.victory ? 'SECTOR CLEAR' : 'HULL BREACH'}</h2>
      <p>${level.name} · Time ${fmtTime(world.time)} · Level ${world.player.level} · Kills ${world.kills}</p>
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
  root.querySelector('[data-open-map]')?.addEventListener('click', h.onOpenMap)
  root.querySelector('[data-open-skills]')?.addEventListener('click', h.onOpenSkills)
  root.querySelector('[data-back]')?.addEventListener('click', h.onBackHangar)
  root.querySelectorAll<HTMLElement>('[data-ship]').forEach((el) => {
    el.addEventListener('click', () => h.onSelectShip(el.dataset.ship as SaveData['selectedShip']))
  })
  root.querySelectorAll<HTMLElement>('[data-level]').forEach((el) => {
    el.addEventListener('click', () => h.onSelectLevel(el.dataset.level as LevelId))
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
  root.querySelector('[data-reroll]')?.addEventListener('click', (e) => {
    e.preventDefault()
    e.stopPropagation()
    h.onReroll()
  })
  root.querySelector('[data-skip]')?.addEventListener('click', h.onSkip)
  root.querySelector('[data-banish]')?.addEventListener('click', h.onBanishMode)
  root.querySelector('[data-pause]')?.addEventListener('click', h.onPause)
  root.querySelector('[data-resume]')?.addEventListener('click', h.onResume)
  root.querySelector('[data-quit]')?.addEventListener('click', h.onQuit)
  root.querySelector('[data-continue]')?.addEventListener('click', h.onResultsContinue)
  root.querySelectorAll<HTMLElement>('[data-toggle]').forEach((el) => {
    el.addEventListener('click', () => h.onToggle(el.dataset.toggle as 'twinStick' | 'mute' | 'musicMute' | 'reducedMotion' | 'zoom'))
  })
  const vol = root.querySelector<HTMLInputElement>('[data-music-vol]')
  vol?.addEventListener('input', () => h.onMusicVolume(Number(vol.value)))
  vol?.addEventListener('pointerdown', (e) => e.stopPropagation())
  root.querySelectorAll<HTMLElement>('[data-track]').forEach((el) => {
    el.addEventListener('click', () => h.onMusicTrack(el.dataset.track as MusicTrackPref))
  })
  const skill = root.querySelector('[data-skill]')
  skill?.addEventListener('pointerdown', (e) => {
    e.preventDefault()
    e.stopPropagation()
    h.onSkill()
  })
}
