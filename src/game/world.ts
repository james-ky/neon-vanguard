import {
  BOSS_NAMES,
  LEVELS,
  SHIPS,
  WEAPONS,
  bossAggro,
  defaultLevelForSector,
  modifierShardMul,
  telegraphScale,
  xpForLevel,
} from './content'
import { ang, cameraScale, circlesHit, clamp, dist, norm, pointSegDist, rayRectExit, viewportWorldBounds } from './math'
import { Rng } from './rng'
import { computeDerived, rank, refreshPlayerStats } from './stats'
import { applyDraft, banishOption, rollDraft, skipDraft } from './upgrades'
import { ENEMY_PROJECTILE_COLORS, HAZARD } from './visuals'
import type {
  BossId,
  Enemy,
  EnemyKind,
  FrameInput,
  LevelId,
  Mine,
  ModifierId,
  Projectile,
  SectorId,
  ShipId,
  WeaponInst,
  World,
  ZoomMode,
} from './types'

const MAX_ENEMIES = 170
const MAX_PROJ = 420
const MAX_PARTICLES = 280
const MAX_PICKUPS = 220

export interface RunConfig {
  shipId: ShipId
  sectorId: SectorId
  modifiers: ModifierId[]
  hangar: Record<string, number>
  seed?: number
  levelId?: LevelId
  viewW?: number
  viewH?: number
  zoom?: ZoomMode
}

function nid(world: World): number {
  world.nextId += 1
  return world.nextId
}

function rngOf(world: World): Rng {
  return new Rng((world.seed + Math.floor(world.time * 1000) + world.nextId * 17) >>> 0)
}

function draftRng(world: World): Rng {
  return new Rng((world.seed + world.draftNonce * 7919 + Math.floor(world.time * 1000) + world.nextId * 31) >>> 0)
}

export function setWorldView(world: World, viewW: number, viewH: number, zoom: ZoomMode = world.zoom): void {
  world.viewW = Math.max(1, viewW)
  world.viewH = Math.max(1, viewH)
  world.zoom = zoom
  world.camScale = cameraScale(world.viewW, world.viewH, zoom)
}

export function viewportBounds(world: World): { left: number; top: number; right: number; bottom: number } {
  return viewportWorldBounds(world.player.x, world.player.y, world.viewW, world.viewH, world.camScale)
}

export function enemyBeamEndpoint(world: World, x: number, y: number, angle: number): { x: number; y: number } {
  const bounds = viewportBounds(world)
  const dx = Math.cos(angle)
  const dy = Math.sin(angle)
  const hit = rayRectExit(x, y, dx, dy, bounds.left, bounds.top, bounds.right, bounds.bottom)
  if (hit && hit.t > 8) return { x: hit.x, y: hit.y }
  const fallback = Math.hypot(world.viewW, world.viewH) / Math.max(0.05, world.camScale) + 80
  return { x: x + dx * fallback, y: y + dy * fallback }
}

export function createWorld(cfg: RunConfig): World {
  const ship = SHIPS[cfg.shipId]
  const derived = computeDerived({
    shipId: cfg.shipId,
    hangar: cfg.hangar,
    passives: {},
    passivePower: {},
    weapons: [],
  })
  const starter: WeaponInst = { id: ship.starter, level: 1, evolved: false, cd: 0.2, dmgMul: 1 }
  const levelId = cfg.levelId ?? defaultLevelForSector(cfg.sectorId)
  const level = LEVELS[levelId]
  const viewW = cfg.viewW ?? 390
  const viewH = cfg.viewH ?? 844
  const zoom = cfg.zoom ?? 'normal'
  const world: World = {
    seed: cfg.seed ?? ((Math.random() * 1e9) | 0),
    time: 0,
    sectorId: level.sectorId,
    levelId,
    shipId: cfg.shipId,
    viewW,
    viewH,
    camScale: cameraScale(viewW, viewH, zoom),
    zoom,
    modifiers: [...cfg.modifiers],
    hangar: { ...cfg.hangar },
    player: {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      hp: derived.maxHp,
      maxHp: derived.maxHp,
      shield: derived.maxShield,
      maxShield: derived.maxShield,
      radius: 14,
      speed: derived.speed,
      armor: derived.armor,
      damageMul: derived.damageMul,
      fireMul: derived.fireMul,
      crit: derived.crit,
      critMul: derived.critMul,
      magnet: derived.magnet,
      xpMul: derived.xpMul,
      skillCdMax: derived.skillCdMax,
      skillCd: 0,
      skillBuf: 0,
      dashTime: 0,
      iframe: 1.2,
      aim: -Math.PI / 2,
      facing: -Math.PI / 2,
      hitFlash: 0,
      level: 1,
      xp: 0,
      xpToNext: xpForLevel(1),
      weapons: [starter],
      passives: {},
      passivePower: {},
      trail: [],
    },
    enemies: [],
    projectiles: [],
    pickups: [],
    particles: [],
    numbers: [],
    telegraphs: [],
    hazards: [],
    beams: [],
    orbiters: [],
    mines: [],
    events: [],
    nextId: 1,
    spawnAcc: 0,
    kills: 0,
    shardsEarned: 0,
    rerolls: 1 + rank(cfg.hangar, 'reroll'),
    banishes: rank(cfg.hangar, 'banish'),
    skips: 99,
    banished: [],
    draft: [],
    draftNonce: 0,
    paused: false,
    over: false,
    victory: false,
    bossAlive: false,
    bossesSpawned: [],
    warning: '',
    warningTime: 0,
    shake: 0,
    hitVignette: 0,
    hitKind: 'none',
    hitstop: 0,
    combo: 0,
    comboTime: 0,
    endlessCycle: 0,
    skillActive: 0,
    slowMo: 0,
  }
  refreshPlayerStats(world.player, world.shipId, world.hangar)
  world.player.hp = world.player.maxHp
  world.player.shield = world.player.maxShield
  for (let i = 0; i < 8; i++) spawnEnemy(world, 'swarmer', false)
  return world
}

function spawnPos(world: World, rng: Rng, pad = 420): { x: number; y: number } {
  const a = rng.range(0, Math.PI * 2)
  const r = pad + rng.range(0, 80)
  return { x: world.player.x + Math.cos(a) * r, y: world.player.y + Math.sin(a) * r }
}

function enemyTemplate(kind: EnemyKind, elite: boolean, t: number, levelId: LevelId) {
  const level = LEVELS[levelId]
  const scale = (1 + t / 180) * level.hpMul
  const table = {
    swarmer: { hp: 14, speed: 92, radius: 10, damage: 8, xp: 2, color: '#ff4ad2' },
    needle: { hp: 28, speed: 58, radius: 13, damage: 10, xp: 4, color: '#ff9ae6' },
    mortar: { hp: 70, speed: 42, radius: 18, damage: 16, xp: 7, color: '#ffb020' },
    interceptor: { hp: 36, speed: 70, radius: 13, damage: 14, xp: 5, color: '#ff6b4a' },
    sniper: { hp: 54, speed: 48, radius: 14, damage: 18, xp: 8, color: '#ffe08a' },
  }[kind]
  const eliteMul = elite ? 2.3 : 1
  return {
    hp: table.hp * scale * eliteMul,
    speed: table.speed * (elite ? 1.12 : 1) * (1 + (level.tier - 1) * 0.04),
    radius: table.radius * (elite ? 1.25 : 1),
    damage: table.damage * (elite ? 1.25 : 1) * level.damageMul,
    xp: table.xp * (elite ? 3 : 1),
    color: elite ? '#ffffff' : table.color,
  }
}

