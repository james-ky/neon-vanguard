import { clamp } from './math'
import type { FrameInput, Settings } from './types'

interface Stick {
  id: number
  ox: number
  oy: number
  x: number
  y: number
}

export class Input {
  moveStick: Stick | null = null
  aimStick: Stick | null = null
  keys = new Set<string>()
  skillQueued = false
  pauseQueued = false
  settings: Settings
  canvas: HTMLCanvasElement
  stickRadius = 58

  constructor(canvas: HTMLCanvasElement, settings: Settings) {
    this.canvas = canvas
    this.settings = settings
    this.bind()
  }

  setSettings(settings: Settings): void {
    this.settings = settings
  }

  private bind(): void {
    const el = this.canvas
    el.addEventListener('pointerdown', (e) => this.onDown(e))
    el.addEventListener('pointermove', (e) => this.onMove(e))
    el.addEventListener('pointerup', (e) => this.onUp(e))
    el.addEventListener('pointercancel', (e) => this.onUp(e))
    window.addEventListener('keydown', (e) => {
      this.keys.add(e.code)
      if (e.code === 'Space') {
        e.preventDefault()
        this.skillQueued = true
      }
      if (e.code === 'Escape' || e.code === 'KeyP') this.pauseQueued = true
    })
    window.addEventListener('keyup', (e) => this.keys.delete(e.code))
  }

  queueSkill(): void {
    this.skillQueued = true
  }

  queuePause(): void {
    this.pauseQueued = true
  }

  private onDown(e: PointerEvent): void {
    this.canvas.setPointerCapture(e.pointerId)
    const twin = this.settings.twinStick
    if (!this.moveStick) {
      this.moveStick = { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: e.clientX, y: e.clientY }
      return
    }
    if (twin && !this.aimStick) {
      this.aimStick = { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: e.clientX, y: e.clientY }
    }
  }

  private onMove(e: PointerEvent): void {
    if (this.moveStick?.id === e.pointerId) {
      this.moveStick.x = e.clientX
      this.moveStick.y = e.clientY
    }
    if (this.aimStick?.id === e.pointerId) {
      this.aimStick.x = e.clientX
      this.aimStick.y = e.clientY
    }
  }

  private onUp(e: PointerEvent): void {
    if (this.moveStick?.id === e.pointerId) this.moveStick = null
    if (this.aimStick?.id === e.pointerId) this.aimStick = null
  }

  private stickVec(stick: Stick | null): { x: number; y: number } {
    if (!stick) return { x: 0, y: 0 }
    const dx = stick.x - stick.ox
    const dy = stick.y - stick.oy
    const l = Math.hypot(dx, dy)
    if (l < 8) return { x: 0, y: 0 }
    const m = Math.min(1, l / this.stickRadius)
    return { x: (dx / l) * m, y: (dy / l) * m }
  }

  sample(): FrameInput {
    let moveX = 0
    let moveY = 0
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveY -= 1
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveY += 1
    const stick = this.stickVec(this.moveStick)
    moveX += stick.x
    moveY += stick.y

    let aimX = 0
    let aimY = 0
    let aiming = false
    if (this.settings.twinStick) {
      const aim = this.stickVec(this.aimStick)
      aimX = aim.x
      aimY = aim.y
      aiming = aim.x !== 0 || aim.y !== 0
    }

    const pads = navigator.getGamepads?.() ?? []
    for (const pad of pads) {
      if (!pad) continue
      const lx = pad.axes[0] ?? 0
      const ly = pad.axes[1] ?? 0
      if (Math.hypot(lx, ly) > 0.18) {
        moveX += lx
        moveY += ly
      }
      const rx = pad.axes[2] ?? 0
      const ry = pad.axes[3] ?? 0
      if (this.settings.twinStick && Math.hypot(rx, ry) > 0.22) {
        aimX = rx
        aimY = ry
        aiming = true
      }
      if (pad.buttons[0]?.pressed || pad.buttons[2]?.pressed) this.skillQueued = true
      if (pad.buttons[9]?.pressed) this.pauseQueued = true
    }

    const skill = this.skillQueued
    const pause = this.pauseQueued
    this.skillQueued = false
    this.pauseQueued = false
    const mag = Math.hypot(moveX, moveY)
    if (mag > 1) {
      moveX /= mag
      moveY /= mag
    }
    return {
      moveX: clamp(moveX, -1, 1),
      moveY: clamp(moveY, -1, 1),
      aimX,
      aimY,
      aiming,
      skill,
      pause,
    }
  }
}
