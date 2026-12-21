import type { MusicTrackId, MusicTrackPref } from './types'

export interface MusicTrackDef {
  id: MusicTrackId
  name: string
  file: string
}

export const MUSIC_TRACKS: MusicTrackDef[] = [
  { id: 'neon-sunset', name: 'Neon Sunset', file: 'audio/neon-sunset-80s-synthwave.mp3' },
  { id: 'void-runner', name: 'Void Runner Hyperdrive', file: 'audio/void-runner-hyperdrive.mp3' },
  { id: 'starlight-monolith', name: 'Starlight Monolith', file: 'audio/starlight-monolith-boss.mp3' },
]

export const MUSIC_TRACK_IDS = MUSIC_TRACKS.map((t) => t.id)

export function isMusicTrackId(value: unknown): value is MusicTrackId {
  return value === 'neon-sunset' || value === 'void-runner' || value === 'starlight-monolith'
}

export function isMusicTrackPref(value: unknown): value is MusicTrackPref {
  return value === 'auto' || isMusicTrackId(value)
}

export function musicTrackById(id: MusicTrackId): MusicTrackDef {
  return MUSIC_TRACKS.find((t) => t.id === id) ?? MUSIC_TRACKS[0]!
}

export function musicUrl(base = import.meta.env.BASE_URL, track: MusicTrackId = 'neon-sunset'): string {
  const prefix = base.endsWith('/') ? base : `${base}/`
  return `${prefix}${musicTrackById(track).file}`
}

export interface AutoTrackInput {
  bossAlive: boolean
  warning: string
  warningTime: number
  time: number
  tier: number
  duration: number
}

export function autoMusicTrack(input: AutoTrackInput): MusicTrackId {
  const bossWarning = input.warningTime > 0 && /monolith|weaver|overdrive|inbound|approaching/i.test(input.warning)
  if (input.bossAlive || bossWarning) return 'starlight-monolith'
  const lateTier = input.tier >= 3 && (input.duration <= 0 || input.time >= input.duration * 0.55)
  if (lateTier || input.tier >= 4) return 'starlight-monolith'
  return Math.floor(input.time / 80) % 2 === 0 ? 'neon-sunset' : 'void-runner'
}

export function resolveMusicTrack(pref: MusicTrackPref, auto: AutoTrackInput | null): MusicTrackId {
  if (pref !== 'auto') return pref
  if (!auto) return 'neon-sunset'
  return autoMusicTrack(auto)
}

export class GameAudio {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private tracks = new Map<MusicTrackId, HTMLAudioElement>()
  private current: MusicTrackId = 'neon-sunset'
  muted = false
  musicMute = false
  musicVolume = 0.55
  musicPref: MusicTrackPref = 'auto'
  unlocked = false
  musicWanted = false

  setMuted(mute: boolean): void {
    this.muted = mute
    if (this.master) this.master.gain.value = mute ? 0 : 0.22
  }

  setMusicMute(mute: boolean): void {
    this.musicMute = mute
    this.applyMusicGain()
    if (!mute && this.unlocked) void this.playMusic()
  }

  setMusicVolume(volume: number): void {
    this.musicVolume = Math.max(0, Math.min(1, volume))
    this.applyMusicGain()
  }

  setMusicPref(pref: MusicTrackPref): void {
    this.musicPref = pref
    if (pref !== 'auto') this.setTrack(pref)
  }

  nowPlaying(): MusicTrackId {
    return this.current
  }

  nowPlayingName(): string {
    return musicTrackById(this.current).name
  }

  setTrack(id: MusicTrackId): void {
    if (this.current === id && this.tracks.get(id)) {
      if (this.musicWanted && this.unlocked) void this.playMusic()
      return
    }
    const prev = this.tracks.get(this.current)
    prev?.pause()
    this.current = id
    this.ensureMusic()
    if (this.musicWanted && this.unlocked) void this.playMusic()
  }

  syncAutoTrack(auto: AutoTrackInput | null): void {
    const next = resolveMusicTrack(this.musicPref, auto)
    if (next !== this.current) this.setTrack(next)
  }

  async unlock(): Promise<void> {
    if (!this.ctx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      this.ctx = new Ctx()
      this.master = this.ctx.createGain()
      this.master.gain.value = this.muted ? 0 : 0.22
      this.master.connect(this.ctx.destination)
    }
    if (this.ctx.state !== 'running') await this.ctx.resume()
    this.unlocked = this.ctx.state === 'running'
    this.ensureMusic()
    if (this.musicWanted) await this.playMusic()
  }

  startMusic(): void {
    this.musicWanted = true
    if (this.unlocked) void this.playMusic()
  }

  pauseMusic(): void {
    for (const el of this.tracks.values()) el.pause()
  }

