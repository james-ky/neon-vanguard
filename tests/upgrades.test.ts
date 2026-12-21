import { describe, expect, it } from 'vitest'
import { WEAPONS } from '../src/game/content'
import { Rng } from '../src/game/rng'
import { applyDraft, banishOption, buildPool, canEvolve, evolutionReady, rollDraft } from '../src/game/upgrades'
import { createWorld } from '../src/game/world'

function fresh() {
  return createWorld({
    shipId: 'valkyrie',
    sectorId: 'drift',
    modifiers: [],
    hangar: {},
    seed: 42,
  })
}

describe('upgrade drafts and synergies', () => {
  it('offers three options on a fresh hull', () => {
    const world = fresh()
    const draft = rollDraft(world, new Rng(7), 3)
    expect(draft).toHaveLength(3)
    const keys = draft.map((d) => `${d.kind}:${d.id}`)
    expect(new Set(keys).size).toBe(3)
  })

  it('levels a owned weapon through the draft', () => {
    const world = fresh()
    applyDraft(world, {
      kind: 'weapon',
      id: 'pulse',
      name: 'Pulse Repeater',
      desc: '',
      color: '#fff',
      level: 2,
    })
    expect(world.player.weapons[0]?.level).toBe(2)
  })

  it('does not evolve until the weapon is maxed and the matching passive is ranked', () => {
    const world = fresh()
    const pulse = world.player.weapons[0]
    expect(pulse).toBeTruthy()
    if (!pulse) return
    pulse.level = 5
    expect(canEvolve(world.player, 'pulse')).toBe(false)
    world.player.passives.coolant = 2
    expect(canEvolve(world.player, 'pulse')).toBe(false)
    world.player.passives.coolant = 3
    expect(canEvolve(world.player, 'pulse')).toBe(true)
    expect(evolutionReady(world.player)).toContain('pulse')
  })

  it('puts a ready evolution into the draft pool and applies it', () => {
    const world = fresh()
    const pulse = world.player.weapons[0]
    if (!pulse) throw new Error('missing starter')
    pulse.level = WEAPONS.pulse.maxLevel
    world.player.passives.coolant = 3
    const pool = buildPool(world)
    expect(pool.some((o) => o.kind === 'evolve' && o.id === 'pulse')).toBe(true)
    const draft = rollDraft(world, new Rng(3), 3)
    expect(draft[0]?.kind).toBe('evolve')
    applyDraft(world, draft[0]!)
    expect(world.player.weapons[0]?.evolved).toBe(true)
  })

  it('banishes an option from later pools', () => {
    const world = fresh()
    world.banishes = 1
    const option = {
      kind: 'weapon' as const,
      id: 'rail',
      name: 'Piercing Railgun',
      desc: '',
      color: '#fff',
      level: 1,
    }
    expect(banishOption(world, option)).toBe(true)
    expect(world.banishes).toBe(0)
    const pool = buildPool(world)
    expect(pool.some((o) => o.kind === 'weapon' && o.id === 'rail')).toBe(false)
  })
})