export function spawnEnemy(world: World, kind: EnemyKind, elite: boolean): Enemy | null {
  if (world.enemies.length >= MAX_ENEMIES) return null
  const rng = rngOf(world)
  const pos = spawnPos(world, rng)
  const t = enemyTemplate(kind, elite, world.time, world.levelId)
  const shielded = elite && world.modifiers.includes('shielded')
  const enemy: Enemy = {
    id: nid(world),
    kind,
    boss: false,
    elite,
    x: pos.x,
    y: pos.y,
    vx: 0,
    vy: 0,
    hp: t.hp,
    maxHp: t.hp,
    shield: shielded ? t.hp * 0.45 : 0,
    radius: t.radius,
    speed: t.speed,
    damage: t.damage,
    xp: t.xp,
    color: t.color,
    flash: 0,
    stun: 0,
    slow: 1,
    state: 'seek',
    timer: rng.range(0.2, 1.1),
    angle: 0,
    phase: 1,
    aux: 0,
  }
  world.enemies.push(enemy)
  return enemy
}

export function spawnBoss(world: World, id: BossId): Enemy {
  const aggro = bossAggro(world.modifiers)
  const level = LEVELS[world.levelId]
  const hp =
    (id === 'monolith' ? 1650 : 1480) *
    level.hpMul *
    (1 + world.endlessCycle * 0.35) *
    (world.modifiers.includes('enraged') ? 1.18 : 1)
  const pos = spawnPos(world, rngOf(world), 380)
  const boss: Enemy = {
    id: nid(world),
    kind: id,
    boss: true,
    elite: true,
    x: pos.x,
    y: pos.y,
    vx: 0,
    vy: 0,
    hp,
    maxHp: hp,
    shield: world.modifiers.includes('shielded') ? hp * 0.12 : 0,
    radius: id === 'monolith' ? 46 : 38,
    speed: (id === 'monolith' ? 46 : 62) * aggro,
    damage: 22 * aggro * level.damageMul,
    xp: 80,
    color: id === 'monolith' ? '#ff6b4a' : '#c8b6ff',
    flash: 0,
    stun: 0,
    slow: 1,
    state: 'intro',
    timer: 1.4,
    angle: 0,
    phase: 1,
    aux: 0,
  }
  world.enemies.push(boss)
  world.bossAlive = true
  world.bossesSpawned.push(id)
  world.warning = `${BOSS_NAMES[id]} INBOUND`
  world.warningTime = 3.2
  world.events.push({ type: 'boss' })
  return boss
}

function addParticle(world: World, x: number, y: number, color: string, n: number, speed: number, kind: World['particles'][0]['kind'] = 'spark'): void {
  const rng = rngOf(world)
  for (let i = 0; i < n; i++) {
    if (world.particles.length >= MAX_PARTICLES) break
    const a = rng.range(0, Math.PI * 2)
    const s = rng.range(speed * 0.3, speed)
    world.particles.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: rng.range(0.25, 0.55),
      maxLife: 0.55,
      size: rng.range(1.5, 3.4),
      color,
      kind,
    })
  }
}

function addRing(world: World, x: number, y: number, color: string, size: number): void {
  if (world.particles.length >= MAX_PARTICLES) return
  world.particles.push({ x, y, vx: 0, vy: 0, life: 0.35, maxLife: 0.35, size, color, kind: 'ring' })
}

function addProj(world: World, p: Omit<Projectile, 'id' | 'hit'>): void {
  if (world.projectiles.length >= MAX_PROJ) return
  world.projectiles.push({ ...p, id: nid(world), hit: [] })
}

function nearestEnemy(world: World, x: number, y: number, maxR = 9999): Enemy | null {
  let best: Enemy | null = null
  let bestD = maxR
  for (const e of world.enemies) {
    const d = dist(x, y, e.x, e.y)
    if (d < bestD) {
      bestD = d
      best = e
    }
  }
  return best
}

function rollDamage(world: World, base: number): { dmg: number; crit: boolean } {
  const rng = rngOf(world)
  const crit = rng.chance(world.player.crit)
  const dmg = base * world.player.damageMul * (crit ? world.player.critMul : 1)
  return { dmg, crit }
}

export function hurtEnemy(world: World, enemy: Enemy, amount: number, crit: boolean, kx = 0, ky = 0): void {
  if (enemy.hp <= 0) return
  let left = amount
  if (enemy.shield > 0) {
    const soak = Math.min(enemy.shield, left)
    enemy.shield -= soak
    left -= soak
  }
  enemy.hp -= left
  enemy.flash = 0.08
  enemy.x += kx
  enemy.y += ky
  if (world.numbers.length < 36) {
    world.numbers.push({
      x: enemy.x,
      y: enemy.y - enemy.radius,
      value: Math.round(amount),
      life: 0.55,
      crit,
      color: crit ? '#ffe08a' : '#ffffff',
    })
  }
  if (enemy.hp <= 0) killEnemy(world, enemy)
}

function killEnemy(world: World, enemy: Enemy): void {
  enemy.hp = 0
  world.kills += 1
  world.combo += 1
  world.comboTime = 1.6
  world.events.push({ type: 'pop', x: enemy.x, y: enemy.y })
  addParticle(world, enemy.x, enemy.y, enemy.color, enemy.boss ? 28 : 10, enemy.boss ? 220 : 140)
  addRing(world, enemy.x, enemy.y, enemy.color, enemy.boss ? 70 : 22)
  const shards = enemy.boss ? 18 : enemy.elite ? 4 : enemy.kind === 'mortar' || enemy.kind === 'sniper' ? 2 : 1
  for (let i = 0; i < shards; i++) {
    if (world.pickups.length >= MAX_PICKUPS) break
    const a = (i / shards) * Math.PI * 2
    world.pickups.push({
      id: nid(world),
      x: enemy.x + Math.cos(a) * 8,
      y: enemy.y + Math.sin(a) * 8,
      vx: Math.cos(a) * 40,
      vy: Math.sin(a) * 40,
      value: enemy.boss ? 8 : enemy.xp,
      magnet: false,
      life: 18,
    })
  }
  if (world.modifiers.includes('volatile') && !enemy.boss) {
    world.hazards.push({
      x: enemy.x,
      y: enemy.y,
      r: 8,
      maxR: 46,
      damage: 16,
      life: 0.38,
      friendly: false,
      color: '#ff6b4a',
    })
    world.events.push({ type: 'explode', x: enemy.x, y: enemy.y })
  }
  if (enemy.boss) {
    world.bossAlive = world.enemies.some((e) => e.boss && e.hp > 0 && e.id !== enemy.id)
    world.shardsEarned += 40
    if (!world.bossAlive) maybeFinishSector(world)
  }
}

function maybeFinishSector(world: World): void {
  if (world.levelId === 'endless' || world.sectorId === 'endless') return
  const level = LEVELS[world.levelId]
  if (world.bossesSpawned.length >= level.bosses.length && !world.bossAlive) {
    world.victory = true
    world.over = true
    world.events.push({ type: 'win' })
    settleShards(world)
  }
}

