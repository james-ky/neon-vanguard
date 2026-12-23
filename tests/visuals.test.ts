import { describe, expect, it } from 'vitest'
import renderSource from '../src/game/render.ts?raw'
import { WEAPON_IDS, WEAPONS } from '../src/game/content'
import type { FrameInput, WeaponId } from '../src/game/types'
import {
  COMBAT_DRAW_ORDER,
  ENEMY_PROJECTILE_COLORS,
  HAZARD,
  enemyProjectileShape,
  isCoolFriendlyColor,
  isHazardColor,
  isWarmCombatColor,
  playerProjectileIsElongated,
  xpCrystalStyle,
} from '../src/game/visuals'
import { createWorld, spawnBoss, spawnEnemy, stepWorld } from '../src/game/world'

const idle: FrameInput = { moveX: 0, moveY: 0, aimX: 0, aimY: 0, aiming: false, skill: false, pause: false }

function run() {
  return createWorld({
    shipId: 'valkyrie',
    sectorId: 'graveyard',
    modifiers: [],
    hangar: {},
    seed: 42,
  })
}

describe('combat visual contract', () => {
  it('reserves hazard colors for enemy threats and cool colors for player weapons', () => {
    expect(isHazardColor(HAZARD.crimson)).toBe(true)
    expect(isHazardColor(HAZARD.orangeRed)).toBe(true)
    expect(isHazardColor(HAZARD.magenta)).toBe(true)
    expect(isCoolFriendlyColor('#ff6b4a')).toBe(false)
    expect(isWarmCombatColor('#ffb020')).toBe(true)
    expect(isCoolFriendlyColor('#b8ff4a')).toBe(false)

    for (const id of WEAPON_IDS) {
      expect(isCoolFriendlyColor(WEAPONS[id].color), `${id} ${WEAPONS[id].color}`).toBe(true)
      expect(isHazardColor(WEAPONS[id].color), `${id} uses hazard color`).toBe(false)
    }

    for (const color of Object.values(ENEMY_PROJECTILE_COLORS)) {
      expect(isHazardColor(color)).toBe(true)
      expect(isCoolFriendlyColor(color)).toBe(false)
    }
  })

  it('gives enemy shots chunky hazard silhouettes and player shots elongated kinds', () => {
    expect(enemyProjectileShape('needle')).toBe('orb')
    expect(enemyProjectileShape('snipe')).toBe('diamond')
    expect(enemyProjectileShape('pod')).toBe('plasma')
    expect(enemyProjectileShape('spiral')).toBe('orb')
    for (const kind of ['bolt', 'missile', 'rail', 'flak', 'pellet']) {
      expect(playerProjectileIsElongated(kind)).toBe(true)
    }
    expect(playerProjectileIsElongated('snipe')).toBe(false)
  })

  it('draws XP as scaled faceted crystals with softer glow than combat shots', () => {
    const small = xpCrystalStyle(2)
    const mid = xpCrystalStyle(5)
    const large = xpCrystalStyle(8)
    expect(small.height).toBeLessThan(mid.height)
    expect(mid.height).toBeLessThan(large.height)
    expect(small.glow).toBeLessThan(8)
    expect(large.glow).toBeLessThan(8)
    expect(small.color).not.toBe(HAZARD.crimson)
    expect(large.color).not.toBe(HAZARD.orangeRed)
  })

  it('keeps XP under ships and draws enemy projectiles last', () => {
    expect(COMBAT_DRAW_ORDER).toEqual([
      'xpPickups',
      'enemies',
      'playerShip',
      'playerProjectiles',
      'enemyProjectiles',
    ])
    const src = renderSource
    const body = src.slice(src.indexOf('export function renderWorld'))
    const pickupAt = body.indexOf('drawXpCrystal(ctx, cam, pickup, viewW, viewH, reduced)')
    const enemyAt = body.indexOf('drawEnemy(ctx, cam, e, viewW, viewH, reduced)')
    const shipAt = body.indexOf('drawShip(ctx, cam, world, viewW, viewH, reduced)')
    const playerShotAt = body.indexOf('drawPlayerProjectile(ctx, cam, pr, viewW, viewH, reduced)')
    const enemyShotAt = body.indexOf('drawEnemyProjectile(ctx, cam, pr, viewW, viewH, world.time, reduced)')
    expect(pickupAt).toBeGreaterThan(0)
    expect(enemyAt).toBeGreaterThan(pickupAt)
    expect(shipAt).toBeGreaterThan(enemyAt)
    expect(playerShotAt).toBeGreaterThan(shipAt)
    expect(enemyShotAt).toBeGreaterThan(playerShotAt)
    expect(src.includes('4.4 * cam.scale')).toBe(false)
    expect(src.includes("pr.kind === 'rail' || pr.kind === 'snipe'")).toBe(false)
  })

  it('fires every player weapon in cool friendly colors', () => {
    const world = run()
    world.enemies = []
    world.player.iframe = 99
    const prey = spawnEnemy(world, 'swarmer', false)
    expect(prey).toBeTruthy()
    if (!prey) return
    prey.x = world.player.x + 70
    prey.y = world.player.y
    prey.hp = 9999
    prey.maxHp = 9999
    prey.speed = 0

    const ids: WeaponId[] = ['pulse', 'missiles', 'rail', 'flak', 'scatter', 'drones']
    world.player.weapons = ids.map((id) => ({ id, level: 3, evolved: false, cd: 0, dmgMul: 1 }))

    for (let i = 0; i < 90; i++) stepWorld(world, idle, 1 / 60)

    const friendly = world.projectiles.filter((pr) => pr.friendly)
    expect(friendly.length).toBeGreaterThan(0)
    for (const pr of friendly) {
      expect(isCoolFriendlyColor(pr.color), `${pr.kind} ${pr.color}`).toBe(true)
      expect(playerProjectileIsElongated(pr.kind)).toBe(true)
    }
  })

  it('paints enemy projectiles with reserved hazard colors', () => {
    const world = run()
    world.enemies = []
    world.player.weapons = []
    world.player.iframe = 99

    const needle = spawnEnemy(world, 'needle', false)
    const sniper = spawnEnemy(world, 'sniper', false)
    expect(needle && sniper).toBeTruthy()
    if (!needle || !sniper) return
    needle.x = world.player.x + 90
    needle.y = world.player.y
    needle.timer = 0
    sniper.x = world.player.x - 140
    sniper.y = world.player.y
    sniper.timer = 0
    sniper.state = 'seek'

    const boss = spawnBoss(world, 'monolith')
    boss.state = 'fight'
    boss.timer = 0
    boss.x = world.player.x
    boss.y = world.player.y - 180

    for (let i = 0; i < 180; i++) stepWorld(world, idle, 1 / 60)

    const hostile = world.projectiles.filter((pr) => !pr.friendly)
    expect(hostile.length).toBeGreaterThan(0)
    for (const pr of hostile) {
      expect(isHazardColor(pr.color), `${pr.kind} ${pr.color}`).toBe(true)
      expect(pr.kind === 'snipe' || pr.kind === 'needle' || pr.kind === 'pod' || pr.kind === 'spiral').toBe(true)
    }
  })
})
