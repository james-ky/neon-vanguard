import { describe, expect, it } from 'vitest'
import { LEVELS, LEVEL_IDS, isLevelUnlocked, nextLevelId } from '../src/game/content'
import { bankRun, defaultSave, sanitizeSave } from '../src/game/persist'
import { createWorld, spawnEnemy } from '../src/game/world'

describe('tiered map progression', () => {
  it('starts with only the first node unlocked', () => {
    expect(isLevelUnlocked([], 't1-drift')).toBe(true)
    expect(isLevelUnlocked([], 't1-swarm')).toBe(false)
    expect(isLevelUnlocked(['t1-drift'], 't1-swarm')).toBe(true)
    expect(isLevelUnlocked(['t1-drift'], 't2-wrecks')).toBe(false)
  })

  it('escalates difficulty and rewards across tiers', () => {
    expect(LEVELS['t1-drift'].hpMul).toBeLessThan(LEVELS['t2-wrecks'].hpMul)
    expect(LEVELS['t2-wrecks'].spawnMul).toBeLessThan(LEVELS['t3-gate'].spawnMul)
    expect(LEVELS['t3-gate'].shardMul).toBeGreaterThan(LEVELS['t1-drift'].shardMul)
    expect(LEVELS['t3-crossfire'].bosses).toEqual(['monolith', 'weaver'])
    expect(LEVEL_IDS).toHaveLength(10)
    expect(nextLevelId('t1-drift')).toBe('t1-swarm')
    expect(nextLevelId('t3-gate')).toBe('endless')
  })

  it('spawns tougher enemies on later campaign nodes', () => {
    const early = createWorld({
      shipId: 'valkyrie',
      sectorId: 'drift',
      levelId: 't1-drift',
      modifiers: [],
      hangar: {},
      seed: 5,
    })
    const late = createWorld({
      shipId: 'valkyrie',
      sectorId: 'gate',
      levelId: 't3-gate',
      modifiers: [],
      hangar: {},
      seed: 5,
    })
    early.enemies = []
    late.enemies = []
    const a = spawnEnemy(early, 'swarmer', false)
    const b = spawnEnemy(late, 'swarmer', false)
    expect(a && b).toBeTruthy()
    if (!a || !b) return
    expect(b.maxHp).toBeGreaterThan(a.maxHp)
    expect(b.damage).toBeGreaterThan(a.damage)
    expect(late.levelId).toBe('t3-gate')
  })

  it('clears a node on victory and unlocks the next selection', () => {
    const save = defaultSave()
    const next = bankRun(save, 20, 10, 90, true, 't1-drift')
    expect(next.clearedLevels).toContain('t1-drift')
    expect(isLevelUnlocked(next.clearedLevels, 't1-swarm')).toBe(true)
    const migrated = sanitizeSave({ selectedSector: 'gate', shards: 4 })
    expect(migrated.clearedLevels).toContain('t1-monolith')
    expect(isLevelUnlocked(migrated.clearedLevels, 't3-approach')).toBe(true)
  })
})