function settleShards(world: World): void {
  const salvage = 1 + rank(world.hangar, 'salvage') * 0.08
  const raw = 8 + world.kills * 0.18 + world.time * 0.12 + (world.victory ? 28 : 0) + world.shardsEarned
  world.shardsEarned = Math.floor(raw * modifierShardMul(world.modifiers) * salvage * LEVELS[world.levelId].shardMul)
}

export function hurtPlayer(world: World, amount: number): void {
  const p = world.player
  if (p.iframe > 0 || p.dashTime > 0 || world.over) return
  let left = amount * (1 - p.armor)
  let shieldHit = false
  if (p.shield > 0) {
    const soak = Math.min(p.shield, left)
    if (soak > 0) shieldHit = true
    p.shield -= soak
    left -= soak
  }
  const hullHit = left > 0
  if (hullHit) p.hp -= left
  p.iframe = 0.7
  p.hitFlash = hullHit ? 0.38 : 0.26
  world.hitKind = hullHit ? 'hull' : 'shield'
  world.hitVignette = hullHit ? 0.86 : 0.58
  world.shake = Math.max(world.shake, hullHit ? 26 : 16)
  world.events.push({ type: hullHit ? 'hitHull' : shieldHit ? 'hitShield' : 'hit' })
  if (p.hp <= 0) {
    p.hp = 0
    world.over = true
    world.victory = false
    world.events.push({ type: 'lose' })
    settleShards(world)
  }
}

function fireWeapons(world: World, dt: number): void {
  const p = world.player
  const extra = computeDerived({
    shipId: world.shipId,
    hangar: world.hangar,
    passives: p.passives,
    passivePower: p.passivePower,
    weapons: p.weapons,
  }).extraProjectiles
  syncOrbiters(world)
  for (const w of p.weapons) {
    w.cd -= dt * p.fireMul
    if (w.cd > 0) continue
    fireWeapon(world, w, extra)
  }
  tickOrbiters(world, dt)
  tickMines(world, dt)
  tickBeam(world, dt)
}

function fireWeapon(world: World, w: WeaponInst, extra: number): void {
  const p = world.player
  const lv = w.level
  const evo = w.evolved
  const aim = p.aim
  const dmgBase = (n: number) => rollDamage(world, n * (w.dmgMul ?? 1))

  if (w.id === 'pulse') {
    const shots = (world.shipId === 'valkyrie' ? 2 : 1) + Math.floor((lv - 1) / 2) + extra + (evo ? 2 : 0)
    for (let i = 0; i < shots; i++) {
      const spread = (i - (shots - 1) / 2) * (evo ? 0.08 : 0.12)
      const a = aim + spread
      const { dmg } = dmgBase(7 + lv * 1.6)
      addProj(world, {
        x: p.x,
        y: p.y,
        vx: Math.cos(a) * (evo ? 620 : 540),
        vy: Math.sin(a) * (evo ? 620 : 540),
        r: evo ? 4.2 : 3.4,
        damage: dmg,
        life: 0.85,
        pierce: evo ? 2 : lv >= 4 ? 1 : 0,
        friendly: true,
        homing: 0,
        explode: 0,
        color: WEAPONS.pulse.color,
        kind: 'bolt',
        angle: a,
      })
    }
    w.cd = evo ? 0.09 : 0.18 - lv * 0.012
    world.events.push({ type: 'fire' })
  } else if (w.id === 'missiles') {
    const n = 1 + Math.floor(lv / 2) + extra + (evo ? 2 : 0)
    for (let i = 0; i < n; i++) {
      const a = aim + (i - (n - 1) / 2) * 0.3
      const { dmg } = dmgBase(11 + lv * 2.2)
      addProj(world, {
        x: p.x,
        y: p.y,
        vx: Math.cos(a) * 180,
        vy: Math.sin(a) * 180,
        r: 5,
        damage: dmg,
        life: 2.2,
        pierce: 0,
        friendly: true,
        homing: evo ? 7.5 : 4.6,
        explode: evo ? 28 : 0,
        color: WEAPONS.missiles.color,
        kind: 'missile',
        angle: a,
      })
    }
    w.cd = evo ? 0.42 : 0.72 - lv * 0.04
    world.events.push({ type: 'fire' })
  } else if (w.id === 'arc') {
    const jumps = 2 + lv + (evo ? 3 : 0)
    let srcX = p.x
    let srcY = p.y
    const hit = new Set<number>()
    for (let j = 0; j < jumps; j++) {
      let best: Enemy | null = null
      let bestD = evo ? 210 : 160
      for (const e of world.enemies) {
        if (e.hp <= 0 || hit.has(e.id)) continue
        const d = dist(srcX, srcY, e.x, e.y)
        if (d < bestD) {
          bestD = d
          best = e
        }
      }
      if (!best) break
      hit.add(best.id)
      const { dmg, crit } = dmgBase(10 + lv * 2.4)
      hurtEnemy(world, best, dmg, crit)
      addParticle(world, best.x, best.y, WEAPONS.arc.color, 4, 80)
      world.telegraphs.push({
        kind: 'line',
        x: srcX,
        y: srcY,
        x2: best.x,
        y2: best.y,
        r: 0,
        life: 0.08,
        maxLife: 0.08,
        width: evo ? 3.5 : 2.2,
        color: WEAPONS.arc.color,
        owner: -1,
      })
      srcX = best.x
      srcY = best.y
    }
    w.cd = evo ? 0.32 : 0.58 - lv * 0.03
    world.events.push({ type: 'fire' })
  } else if (w.id === 'blades') {
    syncOrbiters(world)
    w.cd = 0.35
  } else if (w.id === 'rail') {
    const { dmg } = dmgBase(22 + lv * 5)
    addProj(world, {
      x: p.x,
      y: p.y,
      vx: Math.cos(aim) * 780,
      vy: Math.sin(aim) * 780,
      r: evo ? 7 : 5,
      damage: dmg,
      life: 0.7,
      pierce: 4 + lv + (evo ? 4 : 0),
      friendly: true,
      homing: 0,
      explode: 0,
      color: WEAPONS.rail.color,
      kind: 'rail',
      angle: aim,
    })
    w.cd = evo ? 0.48 : 0.95 - lv * 0.05
    world.events.push({ type: 'fire' })
  } else if (w.id === 'nova') {
    const { dmg } = dmgBase(12 + lv * 3)
    world.hazards.push({
      x: p.x,
      y: p.y,
      r: 12,
      maxR: 70 + lv * 10 + (evo ? 36 : 0),
      damage: dmg,
      life: 0.32,
      friendly: true,
      color: WEAPONS.nova.color,
    })
    if (evo) {
      for (const e of world.enemies) {
        if (dist(p.x, p.y, e.x, e.y) < 160) {
          const n = norm(p.x - e.x, p.y - e.y)
          e.x += n.x * 18
          e.y += n.y * 18
        }
      }
    }
    w.cd = evo ? 1.35 : 2.15 - lv * 0.12
    world.events.push({ type: 'explode', x: p.x, y: p.y })
  } else if (w.id === 'flak') {
    const target = nearestEnemy(world, p.x, p.y, 340)
    const a = target ? ang(target.x - p.x, target.y - p.y) : aim
    const n = 1 + extra + (evo ? 1 : 0)
    for (let i = 0; i < n; i++) {
      const { dmg } = dmgBase(9 + lv * 2)
      addProj(world, {
        x: p.x,
        y: p.y,
        vx: Math.cos(a + (i - (n - 1) / 2) * 0.1) * 380,
        vy: Math.sin(a + (i - (n - 1) / 2) * 0.1) * 380,
        r: 5,
        damage: dmg,
        life: 1.1,
        pierce: 0,
        friendly: true,
        homing: 0,
        explode: 26 + lv * 3 + (evo ? 12 : 0),
        color: WEAPONS.flak.color,
        kind: 'flak',
        angle: a,
      })
    }
    w.cd = evo ? 0.28 : 0.5 - lv * 0.03
    world.events.push({ type: 'fire' })
  } else if (w.id === 'scatter') {
    const n = 5 + lv + extra + (evo ? 3 : 0)
    for (let i = 0; i < n; i++) {
      const a = aim + (i - (n - 1) / 2) * (evo ? 0.09 : 0.12)
      const { dmg } = dmgBase(6 + lv * 1.3)
      addProj(world, {
        x: p.x,
        y: p.y,
        vx: Math.cos(a) * 460,
        vy: Math.sin(a) * 460,
        r: 3.2,
        damage: dmg,
        life: 0.42,
        pierce: evo ? 1 : 0,
        friendly: true,
        homing: 0,
        explode: 0,
        color: WEAPONS.scatter.color,
        kind: 'pellet',
        angle: a,
      })
    }
    w.cd = evo ? 0.38 : 0.62 - lv * 0.03
    world.events.push({ type: 'fire' })
  } else if (w.id === 'beam') {
    w.cd = 0.08
  } else if (w.id === 'drones') {
    syncOrbiters(world)
    w.cd = 0.4
  } else if (w.id === 'mines') {
    const mine: Mine = {
      id: nid(world),
      x: p.x,
      y: p.y,
      r: evo ? 16 : 12,
      damage: (16 + lv * 4) * world.player.damageMul * (w.dmgMul ?? 1),
      life: 8,
      arm: 0.35,
    }
    world.mines.push(mine)
    w.cd = evo ? 0.7 : 1.15 - lv * 0.08
  }
}

