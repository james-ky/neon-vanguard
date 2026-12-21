import { describe, expect, it } from 'vitest'
import { modifierShardMul, telegraphScale } from '../src/game/content'
import { computeDerived } from '../src/game/stats'
import {
  createWorld,
  forceEnd,
  gainXp,
  hurtPlayer,
  spawnBoss,
  spawnEnemy,
  stepWorld,
} from '../src/game/world'
import type { FrameInput } from '../src/game/types'

const idle: FrameInput = { moveX: 0, moveY: 0, aimX: 0, aimY: 0, aiming: false, skill: false, pause: false }

function run(sector: 'drift' | 'graveyard' | 'gate' | 'endless' = 'drift', mods: Array<'hyperswarm' | 'telegraphs' | 'enraged'> = []) {
  return createWorld({
    shipId: 'valkyrie',
    sectorId: sector,
    modifiers: mods,
    hangar: { hull: 2, firepower: 1 },
    seed: 99,
  })
}

describe('core simulation', () => {
  it('moves the ship from input', () => {
    const world = run()
    const x0 = world.player.x
    for (let i = 0; i < 30; i++) stepWorld(world, { ...idle, moveX: 1 }, 1 / 60)
    expect(world.player.x).toBeGreaterThan(x0 + 20)
  })

  it('auto-fires and can kill nearby swarmers', () => {
    const world = run()
    world.enemies = []
    const prey = spawnEnemy(world, 'swarmer', false)
    expect(prey).toBeTruthy()
    if (!prey) return
    prey.x = world.player.x
    prey.y = world.player.y - 40
    prey.hp = 8
    prey.maxHp = 8
    for (let i = 0; i < 90; i++) stepWorld(world, idle, 1 / 60)
    expect(world.kills).toBeGreaterThan(0)
  })

  it('magnetizes and grants XP from shards', () => {
    const world = run()
    world.pickups.push({
      id: 999,
      x: world.player.x + 10,
      y: world.player.y,
      vx: 0,
      vy: 0,
      value: 4,
      magnet: false,
      life: 5,
    })
    const xp0 = world.player.xp
    for (let i = 0; i < 20; i++) stepWorld(world, idle, 1 / 60)
    expect(world.player.xp + (world.player.level - 1) * 10).toBeGreaterThan(xp0)
  })

  it('opens a 1-of-3 draft on level up', () => {
    const world = run()
    gainXp(world, world.player.xpToNext)
    expect(world.player.level).toBe(2)
    expect(world.draft).toHaveLength(3)
    expect(world.draft.every((card) => card.rarity && card.bonus)).toBe(true)
  })

  it('applies punchy hit feedback for shield and hull damage', () => {
    const world = run()
    world.player.iframe = 0
    world.player.shield = 20
    world.player.maxShield = 20
    hurtPlayer(world, 8)
    expect(world.hitKind).toBe('shield')
    expect(world.shake).toBeGreaterThan(10)
    expect(world.hitVignette).toBeGreaterThan(0.4)
    expect(world.events.some((e) => e.type === 'hitShield')).toBe(true)
    world.player.iframe = 0
    world.player.shield = 0
    world.events = []
    hurtPlayer(world, 12)
    expect(world.hitKind).toBe('hull')
    expect(world.shake).toBeGreaterThan(20)
    expect(world.events.some((e) => e.type === 'hitHull')).toBe(true)
  })

  it('spawns multi-phase bosses and advances phases by hull', () => {
    const world = run('graveyard')
    const boss = spawnBoss(world, 'weaver')
    expect(boss.boss).toBe(true)
    expect(world.warning).toContain('VORTEX WEAVER')
    boss.hp = boss.maxHp * 0.4
    stepWorld(world, idle, 1 / 60)
    expect(boss.phase).toBe(2)
    boss.hp = boss.maxHp * 0.2
    stepWorld(world, idle, 1 / 60)
    expect(boss.phase).toBe(3)
  })

  it('applies hangar stats and hazard modifiers', () => {
    const base = computeDerived({ shipId: 'valkyrie', hangar: {}, passives: {}, weapons: [] })
    const buffed = computeDerived({ shipId: 'valkyrie', hangar: { hull: 3, thrusters: 2 }, passives: {}, weapons: [] })
    expect(buffed.maxHp).toBe(base.maxHp + 36)
    expect(buffed.speed).toBeGreaterThan(base.speed)
    expect(modifierShardMul(['hyperswarm', 'enraged'])).toBeCloseTo(1.6)
    expect(telegraphScale(['telegraphs'])).toBe(0.55)
    const world = run('drift', ['telegraphs'])
    expect(world.modifiers).toContain('telegraphs')
  })

  it('banks shards when a run ends', () => {
    const world = run()
    world.kills = 40
    world.time = 90
    forceEnd(world, true)
    expect(world.over).toBe(true)
    expect(world.victory).toBe(true)
    expect(world.shardsEarned).toBeGreaterThan(20)
  })

  it('dashes with the buffered skill input', () => {
    const world = run()
    const x0 = world.player.x
    stepWorld(world, { ...idle, moveX: 1, skill: true }, 1 / 60)
    for (let i = 0; i < 8; i++) stepWorld(world, { ...idle, moveX: 1 }, 1 / 60)
    expect(world.player.x).toBeGreaterThan(x0 + 30)
    expect(world.player.skillCd).toBeGreaterThan(0)
  })
})