  resumeMusic(): void {
    if (this.musicWanted && this.unlocked && !this.musicMute) void this.playMusic()
  }

  private ensureMusic(): void {
    for (const track of MUSIC_TRACKS) {
      if (this.tracks.has(track.id)) continue
      const el = new Audio(musicUrl(import.meta.env.BASE_URL, track.id))
      el.loop = true
      el.preload = 'auto'
      el.setAttribute('playsinline', 'true')
      el.setAttribute('webkit-playsinline', 'true')
      this.tracks.set(track.id, el)
    }
    this.applyMusicGain()
  }

  private activeEl(): HTMLAudioElement | null {
    return this.tracks.get(this.current) ?? null
  }

  private applyMusicGain(): void {
    for (const [id, el] of this.tracks) {
      const active = id === this.current
      el.muted = this.musicMute || !active
      el.volume = this.musicMute || !active ? 0 : this.musicVolume
    }
  }

  private async playMusic(): Promise<void> {
    this.ensureMusic()
    const music = this.activeEl()
    if (!music || this.musicMute) {
      this.pauseMusic()
      return
    }
    for (const [id, el] of this.tracks) {
      if (id !== this.current) el.pause()
    }
    this.applyMusicGain()
    try {
      await music.play()
    } catch {
      // iOS may reject until the next gesture; unlock() retries.
    }
  }

  private envGain(duration: number, peak = 1): GainNode | null {
    if (!this.ctx || !this.master || this.muted) return null
    const g = this.ctx.createGain()
    const now = this.ctx.currentTime
    g.gain.setValueAtTime(0.0001, now)
    g.gain.exponentialRampToValueAtTime(peak, now + 0.01)
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration)
    g.connect(this.master)
    return g
  }

  private tone(freq: number, duration: number, type: OscillatorType, peak = 0.5, slide = 0): void {
    if (!this.ctx) return
    const g = this.envGain(duration, peak)
    if (!g) return
    const o = this.ctx.createOscillator()
    o.type = type
    const now = this.ctx.currentTime
    o.frequency.setValueAtTime(freq, now)
    if (slide !== 0) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), now + duration)
    o.connect(g)
    o.start(now)
    o.stop(now + duration + 0.02)
  }

  private noise(duration: number, peak = 0.3, hp = 800): void {
    if (!this.ctx) return
    const g = this.envGain(duration, peak)
    if (!g) return
    const buffer = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * duration), this.ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    const src = this.ctx.createBufferSource()
    src.buffer = buffer
    const filter = this.ctx.createBiquadFilter()
    filter.type = 'highpass'
    filter.frequency.value = hp
    src.connect(filter)
    filter.connect(g)
    src.start()
  }

  fire(): void {
    this.tone(680, 0.05, 'square', 0.12, -220)
  }

  pop(): void {
    this.tone(240, 0.09, 'triangle', 0.2, -140)
    this.noise(0.08, 0.12, 600)
  }

  xp(combo: number): void {
    const step = Math.min(12, combo)
    this.tone(520 + step * 36, 0.08, 'sine', 0.16, 80)
  }

  level(): void {
    this.tone(392, 0.12, 'triangle', 0.22)
    this.tone(523, 0.16, 'triangle', 0.2)
    this.tone(659, 0.22, 'sine', 0.18)
  }

  klaxon(): void {
    this.tone(180, 0.28, 'sawtooth', 0.18, 40)
    this.tone(140, 0.32, 'square', 0.1, -20)
  }

  dash(): void {
    this.noise(0.16, 0.18, 400)
    this.tone(220, 0.14, 'sawtooth', 0.12, 280)
  }

  hit(): void {
    this.hitHull()
  }

  hitShield(): void {
    this.tone(620, 0.07, 'sine', 0.26, 240)
    this.tone(980, 0.05, 'triangle', 0.16, 80)
    this.noise(0.05, 0.1, 1400)
  }

  hitHull(): void {
    this.tone(68, 0.2, 'sawtooth', 0.32, -28)
    this.tone(132, 0.12, 'square', 0.2, -50)
    this.noise(0.16, 0.3, 160)
  }

  explode(): void {
    this.noise(0.18, 0.22, 200)
    this.tone(90, 0.16, 'sine', 0.16, -30)
  }

  ui(): void {
    this.tone(740, 0.05, 'sine', 0.1)
  }

  win(): void {
    this.tone(523, 0.18, 'triangle', 0.2)
    this.tone(659, 0.22, 'triangle', 0.18)
    this.tone(784, 0.3, 'sine', 0.16)
  }

  lose(): void {
    this.tone(196, 0.3, 'sawtooth', 0.16, -80)
  }
}