function tickBeam(world: World, dt: number): void {
  const beam = world.player.weapons.find((w) => w.id === 'beam')
  if (!beam) return
  const p = world.player
  const range = beam.evolved ? 260 : 170 + beam.level * 12
  const width = beam.evolved ? 16 : 10
  const { dmg, crit } = rollDamage(world, (5 + beam.level * 1.4) * dt * 12 * (beam.dmgMul ?? 1))
  for (const e of world.enemies) {
    if (e.hp <= 0) continue
    const d = pointSegDist(e.x, e.y, p.x, p.y, p.x + Math.cos(p.aim) * range, p.y + Math.sin(p.aim) * range)
    if (d < e.radius + width) hurtEnemy(world, e, dmg, crit)
  }
  if (beam.evolved) {
    for (const side of [-0.45, 0.45]) {
      const a = p.aim + side
      for (const e of world.enemies) {
        if (e.hp <= 0) continue
        const d = pointSegDist(e.x, e.y, p.x, p.y, p.x + Math.cos(a) * range * 0.7, p.y + Math.sin(a) * range * 0.7)
        if (d < e.radius + 8) hurtEnemy(world, e, dmg * 0.55, crit)
      }
    }
  }
}

function syncOrbiters(world: World): void {
  const blades = world.player.weapons.find((w) => w.id === 'blades')
  const drones = world.player.weapons.find((w) => w.id === 'drones')
  syncOrbiterKind(
    world,
    'blade',
    blades ? 2 + Math.floor(blades.level / 2) + (blades.evolved ? 2 : 0) : 0,
    blades ? (blades.evolved ? 62 : 46 + blades.level * 2) : 0,
    blades ? (8 + blades.level * 2) * (blades.evolved ? 1.45 : 1) * (blades.dmgMul ?? 1) : 0,
    0,
  )
  syncOrbiterKind(
    world,
    'drone',
    drones ? 1 + Math.floor(drones.level / 2) + (drones.evolved ? 2 : 0) : 0,
    54,
    drones ? (6 + drones.level * 1.5) * (drones.dmgMul ?? 1) : 0,
    0.4,
  )
}

function syncOrbiterKind(
  world: World,
  kind: 'blade' | 'drone',
  count: number,
  dist: number,
  damage: number,
  phase: number,
): void {
  const existing = world.orbiters.filter((o) => o.kind === kind)
  if (count <= 0) {
    if (existing.length > 0) world.orbiters = world.orbiters.filter((o) => o.kind !== kind)
    return
  }
  for (const o of existing) {
    o.dist = dist
    o.damage = damage
  }
  if (existing.length === count) return
  const spin = existing[0]?.angle ?? phase
  world.orbiters = world.orbiters.filter((o) => o.kind !== kind)
  for (let i = 0; i < count; i++) {
    const prev = existing[i]
    world.orbiters.push({
      kind,
      angle: spin + (i / count) * Math.PI * 2,
      dist,
      damage,
      tick: prev?.tick ?? (kind === 'drone' ? i * 0.1 : 0),
    })
  }
}

function tickOrbiters(world: World, dt: number): void {
  const p = world.player
  const blades = world.player.weapons.find((w) => w.id === 'blades')
  const drones = world.player.weapons.find((w) => w.id === 'drones')
  for (const o of world.orbiters) {
    o.angle += dt * (o.kind === 'blade' ? (blades?.evolved ? 5.2 : 3.6) : 2.2)
    o.tick -= dt
    const x = p.x + Math.cos(o.angle) * o.dist
    const y = p.y + Math.sin(o.angle) * o.dist
    if (o.kind === 'blade' && blades) {
      for (const e of world.enemies) {
        if (e.hp <= 0) continue
        if (circlesHit(x, y, blades.evolved ? 16 : 12, e.x, e.y, e.radius) && o.tick <= 0) {
          const { dmg, crit } = rollDamage(world, o.damage)
          hurtEnemy(world, e, dmg, crit)
        }
      }
      if (o.tick <= 0) o.tick = 0.18
    }
    if (o.kind === 'drone' && drones && o.tick <= 0) {
      const target = nearestEnemy(world, x, y, 260)
      if (target) {
        const a = ang(target.x - x, target.y - y)
        const { dmg } = rollDamage(world, o.damage * (drones.evolved ? 1.3 : 1))
        addProj(world, {
          x,
          y,
          vx: Math.cos(a) * 420,
          vy: Math.sin(a) * 420,
          r: 3,
          damage: dmg,
          life: 0.7,
          pierce: 0,
          friendly: true,
          homing: drones.evolved ? 3 : 0,
          explode: 0,
          color: WEAPONS.drones.color,
          kind: 'bolt',
          angle: a,
        })
      }
      o.tick = drones.evolved ? 0.28 : 0.42
    }
  }
}

