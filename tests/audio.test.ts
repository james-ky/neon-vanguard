import { describe, expect, it } from 'vitest'
import { autoMusicTrack, musicUrl, resolveMusicTrack } from '../src/game/audio'

describe('background music path', () => {
  it('loads every mp3 from the Vite base URL for GitHub Pages subpaths', () => {
    expect(musicUrl('./')).toBe('./audio/neon-sunset-80s-synthwave.mp3')
    expect(musicUrl('/neon-vanguard/')).toBe('/neon-vanguard/audio/neon-sunset-80s-synthwave.mp3')
    expect(musicUrl('/neon-vanguard/', 'void-runner')).toBe('/neon-vanguard/audio/void-runner-hyperdrive.mp3')
    expect(musicUrl('./', 'starlight-monolith')).toBe('./audio/starlight-monolith-boss.mp3')
  })
})

describe('multi-track music selection', () => {
  const cruise = {
    bossAlive: false,
    warning: '',
    warningTime: 0,
    time: 12,
    tier: 1,
    duration: 150,
  }

  it('rotates cruise tracks in auto mode and locks a player-picked track', () => {
    expect(autoMusicTrack(cruise)).toBe('neon-sunset')
    expect(autoMusicTrack({ ...cruise, time: 90 })).toBe('void-runner')
    expect(resolveMusicTrack('void-runner', { ...cruise, bossAlive: true })).toBe('void-runner')
    expect(resolveMusicTrack('auto', cruise)).toBe('neon-sunset')
  })

  it('switches to Starlight Monolith during boss and late-tier fights in auto mode', () => {
    expect(autoMusicTrack({ ...cruise, bossAlive: true })).toBe('starlight-monolith')
    expect(autoMusicTrack({ ...cruise, warning: 'THE MONOLITH INBOUND', warningTime: 2 })).toBe('starlight-monolith')
    expect(autoMusicTrack({ ...cruise, tier: 3, time: 140, duration: 220 })).toBe('starlight-monolith')
    expect(resolveMusicTrack('neon-sunset', { ...cruise, bossAlive: true, tier: 4 })).toBe('neon-sunset')
  })
})
