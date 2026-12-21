import { describe, expect, it } from 'vitest'
import { cameraScale, rayRectExit, viewportWorldBounds } from '../src/game/math'
import { createWorld, enemyBeamEndpoint, setWorldView, spawnBoss, stepWorld, viewportBounds } from '../src/game/world'
import type { FrameInput } from '../src/game/types'

const idle: FrameInput = { moveX: 0, moveY: 0, aimX: 0, aimY: 0, aiming: false, skill: false, pause: false }

function distToBounds(
  x: number,
  y: number,
  bounds: { left: number; top: number; right: number; bottom: number },
): number {
  const dx = x < bounds.left ? bounds.left - x : x > bounds.right ? x - bounds.right : 0
  const dy = y < bounds.top ? bounds.top - y : y > bounds.bottom ? y - bounds.bottom : 0
  if (dx === 0 && dy === 0) {
    return Math.min(x - bounds.left, bounds.right - x, y - bounds.top, bounds.bottom - y)
  }
  return Math.hypot(dx, dy)
}

describe('enemy beam viewport reach', () => {
  it('exits an AABB on the far edge of the ray', () => {
    const hit = rayRectExit(0, 0, 1, 0, -10, -10, 10, 10)
    expect(hit).toBeTruthy()
    expect(hit?.x).toBeCloseTo(10)
    expect(hit?.y).toBeCloseTo(0)
  })

  it('reaches the iPhone portrait viewport edge from a boss above the player', () => {
    const world = createWorld({
      shipId: 'valkyrie',
      sectorId: 'drift',
      modifiers: [],
      hangar: {},
      seed: 7,
      viewW: 390,
      viewH: 844,
      zoom: 'normal',
    })
    const scale = cameraScale(390, 844, 'normal')
    expect(world.camScale).toBeCloseTo(scale)
    const boss = spawnBoss(world, 'monolith')
    boss.x = world.player.x
    boss.y = world.player.y - 280
    const angle = Math.PI / 2
    const end = enemyBeamEndpoint(world, boss.x, boss.y, angle)
    const bounds = viewportBounds(world)
    expect(distToBounds(end.x, end.y, bounds)).toBeLessThan(0.75)
    expect(end.y).toBeGreaterThan(world.player.y)
    expect(end.y).toBeCloseTo(bounds.bottom, 0)
    const oldLen = 720
    const oldEndY = boss.y + oldLen
    expect(oldEndY).toBeLessThan(bounds.bottom)
  })

  it('still reaches the edge after DPR-independent CSS viewport changes and wide zoom', () => {
    const world = createWorld({
      shipId: 'valkyrie',
      sectorId: 'drift',
      modifiers: [],
      hangar: {},
      seed: 3,
    })
    setWorldView(world, 1280, 800, 'wide')
    const bounds = viewportWorldBounds(world.player.x, world.player.y, 1280, 800, world.camScale)
    const end = enemyBeamEndpoint(world, world.player.x - 300, world.player.y, 0)
    expect(end.x).toBeCloseTo(bounds.right, 0)
    expect(distToBounds(end.x, end.y, bounds)).toBeLessThan(0.75)
  })

  it('fires a beam whose hitbox matches the on-screen segment', () => {
    const world = createWorld({
      shipId: 'valkyrie',
      sectorId: 'drift',
      modifiers: [],
      hangar: {},
      seed: 11,
      viewW: 390,
      viewH: 844,
    })
    world.enemies = []
    world.player.iframe = 0
    const boss = spawnBoss(world, 'monolith')
    boss.state = 'fight'
    boss.x = world.player.x
    boss.y = world.player.y - 240
    boss.aux = 0
    const hp0 = world.player.hp
    let beamTel = world.telegraphs.find((t) => t.kind === 'beam')
    for (let i = 0; i < 30 && !beamTel; i++) {
      stepWorld(world, idle, 1 / 60)
      beamTel = world.telegraphs.find((t) => t.kind === 'beam')
    }
    expect(beamTel).toBeTruthy()
    if (beamTel) {
      const bounds = viewportBounds(world)
      expect(distToBounds(beamTel.x2, beamTel.y2, bounds)).toBeLessThan(1.5)
    }
    for (let i = 0; i < 90 && world.beams.length === 0; i++) stepWorld(world, idle, 1 / 60)
    const shot = world.beams[0]
    expect(shot).toBeTruthy()
    if (!shot) return
    const bounds = viewportBounds(world)
    expect(distToBounds(shot.x2, shot.y2, bounds)).toBeLessThan(1.5)
    expect(Math.hypot(shot.x2 - shot.x, shot.y2 - shot.y)).toBeGreaterThan(400)
    expect(world.player.hp).toBeLessThan(hp0)
  })
})
