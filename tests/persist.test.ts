/** @vitest-environment jsdom */
import { describe, expect, it } from 'vitest'
import { SAVE_KEY, bankRun, defaultSave, loadSave, sanitizeSave, writeSave } from '../src/game/persist'

describe('hangar persistence', () => {
  it('returns defaults for empty or corrupt storage', () => {
    localStorage.clear()
    expect(loadSave().shards).toBe(0)
    localStorage.setItem(SAVE_KEY, '{nope')
    expect(loadSave().selectedShip).toBe('valkyrie')
  })

  it('round-trips shards, upgrades, and settings', () => {
    localStorage.clear()
    const save = defaultSave()
    save.shards = 77
    save.upgrades.hull = 2
    save.settings.twinStick = true
    save.settings.zoom = 'wide'
    save.settings.musicMute = true
    save.settings.musicVolume = 0.3
    save.settings.musicTrack = 'void-runner'
    save.selectedLevel = 't1-drift'
    writeSave(save)
    const loaded = loadSave()
    expect(loaded.shards).toBe(77)
    expect(loaded.upgrades.hull).toBe(2)
    expect(loaded.settings.twinStick).toBe(true)
    expect(loaded.settings.zoom).toBe('wide')
    expect(loaded.settings.musicMute).toBe(true)
    expect(loaded.settings.musicVolume).toBeCloseTo(0.3)
    expect(loaded.settings.musicTrack).toBe('void-runner')
    expect(loaded.selectedLevel).toBe('t1-drift')
  })

  it('banks a finished run into the hangar total', () => {
    const next = bankRun(defaultSave(), 25, 40, 120, true)
    expect(next.shards).toBe(25)
    expect(next.stats.runs).toBe(1)
    expect(next.stats.wins).toBe(1)
    expect(next.stats.kills).toBe(40)
  })

  it('unlocks ships from purchased clearance nodes', () => {
    const save = sanitizeSave({
      shards: 10,
      upgrades: { unlock_aegis: 1 },
      unlockedShips: ['valkyrie'],
    })
    expect(save.unlockedShips).toContain('aegis')
  })
})
