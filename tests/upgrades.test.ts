import { describe, expect, it } from 'vitest'
import { WEAPONS } from '../src/game/content'
import { Rng } from '../src/game/rng'
import { applyDraft, banishOption, buildPool, canEvolve, decorateDraftOption, evolutionReady, rollDraft } from '../src/game/upgrades'
import { createWorld, gainXp, rerollDraft } from '../src/game/world'
import { RARITY_MULT } from '../src/game/rarity'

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

  it('shows scaled numeric crit chance bonuses on targeting cards', () => {
    const world = fresh()
    const common = decorateDraftOption(
      world,
      { kind: 'passive', id: 'targeting', name: 'Targeting Computer', desc: '', color: '#fff', level: 1 },
      'common',
    )
    const legendary = decorateDraftOption(
      world,
      { kind: 'passive', id: 'targeting', name: 'Targeting Computer', desc: '', color: '#fff', level: 1 },
      'legendary',
    )
    expect(common.bonus).toMatch(/\+\d+% Crit Chance/)
    expect(common.desc).toMatch(/\d+% → \d+% crit chance/)
    expect(legendary.bonus).toMatch(/\+\d+% Crit Chance/)
    const commonPct = Number(common.bonus?.match(/\+(\d+)%/)?.[1] ?? 0)
    const legendaryPct = Number(legendary.bonus?.match(/\+(\d+)%/)?.[1] ?? 0)
    expect(commonPct).toBe(6)
    expect(legendaryPct).toBe(Math.round(6 * RARITY_MULT.legendary))
    expect(legendaryPct).toBeGreaterThan(commonPct)
  })

  it('rolls rarity tiers with numeric bonuses onto draft cards', () => {
    const world = fresh()
    const draft = rollDraft(world, new Rng(11), 3)
    expect(draft).toHaveLength(3)
    for (const card of draft) {
      expect(card.rarity).toBeTruthy()
      expect(['common', 'rare', 'epic', 'legendary']).toContain(card.rarity)
      expect(card.bonus && card.bonus.length > 0).toBe(true)
    }
  })

  it('rerolls a fresh draft, avoids identical repeats, and spends a charge', () => {
    const world = fresh()
    gainXp(world, world.player.xpToNext)
    expect(world.draft).toHaveLength(3)
    const before = world.draft.map((d) => `${d.kind}:${d.id}`).sort()
    const charges = world.rerolls
    expect(charges).toBeGreaterThan(0)
    expect(rerollDraft(world)).toBe(true)
    expect(world.rerolls).toBe(charges - 1)
    expect(world.draft).toHaveLength(3)
    const after = world.draft.map((d) => `${d.kind}:${d.id}`).sort()
    expect(after.join('|')).not.toBe(before.join('|'))
    expect(world.draft.every((card) => card.bonus)).toBe(true)
    world.rerolls = 0
    expect(rerollDraft(world)).toBe(false)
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
