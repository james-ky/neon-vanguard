/** @vitest-environment jsdom */
import { describe, expect, it } from 'vitest'
import { tryBuyUpgrade } from '../src/game/hangar'
import { defaultSave, loadSave, writeSave } from '../src/game/persist'
import { captureScroll, restoreScroll } from '../src/ui'

describe('skill tree state and behavior', () => {
  it('buys a rank, spends shards, and respects locks', () => {
    const save = defaultSave()
    save.shards = 100
    expect(tryBuyUpgrade(save, 'banish').ok).toBe(false)
    expect(tryBuyUpgrade(save, 'hull').ok).toBe(true)
    expect(save.upgrades.hull).toBe(1)
    expect(save.shards).toBe(82)
    expect(tryBuyUpgrade(save, 'plating').ok).toBe(true)
    expect(save.upgrades.plating).toBe(1)
  })

  it('unlocks ships and refuses maxed or broke purchases', () => {
    const save = defaultSave()
    save.shards = 80
    expect(tryBuyUpgrade(save, 'unlock_aegis').ok).toBe(true)
    expect(save.unlockedShips).toContain('aegis')
    expect(tryBuyUpgrade(save, 'unlock_aegis').reason).toBe('maxed')
    save.shards = 0
    expect(tryBuyUpgrade(save, 'thrusters').reason).toBe('funds')
  })

  it('persists skill ranks independently of the hangar screen', () => {
    localStorage.clear()
    const save = defaultSave()
    save.shards = 40
    tryBuyUpgrade(save, 'thrusters')
    writeSave(save)
    const loaded = loadSave()
    expect(loaded.upgrades.thrusters).toBe(1)
    expect(loaded.shards).toBe(24)
  })

  it('preserves skill tree scroll position across DOM rebuilds', () => {
    const root = document.createElement('div')
    root.innerHTML = `<div class="skills-scroll" data-scroll="skills" style="height:80px;overflow:auto"><div style="height:400px"></div></div>`
    document.body.appendChild(root)
    const scroller = root.querySelector('[data-scroll="skills"]') as HTMLElement
    scroller.scrollTop = 140
    const memory = captureScroll(root)
    expect(memory.skills).toBe(140)
    root.innerHTML = `<div class="skills-scroll" data-scroll="skills" style="height:80px;overflow:auto"><div style="height:400px"></div></div>`
    restoreScroll(root, memory)
    const next = root.querySelector('[data-scroll="skills"]') as HTMLElement
    expect(next.scrollTop).toBe(140)
    root.remove()
  })
})
