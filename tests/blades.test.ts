import { describe, expect, it } from 'vitest'
import { createWorld, stepWorld } from '../src/game/world'
import type { FrameInput } from '../src/game/types'

const idle: FrameInput = { moveX: 0, moveY: 0, aimX: 0, aimY: 0, aiming: false, skill: false, pause: false }

describe('orbital plasma blades', () => {
  it('rotates continuously through a full circle without snapping back', () => {
    const world = createWorld({
      shipId: 'valkyrie',
      sectorId: 'drift',
      modifiers: [],
      hangar: {},
      seed: 21,
    })
    world.enemies = []
    world.player.iframe = 99
    world.player.weapons.push({ id: 'blades', level: 1, evolved: false, cd: 0, dmgMul: 1 })

    const samples: number[] = []
    for (let i = 0; i < 150; i++) {
      stepWorld(world, idle, 1 / 60)
      const blade = world.orbiters.find((o) => o.kind === 'blade')
      expect(blade).toBeTruthy()
      if (blade) samples.push(blade.angle)
    }

    expect(samples.length).toBe(150)
    for (let i = 1; i < samples.length; i++) {
      expect(samples[i]!).toBeGreaterThan(samples[i - 1]! - 1e-6)
    }
    const travel = samples[samples.length - 1]! - samples[0]!
    expect(travel).toBeGreaterThan(Math.PI * 2)
    const resetDrops = samples.filter((angle, i) => i > 0 && angle + 0.2 < samples[i - 1]!)
    expect(resetDrops).toHaveLength(0)
  })

  it('keeps blade collision damage active across a continuous orbit', () => {
    const world = createWorld({
      shipId: 'valkyrie',
      sectorId: 'drift',
      modifiers: [],
      hangar: {},
      seed: 8,
    })
    world.enemies = []
    world.player.iframe = 99
    world.player.weapons = [{ id: 'blades', level: 3, evolved: false, cd: 0, dmgMul: 1 }]
    stepWorld(world, idle, 1 / 60)
    const blade = world.orbiters.find((o) => o.kind === 'blade')
    expect(blade).toBeTruthy()
    if (!blade) return
    world.enemies.push({
      id: 77,
      kind: 'swarmer',
      boss: false,
      elite: false,
      x: world.player.x + Math.cos(blade.angle) * blade.dist,
      y: world.player.y + Math.sin(blade.angle) * blade.dist,
      vx: 0,
      vy: 0,
      hp: 40,
      maxHp: 40,
      shield: 0,
      radius: 12,
      speed: 0,
      damage: 1,
      xp: 1,
      color: '#fff',
      flash: 0,
      stun: 99,
      slow: 1,
      state: 'seek',
      timer: 9,
      angle: 0,
      phase: 1,
      aux: 0,
    })
    const hp0 = world.enemies[0]!.hp
    for (let i = 0; i < 20; i++) {
      const live = world.orbiters.find((o) => o.kind === 'blade')
      const prey = world.enemies[0]
      if (live && prey) {
        prey.x = world.player.x + Math.cos(live.angle) * live.dist
        prey.y = world.player.y + Math.sin(live.angle) * live.dist
        prey.stun = 99
      }
      stepWorld(world, idle, 1 / 60)
    }
    expect(world.enemies[0]?.hp ?? 0).toBeLessThan(hp0)
  })
})