function tickMines(world: World, dt: number): void {
  const minesW = world.player.weapons.find((w) => w.id === 'mines')
  for (const m of world.mines) {
    m.life -= dt
    m.arm -= dt
    if (m.arm > 0) continue
    for (const e of world.enemies) {
      if (e.hp <= 0) continue
      if (circlesHit(m.x, m.y, m.r + 10, e.x, e.y, e.radius)) {
        world.hazards.push({
          x: m.x,
          y: m.y,
          r: 8,
          maxR: minesW?.evolved ? 78 : 52,
          damage: m.damage,
          life: 0.28,
          friendly: true,
          color: WEAPONS.mines.color,
        })
        if (minesW?.evolved) {
          for (const other of world.enemies) {
            if (dist(m.x, m.y, other.x, other.y) < 90) {
              const n = norm(m.x - other.x, m.y - other.y)
              other.x += n.x * 22
              other.y += n.y * 22
            }
          }
        }
        m.life = 0
        world.events.push({ type: 'explode', x: m.x, y: m.y })
        break
      }
    }
  }
  world.mines = world.mines.filter((m) => m.life > 0)
}

function trySkill(world: World): void {
  const p = world.player
  if (p.skillBuf <= 0) return
  if (p.skillCd > 0) return
  p.skillBuf = 0
  p.skillCd = p.skillCdMax
  world.events.push({ type: 'dash' })
  if (world.shipId === 'valkyrie') {
    const dir = norm(Math.cos(p.facing), Math.sin(p.facing))
    const fallback = dir.x === 0 && dir.y === 0 ? { x: Math.cos(p.aim), y: Math.sin(p.aim) } : dir
    p.dashTime = 0.18
    p.iframe = 0.28
    p.vx = fallback.x * 780
    p.vy = fallback.y * 780
    world.skillActive = 0.18
    for (const e of world.enemies) {
      if (pointSegDist(e.x, e.y, p.x, p.y, p.x + fallback.x * 120, p.y + fallback.y * 120) < e.radius + 16) {
        const { dmg, crit } = rollDamage(world, 22)
        hurtEnemy(world, e, dmg, crit)
      }
    }
  } else if (world.shipId === 'aegis') {
    world.hazards.push({
      x: p.x,
      y: p.y,
      r: 10,
      maxR: 150,
      damage: 28 * p.damageMul,
      life: 0.35,
      friendly: true,
      color: '#7dd3fc',
    })
    for (const e of world.enemies) {
      if (dist(p.x, p.y, e.x, e.y) < 160) e.stun = Math.max(e.stun, 1.15)
    }
    world.skillActive = 0.35
    world.shake = Math.max(world.shake, 8)
  } else {
    world.slowMo = 2.6
    world.skillActive = 2.6
    addRing(world, p.x, p.y, '#ff3cc8', 90)
  }
}

function tickPlayer(world: World, input: FrameInput, dt: number): void {
  const p = world.player
  p.skillCd = Math.max(0, p.skillCd - dt)
  p.iframe = Math.max(0, p.iframe - dt)
  p.hitFlash = Math.max(0, p.hitFlash - dt)
  p.dashTime = Math.max(0, p.dashTime - dt)
  p.skillBuf = Math.max(0, p.skillBuf - dt)
  if (input.skill) p.skillBuf = 0.16

  const move = norm(input.moveX, input.moveY)
  if (move.x !== 0 || move.y !== 0) p.facing = ang(move.x, move.y)
  trySkill(world)

  if (p.dashTime <= 0) {
    const targetVx = move.x * p.speed
    const targetVy = move.y * p.speed
    p.vx += (targetVx - p.vx) * Math.min(1, dt * 14)
    p.vy += (targetVy - p.vy) * Math.min(1, dt * 14)
  }
  p.x += p.vx * dt
  p.y += p.vy * dt

  if (input.aiming && (input.aimX !== 0 || input.aimY !== 0)) {
    p.aim = ang(input.aimX, input.aimY)
  } else {
    const t = nearestEnemy(world, p.x, p.y, 520)
    if (t) p.aim = ang(t.x - p.x, t.y - p.y)
    else if (move.x !== 0 || move.y !== 0) p.aim = p.facing
  }

  p.trail.push({ x: p.x, y: p.y })
  if (p.trail.length > 14) p.trail.shift()

  if (p.maxShield > 0 && p.shield < p.maxShield && p.iframe <= 0) {
    p.shield = Math.min(p.maxShield, p.shield + dt * 4)
  }
}

function telegraphLife(world: World, base: number): number {
  return base * telegraphScale(world.modifiers)
}

function tickEnemy(world: World, e: Enemy, dt: number): void {
  if (e.hp <= 0) return
  e.flash = Math.max(0, e.flash - dt)
  e.stun = Math.max(0, e.stun - dt)
  if (e.shield > 0 && e.elite) e.shield = Math.min(e.maxHp * 0.45, e.shield + dt * 3)
  const slow = world.slowMo > 0 ? 0.38 : 1
  e.slow = slow
  if (e.stun > 0) return
  if (e.boss) {
    tickBoss(world, e, dt * slow)
    return
  }
  const p = world.player
  const toP = norm(p.x - e.x, p.y - e.y)
  e.timer -= dt * slow

  if (e.kind === 'swarmer') {
    e.vx = toP.x * e.speed
    e.vy = toP.y * e.speed
  } else if (e.kind === 'needle') {
    const d = dist(e.x, e.y, p.x, p.y)
    if (d > 210) {
      e.vx = toP.x * e.speed
      e.vy = toP.y * e.speed
    } else {
      e.vx *= 0.9
      e.vy *= 0.9
      if (e.timer <= 0) {
        const base = ang(p.x - e.x, p.y - e.y)
        const fans = e.elite ? 5 : 3
        for (let i = 0; i < fans; i++) {
          const a = base + (i - (fans - 1) / 2) * 0.22
          addProj(world, {
            x: e.x,
            y: e.y,
            vx: Math.cos(a) * 210,
            vy: Math.sin(a) * 210,
            r: 4,
            damage: e.damage,
            life: 2.4,
            pierce: 0,
            friendly: false,
            homing: 0,
            explode: 0,
            color: ENEMY_PROJECTILE_COLORS.needle,
            kind: 'needle',
            angle: a,
          })
        }
        e.timer = e.elite ? 1.3 : 1.8
      }
    }
  } else if (e.kind === 'mortar') {
    e.vx = toP.x * e.speed * 0.7
    e.vy = toP.y * e.speed * 0.7
    if (e.state === 'seek' && e.timer <= 0) {
      e.state = 'aim'
      e.timer = telegraphLife(world, 0.95)
      e.aux = p.x
      e.angle = p.y
      world.telegraphs.push({
        kind: 'ring',
        x: p.x,
        y: p.y,
        x2: 0,
        y2: 0,
        r: 54,
        life: e.timer,
        maxLife: e.timer,
        width: 3,
        color: '#ffb020',
        owner: e.id,
      })
    } else if (e.state === 'aim' && e.timer <= 0) {
      world.hazards.push({
        x: e.aux,
        y: e.angle,
        r: 8,
        maxR: 58,
        damage: e.damage + 8,
        life: 0.3,
        friendly: false,
        color: '#ffb020',
      })
      e.state = 'seek'
      e.timer = 2.1
      world.events.push({ type: 'explode', x: e.aux, y: e.angle })
    }
  } else if (e.kind === 'interceptor') {
    if (e.state === 'seek') {
      e.vx = toP.x * e.speed
      e.vy = toP.y * e.speed
      if (e.timer <= 0 && dist(e.x, e.y, p.x, p.y) < 280) {
        e.state = 'tell'
        e.timer = telegraphLife(world, 0.55)
        e.angle = ang(p.x - e.x, p.y - e.y)
        world.telegraphs.push({
          kind: 'charge',
          x: e.x,
          y: e.y,
          x2: e.x + Math.cos(e.angle) * 220,
          y2: e.y + Math.sin(e.angle) * 220,
          r: 0,
          life: e.timer,
          maxLife: e.timer,
          width: 10,
          color: '#ff6b4a',
          owner: e.id,
        })
      }
    } else if (e.state === 'tell') {
      e.vx = 0
      e.vy = 0
      if (e.timer <= 0) {
        e.state = 'charge'
        e.timer = 0.38
        e.vx = Math.cos(e.angle) * 420
        e.vy = Math.sin(e.angle) * 420
      }
    } else if (e.state === 'charge') {
      if (e.timer <= 0) {
        e.state = 'seek'
        e.timer = 1.4
      }
    }
  } else if (e.kind === 'sniper') {
    const d = dist(e.x, e.y, p.x, p.y)
    if (d > 300) {
      e.vx = toP.x * e.speed
      e.vy = toP.y * e.speed
    } else {
      e.vx *= 0.85
      e.vy *= 0.85
    }
    if (e.state === 'seek' && e.timer <= 0 && d < 420) {
      e.state = 'tell'
      e.timer = telegraphLife(world, 0.85)
      e.angle = ang(p.x - e.x, p.y - e.y)
      const end = enemyBeamEndpoint(world, e.x, e.y, e.angle)
      world.telegraphs.push({
        kind: 'line',
        x: e.x,
        y: e.y,
        x2: end.x,
        y2: end.y,
        r: 0,
        life: e.timer,
        maxLife: e.timer,
        width: 3,
        color: '#ffb020',
        owner: e.id,
      })
    } else if (e.state === 'tell') {
      e.angle = ang(p.x - e.x, p.y - e.y)
      const tel = world.telegraphs.find((t) => t.owner === e.id)
      if (tel) {
        const end = enemyBeamEndpoint(world, e.x, e.y, e.angle)
        tel.x = e.x
        tel.y = e.y
        tel.x2 = end.x
        tel.y2 = end.y
        tel.color = e.timer < tel.maxLife * 0.35 ? HAZARD.crimson : HAZARD.orangeRed
      }
      if (e.timer <= 0) {
        addProj(world, {
          x: e.x,
          y: e.y,
          vx: Math.cos(e.angle) * 520,
          vy: Math.sin(e.angle) * 520,
          r: 5,
          damage: e.damage + 6,
          life: 1.3,
          pierce: 2,
          friendly: false,
          homing: 0,
          explode: 0,
          color: ENEMY_PROJECTILE_COLORS.snipe,
          kind: 'snipe',
          angle: e.angle,
        })
        e.state = 'seek'
        e.timer = 1.7
      }
    }
  }

  e.x += e.vx * dt * slow
  e.y += e.vy * dt * slow
}

