export class GameAudio {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  muted = false
  unlocked = false

  setMuted(mute: boolean): void {
    this.muted = mute
    if (this.master) this.master.gain.value = mute ? 0 : 0.22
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
    this.tone(110, 0.12, 'square', 0.2, -40)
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
