import { describe, expect, it } from 'vitest'
import { musicUrl } from '../src/game/audio'

describe('background music path', () => {
  it('loads the mp3 from the Vite base URL for GitHub Pages subpaths', () => {
    expect(musicUrl('./')).toBe('./audio/neon-sunset-80s-synthwave.mp3')
    expect(musicUrl('/neon-vanguard/')).toBe('/neon-vanguard/audio/neon-sunset-80s-synthwave.mp3')
  })
})