function tickBoss(world: World, e: Enemy, dt: number): void {
  const p = world.player
  const aggro = bossAggro(world.modifiers)
  const hpRatio = e.hp / e.maxHp
  e.phase = hpRatio < 0.28 ? 3 : hpRatio < 0.55 ? 2 : 1
  e.timer -= dt
  const toP = norm(p.x - e.x, p.y - e.y)

  if (e.kind === 'monolith') {
    e.x += toP.x * e.speed * dt * 0.55
    e.y += toP.y * e.speed * dt * 0.55
    e.angle += dt * (0.7 + e.phase * 0.25) * aggro
    if (e.state === 'intro' && e.timer <= 0) {
      e.state = 'fight'
      e.timer = 0.4
    }
    if (e.state !== 'fight') return
    if (e.timer <= 0) {
      const pods = 2 + e.phase
      for (let i = 0; i < pods; i++) {
        const a = e.angle + (i / pods) * Math.PI * 2
        addProj(world, {
          x: e.x + Math.cos(a) * e.radius,
          y: e.y + Math.sin(a) * e.radius,
          vx: Math.cos(a) * 180 * aggro,
          vy: Math.sin(a) * 180 * aggro,
          r: 6,
          damage: e.damage * 0.7,
          life: 2.6,
          pierce: 0,
          friendly: false,
          homing: 0,
          explode: 0,
          color: ENEMY_PROJECTILE_COLORS.pod,
          kind: 'pod',
          angle: a,
        })
      }
      e.timer = (e.phase === 3 ? 0.55 : 0.9) / aggro
    }
    e.aux -= dt
    if (e.aux <= 0) {
      const life = telegraphLife(world, e.phase >= 2 ? 0.7 : 0.95)
      const a = ang(p.x - e.x, p.y - e.y)
      const end = enemyBeamEndpoint(world, e.x, e.y, a)
      world.telegraphs.push({
        kind: 'beam',
        x: e.x,
        y: e.y,
        x2: end.x,
        y2: end.y,
        r: 0,
        life,
        maxLife: life,
        width: e.phase >= 3 ? 28 : 18,
        color: '#ffb020',
        owner: e.id,
      })
      if (e.phase >= 3) {
        const endB = enemyBeamEndpoint(world, e.x, e.y, a + 0.7)
        world.telegraphs.push({
          kind: 'beam',
          x: e.x,
          y: e.y,
          x2: endB.x,
          y2: endB.y,
          r: 0,
          life,
          maxLife: life,
          width: 18,
          color: '#ffb020',
          owner: e.id,
        })
      }
      e.aux = (e.phase === 1 ? 3.4 : 2.3) / aggro
    }
    if (e.phase >= 2 && Math.floor(world.time * 2) !== Math.floor((world.time - dt) * 2) && world.enemies.length < MAX_ENEMIES - 4) {
      spawnEnemy(world, 'swarmer', false)
    }
  } else {
    const orbit = 0.9 + e.phase * 0.2
    e.angle += dt * orbit * aggro
    const desired = 210
    const dx = p.x + Math.cos(e.angle) * desired - e.x
    const dy = p.y + Math.sin(e.angle) * desired - e.y
    e.x += dx * dt * 1.4
    e.y += dy * dt * 1.4
    if (e.state === 'intro' && e.timer <= 0) {
      e.state = 'fight'
      e.timer = 0.2
    }
    if (e.state !== 'fight') return
    if (e.timer <= 0) {
      const arms = e.phase >= 2 ? 5 : 3
      for (let i = 0; i < arms; i++) {
        const a = e.angle * 2 + (i / arms) * Math.PI * 2
        addProj(world, {
          x: e.x,
          y: e.y,
          vx: Math.cos(a) * 150 * aggro,
          vy: Math.sin(a) * 150 * aggro,
          r: 5,
          damage: e.damage * 0.62,
          life: 3.2,
          pierce: 0,
          friendly: false,
          homing: e.phase >= 3 ? 1.4 : 0,
          explode: 0,
          color: ENEMY_PROJECTILE_COLORS.spiral,
          kind: 'spiral',
          angle: a,
        })
      }
      e.timer = (e.phase >= 2 ? 0.12 : 0.18) / aggro
    }
    if (e.phase >= 2) {
      e.aux -= dt
      if (e.aux <= 0) {
        const life = telegraphLife(world, 0.6)
        world.telegraphs.push({
          kind: 'ring',
          x: p.x,
          y: p.y,
          x2: 0,
          y2: 0,
          r: 70,
          life,
          maxLife: life,
          width: 3,
          color: HAZARD.magenta,
          owner: e.id,
        })
        e.aux = 2.4 / aggro
      }
    }
  }
}

function refreshBeamTelegraphs(world: World): void {
  for (const t of world.telegraphs) {
    if (t.kind !== 'beam' || t.owner <= 0 || t.life <= 0) continue
    const owner = world.enemies.find((e) => e.id === t.owner)
    if (!owner || owner.hp <= 0) continue
    const angle = ang(t.x2 - t.x, t.y2 - t.y)
    const end = enemyBeamEndpoint(world, owner.x, owner.y, angle)
    t.x = owner.x
    t.y = owner.y
    t.x2 = end.x
    t.y2 = end.y
  }
}

function spawnBeamShot(world: World, t: { x: number; y: number; x2: number; y2: number; width: number; owner: number }, damage: number): void {
  world.beams.push({
    x: t.x,
    y: t.y,
    x2: t.x2,
    y2: t.y2,
    width: t.width,
    life: 0.22,
    maxLife: 0.22,
    damage,
    color: HAZARD.crimson,
    owner: t.owner,
    hit: false,
  })
  addParticle(world, t.x, t.y, '#ffb020', 8, 90, 'flash')
}

function resolveBossTelegraphs(world: World): void {
  for (const t of world.telegraphs) {
    if (t.life > 0) continue
    if (t.kind === 'beam' && t.owner > 0) {
      const owner = world.enemies.find((e) => e.id === t.owner)
      if (!owner || owner.hp <= 0) continue
      const angle = ang(t.x2 - t.x, t.y2 - t.y)
      const end = enemyBeamEndpoint(world, owner.x, owner.y, angle)
      t.x = owner.x
      t.y = owner.y
      t.x2 = end.x
      t.y2 = end.y
      spawnBeamShot(world, t, owner.damage)
      if (pointSegDist(world.player.x, world.player.y, t.x, t.y, t.x2, t.y2) < world.player.radius + t.width * 0.5) {
        hurtPlayer(world, owner.damage)
        const shot = world.beams[world.beams.length - 1]
        if (shot) shot.hit = true
      }
    }
    if (t.kind === 'ring' && t.owner > 0) {
      const owner = world.enemies.find((e) => e.id === t.owner && e.boss)
      if (owner) {
        world.hazards.push({
          x: t.x,
          y: t.y,
          r: 8,
          maxR: t.r,
          damage: owner.damage,
          life: 0.28,
          friendly: false,
          color: t.color,
        })
      }
    }
  }
}

function tickProjectiles(world: World, dt: number): void {
  const slow = world.slowMo > 0 ? 0.4 : 1
  for (const pr of world.projectiles) {
    pr.life -= dt
    if (pr.homing > 0) {
      const target = pr.friendly ? nearestEnemy(world, pr.x, pr.y, 420) : null
      if (target) {
        const desired = ang(target.x - pr.x, target.y - pr.y)
        const cur = ang(pr.vx, pr.vy)
        let diff = desired - cur
        while (diff > Math.PI) diff -= Math.PI * 2
        while (diff < -Math.PI) diff += Math.PI * 2
        const next = cur + clamp(diff, -pr.homing * dt, pr.homing * dt)
        const spd = Math.hypot(pr.vx, pr.vy) + (pr.kind === 'missile' ? 220 * dt : 0)
        pr.vx = Math.cos(next) * Math.min(spd, 460)
        pr.vy = Math.sin(next) * Math.min(spd, 460)
        pr.angle = next
      } else if (!pr.friendly && pr.homing > 0) {
        const desired = ang(world.player.x - pr.x, world.player.y - pr.y)
        const cur = ang(pr.vx, pr.vy)
        let diff = desired - cur
        while (diff > Math.PI) diff -= Math.PI * 2
        while (diff < -Math.PI) diff += Math.PI * 2
        const next = cur + clamp(diff, -pr.homing * dt, pr.homing * dt)
        const spd = Math.hypot(pr.vx, pr.vy)
        pr.vx = Math.cos(next) * spd
        pr.vy = Math.sin(next) * spd
      }
    }
    const step = pr.friendly ? 1 : slow
    pr.x += pr.vx * dt * step
    pr.y += pr.vy * dt * step

    if (pr.friendly) {
      for (const e of world.enemies) {
        if (e.hp <= 0 || pr.hit.includes(e.id)) continue
        if (circlesHit(pr.x, pr.y, pr.r, e.x, e.y, e.radius)) {
          const crit = rngOf(world).chance(world.player.crit)
          hurtEnemy(world, e, pr.damage * (crit ? world.player.critMul : 1), crit, pr.vx * 0.01, pr.vy * 0.01)
          pr.hit.push(e.id)
          if (pr.explode > 0) {
            world.hazards.push({
              x: pr.x,
              y: pr.y,
              r: 6,
              maxR: pr.explode,
              damage: pr.damage * 0.7,
              life: 0.22,
              friendly: true,
              color: pr.color,
            })
            pr.life = 0
            break
          }
          if (pr.pierce <= 0) {
            pr.life = 0
            break
          }
          pr.pierce -= 1
        }
      }
    } else if (circlesHit(pr.x, pr.y, pr.r, world.player.x, world.player.y, world.player.radius)) {
      hurtPlayer(world, pr.damage)
      pr.life = 0
    }
  }
  world.projectiles = world.projectiles.filter((p) => p.life > 0)
}

function tickBeams(world: World, dt: number): void {
  for (const beam of world.beams) {
    beam.life -= dt
    const owner = world.enemies.find((e) => e.id === beam.owner)
    if (owner && owner.hp > 0) {
      const angle = ang(beam.x2 - beam.x, beam.y2 - beam.y)
      const end = enemyBeamEndpoint(world, owner.x, owner.y, angle)
      beam.x = owner.x
      beam.y = owner.y
      beam.x2 = end.x
      beam.y2 = end.y
    }
    if (!beam.hit && pointSegDist(world.player.x, world.player.y, beam.x, beam.y, beam.x2, beam.y2) < world.player.radius + beam.width * 0.5) {
      hurtPlayer(world, beam.damage)
      beam.hit = true
    }
  }
  world.beams = world.beams.filter((b) => b.life > 0)
}

function tickHazards(world: World, dt: number): void {
  for (const h of world.hazards) {
    h.life -= dt
    const t = 1 - Math.max(0, h.life) / 0.35
    h.r = h.maxR * clamp(t, 0.15, 1)
    if (h.damage <= 0) continue
    if (h.friendly) {
      for (const e of world.enemies) {
        if (e.hp <= 0) continue
        if (circlesHit(h.x, h.y, h.r, e.x, e.y, e.radius) && e.aux !== h.x + h.y) {
          hurtEnemy(world, e, h.damage * dt * 8, false)
        }
      }
    } else if (circlesHit(h.x, h.y, h.r, world.player.x, world.player.y, world.player.radius)) {
      hurtPlayer(world, h.damage)
      h.damage = 0
    }
  }
  world.hazards = world.hazards.filter((h) => h.life > 0)
}

function tickPickups(world: World, dt: number): void {
  const p = world.player
  for (const s of world.pickups) {
    s.life -= dt
    const d = dist(s.x, s.y, p.x, p.y)
    if (d < p.magnet) s.magnet = true
    if (s.magnet) {
      const n = norm(p.x - s.x, p.y - s.y)
      s.vx += n.x * 980 * dt
      s.vy += n.y * 980 * dt
    } else {
      s.vx *= 0.92
      s.vy *= 0.92
    }
    s.x += s.vx * dt
    s.y += s.vy * dt
    if (d < p.radius + 12) {
      gainXp(world, s.value)
      world.events.push({ type: 'xp', n: world.combo })
      s.life = 0
    }
  }
  world.pickups = world.pickups.filter((s) => s.life > 0)
}

export function gainXp(world: World, amount: number): void {
  if (world.over) return
  world.player.xp += amount * world.player.xpMul
  while (world.player.xp >= world.player.xpToNext) {
    world.player.xp -= world.player.xpToNext
    world.player.level += 1
    world.player.xpToNext = xpForLevel(world.player.level)
    world.draftNonce += 1
    world.draft = rollDraft(world, draftRng(world), 3)
    world.events.push({ type: 'level' })
    world.player.hp = Math.min(world.player.maxHp, world.player.hp + 6)
  }
}

export function chooseDraft(world: World, index: number): void {
  const opt = world.draft[index]
  if (!opt) return
  applyDraft(world, opt)
}

export function rerollDraft(world: World): boolean {
  if (world.rerolls <= 0 || world.draft.length === 0) return false
  const previous = world.draft.map((opt) => `${opt.kind}:${opt.id}`)
  world.rerolls -= 1
  world.draftNonce += 1
  world.nextId += 1
  world.draft = rollDraft(world, draftRng(world), 3, previous)
  return true
}

export function doSkipDraft(world: World): void {
  skipDraft(world)
}

export function doBanish(world: World, index: number): boolean {
  const opt = world.draft[index]
  if (!opt) return false
  if (!banishOption(world, opt)) return false
  world.draftNonce += 1
  world.draft = rollDraft(world, draftRng(world), 3)
  return true
}

function director(world: World, dt: number): void {
  const level = LEVELS[world.levelId]
  const hyper = world.modifiers.includes('hyperswarm')
  let rate = (1.15 + world.time * 0.018) * level.spawnMul
  if (world.sectorId === 'graveyard') rate += 0.25
  if (world.sectorId === 'gate') rate += 0.4
  if (world.sectorId === 'endless') rate += 0.2 + world.endlessCycle * 0.15
  if (hyper) rate *= 1.45
  if (world.bossAlive) rate *= 0.45
  world.spawnAcc += rate * dt
  while (world.spawnAcc >= 1) {
    world.spawnAcc -= 1
    const t = world.time
    const rng = rngOf(world)
    let kind: EnemyKind = 'swarmer'
    if (t > level.unlockNeedle && rng.chance(0.28)) kind = 'needle'
    if (t > level.unlockInterceptor && rng.chance(0.18)) kind = 'interceptor'
    if (t > level.unlockMortar && rng.chance(0.14)) kind = 'mortar'
    if (t > level.unlockSniper && rng.chance(0.12)) kind = 'sniper'
    if (world.sectorId === 'graveyard' && rng.chance(0.2)) kind = rng.pick(['needle', 'sniper', 'mortar'] as const)
    if (world.sectorId === 'gate' && rng.chance(0.22)) kind = rng.pick(['interceptor', 'sniper', 'mortar'] as const)
    const elite = t > 70 && rng.chance(0.08 + t / 2000 + level.eliteBonus)
    const pack = kind === 'swarmer' ? (hyper ? 4 : 2) : 1
    for (let i = 0; i < pack; i++) spawnEnemy(world, kind, elite && i === 0)
  }

  if (world.sectorId === 'endless') {
    const nextBossAt = 90 * (world.endlessCycle + 1)
    if (world.time >= nextBossAt - 6 && world.warningTime <= 0 && !world.bossAlive) {
      world.warning = 'OVERDRIVE SIGNATURE DETECTED'
      world.warningTime = 3
    }
    if (world.time >= nextBossAt && !world.bossAlive) {
      const id: BossId = world.endlessCycle % 2 === 0 ? 'monolith' : 'weaver'
      spawnBoss(world, id)
      world.endlessCycle += 1
    }
    return
  }

  for (let i = 0; i < level.bosses.length; i++) {
    const id = level.bosses[i] as BossId
    const at = level.bossTimes[i] as number
    if (world.time >= at - 7 && world.time < at && !world.bossesSpawned.includes(id) && world.warningTime <= 0) {
      world.warning = `${BOSS_NAMES[id]} APPROACHING`
      world.warningTime = 3
      world.events.push({ type: 'boss' })
    }
    if (world.time >= at && !world.bossesSpawned.includes(id)) spawnBoss(world, id)
  }
}

function tickFx(world: World, dt: number): void {
  for (const p of world.particles) {
    p.life -= dt
    p.x += p.vx * dt
    p.y += p.vy * dt
    p.vx *= 0.96
    p.vy *= 0.96
  }
  world.particles = world.particles.filter((p) => p.life > 0)
  for (const n of world.numbers) {
    n.life -= dt
    n.y -= 28 * dt
  }
  world.numbers = world.numbers.filter((n) => n.life > 0)
  refreshBeamTelegraphs(world)
  for (const t of world.telegraphs) t.life -= dt
  resolveBossTelegraphs(world)
  world.telegraphs = world.telegraphs.filter((t) => t.life > 0)
  world.shake = Math.max(0, world.shake - dt * 26)
  world.hitVignette = Math.max(0, world.hitVignette - dt * 1.15)
  if (world.hitVignette <= 0) world.hitKind = 'none'
  world.warningTime = Math.max(0, world.warningTime - dt)
  world.comboTime -= dt
  if (world.comboTime <= 0) world.combo = 0
  world.skillActive = Math.max(0, world.skillActive - dt)
  world.slowMo = Math.max(0, world.slowMo - dt)
}

function contactDamage(world: World): void {
  const p = world.player
  for (const e of world.enemies) {
    if (e.hp <= 0) continue
    if (circlesHit(p.x, p.y, p.radius, e.x, e.y, e.radius)) {
      hurtPlayer(world, e.damage * (e.boss ? 0.7 : 0.55))
      const n = norm(e.x - p.x, e.y - p.y)
      e.x += n.x * 10
      e.y += n.y * 10
    }
  }
}

export function stepWorld(world: World, input: FrameInput, dt: number): void {
  if (world.over || world.paused || world.draft.length > 0) {
    tickFx(world, dt * 0.35)
    return
  }
  if (world.hitstop > 0) {
    world.hitstop -= dt
    return
  }
  world.time += dt
  tickPlayer(world, input, dt)
  fireWeapons(world, dt)
  director(world, dt)
  for (const e of world.enemies) tickEnemy(world, e, dt)
  tickProjectiles(world, dt)
  tickBeams(world, dt)
  tickHazards(world, dt)
  contactDamage(world)
  tickPickups(world, dt)
  tickFx(world, dt)
  world.enemies = world.enemies.filter((e) => e.hp > 0)
  world.bossAlive = world.enemies.some((e) => e.boss)
}

export function livingBoss(world: World): Enemy | null {
  return world.enemies.find((e) => e.boss && e.hp > 0) ?? null
}

export function forceEnd(world: World, victory: boolean): void {
  if (world.over) return
  world.over = true
  world.victory = victory
  world.events.push({ type: victory ? 'win' : 'lose' })
  settleShards(world)
}
