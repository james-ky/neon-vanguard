import { SECTORS, SHIPS, WEAPONS } from './content'
import { cameraScale } from './math'
import { livingBoss } from './world'
import type { Pickup, Projectile, Settings, World } from './types'
import {
  HAZARD,
  XP_CRYSTAL,
  enemyProjectileShape,
  xpCrystalStyle,
} from './visuals'

export interface Camera {
  x: number
  y: number
  scale: number
  shakeX: number
  shakeY: number
}

export function zoomScale(zoom: Settings['zoom']): number {
  if (zoom === 'close') return 1.22
  if (zoom === 'wide') return 0.78
  return 1
}

export function makeCamera(world: World, w: number, h: number, settings: Settings): Camera {
  const scale = cameraScale(w, h, settings.zoom)
  let shakeX = 0
  let shakeY = 0
  if (!settings.reducedMotion && world.shake > 0) {
    shakeX = (Math.random() - 0.5) * world.shake
    shakeY = (Math.random() - 0.5) * world.shake
  }
  return { x: world.player.x, y: world.player.y, scale, shakeX, shakeY }
}

function sx(cam: Camera, x: number, viewW: number): number {
  return (x - cam.x) * cam.scale + viewW / 2 + cam.shakeX
}

function sy(cam: Camera, y: number, viewH: number): number {
  return (y - cam.y) * cam.scale + viewH / 2 + cam.shakeY
}

function glowStroke(ctx: CanvasRenderingContext2D, color: string, width: number, blur: number): void {
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.shadowColor = color
  ctx.shadowBlur = blur
}

function drawBeamLine(
  ctx: CanvasRenderingContext2D,
  cam: Camera,
  viewW: number,
  viewH: number,
  x: number,
  y: number,
  x2: number,
  y2: number,
  width: number,
  color: string,
  alpha: number,
  firing: boolean,
  reduced: boolean,
  friendly: boolean,
): void {
  const x1s = sx(cam, x, viewW)
  const y1s = sy(cam, y, viewH)
  const x2s = sx(cam, x2, viewW)
  const y2s = sy(cam, y2, viewH)
  const w = Math.max(2, width * cam.scale)
  ctx.save()
  ctx.lineCap = 'round'
  ctx.globalAlpha = alpha * (firing ? 0.28 : 0.18)
  ctx.strokeStyle = color
  ctx.shadowColor = color
  ctx.shadowBlur = reduced ? 0 : firing ? (friendly ? 14 : 22) : 12
  ctx.lineWidth = w * (firing ? 2.4 : 1.8)
  ctx.beginPath()
  ctx.moveTo(x1s, y1s)
  ctx.lineTo(x2s, y2s)
  ctx.stroke()
  ctx.globalAlpha = alpha * 0.85
  ctx.lineWidth = w
  ctx.stroke()
  ctx.shadowBlur = 0
  ctx.globalAlpha = alpha
  ctx.strokeStyle = firing ? (friendly ? '#e8fbff' : HAZARD.core) : friendly ? '#d7f6ff' : HAZARD.core
  ctx.lineWidth = Math.max(1.4, w * 0.28)
  ctx.beginPath()
  ctx.moveTo(x1s, y1s)
  ctx.lineTo(x2s, y2s)
  ctx.stroke()
  ctx.restore()
}

function drawXpCrystal(
  ctx: CanvasRenderingContext2D,
  cam: Camera,
  pickup: Pickup,
  viewW: number,
  viewH: number,
  reduced: boolean,
): void {
  const style = xpCrystalStyle(pickup.value)
  const s = cam.scale
  const h = style.height * s
  const w = style.width * s
  ctx.save()
  ctx.translate(sx(cam, pickup.x, viewW), sy(cam, pickup.y, viewH))
  ctx.shadowColor = style.color
  ctx.shadowBlur = reduced ? 0 : style.glow
  ctx.globalAlpha = pickup.magnet ? 0.92 : 0.82
  ctx.beginPath()
  ctx.moveTo(0, -h)
  ctx.lineTo(w, -h * 0.18)
  ctx.lineTo(w * 0.62, h)
  ctx.lineTo(-w * 0.62, h)
  ctx.lineTo(-w, -h * 0.18)
  ctx.closePath()
  ctx.fillStyle = style.color
  ctx.fill()
  ctx.shadowBlur = 0
  ctx.lineWidth = Math.max(1, 1.15 * s)
  ctx.strokeStyle = XP_CRYSTAL.edge
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(0, -h)
  ctx.lineTo(0, h)
  ctx.strokeStyle = XP_CRYSTAL.facet
  ctx.lineWidth = Math.max(0.8, 0.9 * s)
  ctx.stroke()
  ctx.beginPath()
  ctx.fillStyle = XP_CRYSTAL.glint
  ctx.globalAlpha = 0.9
  ctx.moveTo(-w * 0.28, -h * 0.42)
  ctx.lineTo(-w * 0.02, -h * 0.62)
  ctx.lineTo(w * 0.08, -h * 0.28)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

function drawPlayerProjectile(
  ctx: CanvasRenderingContext2D,
  cam: Camera,
  pr: Projectile,
  viewW: number,
  viewH: number,
  reduced: boolean,
): void {
  const s = cam.scale
  ctx.save()
  ctx.translate(sx(cam, pr.x, viewW), sy(cam, pr.y, viewH))
  ctx.rotate(pr.angle)
  ctx.lineCap = 'round'
  ctx.strokeStyle = pr.color
  ctx.shadowColor = pr.color
  ctx.shadowBlur = reduced ? 0 : 7
  ctx.globalAlpha = 0.34
  const trail = pr.kind === 'rail' ? 26 : pr.kind === 'missile' ? 18 : pr.kind === 'flak' ? 16 : 13
  ctx.lineWidth = Math.max(1.3, (pr.kind === 'rail' ? 2.4 : 1.7) * s)
  ctx.beginPath()
  ctx.moveTo(-trail * s, 0)
  ctx.lineTo(-2.2 * s, 0)
  ctx.stroke()

  ctx.globalAlpha = 0.9
  ctx.fillStyle = pr.color
  ctx.shadowBlur = reduced ? 0 : 8
  ctx.beginPath()
  if (pr.kind === 'rail') {
    ctx.moveTo(14 * s, 0)
    ctx.lineTo(6 * s, 2.1 * s)
    ctx.lineTo(-12 * s, 1.7 * s)
    ctx.lineTo(-14 * s, 0)
    ctx.lineTo(-12 * s, -1.7 * s)
    ctx.lineTo(6 * s, -2.1 * s)
  } else if (pr.kind === 'missile') {
    ctx.moveTo(9.5 * s, 0)
    ctx.lineTo(-2 * s, 3.4 * s)
    ctx.lineTo(-7.5 * s, 2.2 * s)
    ctx.lineTo(-4.5 * s, 0)
    ctx.lineTo(-7.5 * s, -2.2 * s)
    ctx.lineTo(-2 * s, -3.4 * s)
  } else if (pr.kind === 'flak') {
    ctx.moveTo(8 * s, 0)
    ctx.lineTo(3 * s, 2.6 * s)
    ctx.lineTo(-7 * s, 2.2 * s)
    ctx.lineTo(-8.5 * s, 0)
    ctx.lineTo(-7 * s, -2.2 * s)
    ctx.lineTo(3 * s, -2.6 * s)
  } else if (pr.kind === 'pellet') {
    ctx.moveTo(7.2 * s, 0)
    ctx.lineTo(-5.4 * s, 1.7 * s)
    ctx.lineTo(-6.4 * s, 0)
    ctx.lineTo(-5.4 * s, -1.7 * s)
  } else {
    ctx.moveTo(10.5 * s, 0)
    ctx.lineTo(3.2 * s, 2.15 * s)
    ctx.lineTo(-8.4 * s, 1.45 * s)
    ctx.lineTo(-10.2 * s, 0)
    ctx.lineTo(-8.4 * s, -1.45 * s)
    ctx.lineTo(3.2 * s, -2.15 * s)
  }
  ctx.closePath()
  ctx.fill()
  ctx.shadowBlur = 0
  ctx.globalAlpha = 0.78
  ctx.fillStyle = '#e8fbff'
  ctx.beginPath()
  ctx.moveTo((pr.kind === 'rail' ? 10 : 6.4) * s, 0)
  ctx.lineTo(-2 * s, 0.55 * s)
  ctx.lineTo(-2 * s, -0.55 * s)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

function drawEnemyProjectile(
  ctx: CanvasRenderingContext2D,
  cam: Camera,
  pr: Projectile,
  viewW: number,
  viewH: number,
  time: number,
  reduced: boolean,
): void {
  const s = cam.scale
  const pulse = reduced ? 1 : 1 + Math.sin(time * 9 + pr.id * 0.7) * 0.1
  const r = Math.max(pr.r, 6.4) * pulse * s
  const shape = enemyProjectileShape(pr.kind)
  ctx.save()
  ctx.translate(sx(cam, pr.x, viewW), sy(cam, pr.y, viewH))

  ctx.beginPath()
  ctx.fillStyle = HAZARD.halo
  ctx.arc(0, 0, r * 1.62, 0, Math.PI * 2)
  ctx.fill()

  ctx.shadowColor = pr.color
  ctx.shadowBlur = reduced ? 0 : 16
  ctx.fillStyle = pr.color
  ctx.strokeStyle = HAZARD.ring
  ctx.lineWidth = Math.max(1.6, 2.1 * s)

  if (shape === 'diamond') {
    ctx.rotate(reduced ? 0.7 : time * 5.4 + pr.id)
    ctx.beginPath()
    ctx.moveTo(0, -r * 1.18)
    ctx.lineTo(r * 1.18, 0)
    ctx.lineTo(0, r * 1.18)
    ctx.lineTo(-r * 1.18, 0)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
  } else {
    ctx.beginPath()
    ctx.arc(0, 0, r, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    if (shape === 'plasma') {
      ctx.shadowBlur = 0
      ctx.beginPath()
      ctx.strokeStyle = pr.color
      ctx.globalAlpha = 0.95
      ctx.lineWidth = Math.max(1.5, 1.8 * s)
      ctx.arc(0, 0, r * 1.28, 0, Math.PI * 2)
      ctx.stroke()
      ctx.globalAlpha = 1
    }
  }

  ctx.shadowBlur = 0
  ctx.fillStyle = HAZARD.core
  ctx.beginPath()
  ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

export function renderWorld(
  ctx: CanvasRenderingContext2D,
  world: World,
  viewW: number,
  viewH: number,
  settings: Settings,
  stars: { x: number; y: number; z: number }[],
  dpr = 1,
): void {
  const cam = makeCamera(world, viewW, viewH, settings)
  const sector = SECTORS[world.sectorId]
  const reduced = settings.reducedMotion
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.fillStyle = '#05010a'
  ctx.fillRect(0, 0, viewW, viewH)

  const g = ctx.createRadialGradient(viewW * 0.5, viewH * 0.42, 16, viewW * 0.5, viewH * 0.5, Math.max(viewW, viewH) * 0.78)
  g.addColorStop(0, '#1a0b2a')
  g.addColorStop(0.45, '#0b0616')
  g.addColorStop(1, '#04010a')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, viewW, viewH)

  drawNebula(ctx, viewW * 0.2, viewH * 0.26, Math.min(viewW, viewH) * 0.46, hexAlpha(sector.tint, 0.34), hexAlpha(sector.tint, 0.12))
  drawNebula(ctx, viewW * 0.8, viewH * 0.72, Math.min(viewW, viewH) * 0.42, 'rgba(255, 60, 200, 0.28)', 'rgba(120, 40, 180, 0.1)')

  ctx.save()
  for (const s of stars) {
    const parallax = 0.08 + s.z * 0.22
    const px = ((s.x - cam.x * parallax) % viewW + viewW) % viewW
    const py = ((s.y - cam.y * parallax) % viewH + viewH) % viewH
    const size = s.z > 0.82 ? 2.2 : s.z > 0.55 ? 1.5 : 1
    ctx.fillStyle = `rgba(${s.z > 0.7 ? '210, 245, 255' : '150, 190, 220'}, ${0.22 + s.z * 0.62})`
    ctx.fillRect(px, py, size, size)
  }
  ctx.restore()

  ctx.save()
  ctx.strokeStyle = 'rgba(0, 255, 240, 0.045)'
  ctx.lineWidth = 1
  const grid = 80 * cam.scale
  const ox = ((-cam.x * cam.scale + viewW / 2) % grid + grid) % grid
  const oy = ((-cam.y * cam.scale + viewH / 2) % grid + grid) % grid
  for (let x = ox; x < viewW; x += grid) {
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x, viewH)
    ctx.stroke()
  }
  for (let y = oy; y < viewH; y += grid) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(viewW, y)
    ctx.stroke()
  }
  ctx.restore()

  ctx.save()
  ctx.shadowBlur = reduced ? 0 : 8

  for (const t of world.telegraphs) {
    const a = Math.max(0.28, t.life / t.maxLife)
    if (t.kind === 'ring') {
      ctx.globalAlpha = a
      ctx.beginPath()
      ctx.strokeStyle = t.color
      ctx.lineWidth = t.width
      ctx.arc(sx(cam, t.x, viewW), sy(cam, t.y, viewH), t.r * cam.scale, 0, Math.PI * 2)
      ctx.stroke()
      ctx.globalAlpha = a * 0.18
      ctx.fillStyle = t.color
      ctx.fill()
      ctx.globalAlpha = 1
    } else if (t.kind === 'beam' || t.kind === 'line' || t.kind === 'charge') {
      drawBeamLine(
        ctx,
        cam,
        viewW,
        viewH,
        t.x,
        t.y,
        t.x2,
        t.y2,
        t.width,
        t.color,
        a,
        false,
        reduced,
        t.owner < 0,
      )
    }
  }

  for (const beam of world.beams) {
    const a = Math.max(0.2, beam.life / beam.maxLife)
    drawBeamLine(ctx, cam, viewW, viewH, beam.x, beam.y, beam.x2, beam.y2, beam.width, beam.color, a, true, reduced, false)
  }

  for (const h of world.hazards) {
    if (h.friendly) continue
    ctx.beginPath()
    ctx.strokeStyle = h.color
    ctx.fillStyle = h.color
    ctx.globalAlpha = 0.2
    ctx.arc(sx(cam, h.x, viewW), sy(cam, h.y, viewH), h.r * cam.scale, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalAlpha = 0.92
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.globalAlpha = 1
  }

  for (const pickup of world.pickups) {
    drawXpCrystal(ctx, cam, pickup, viewW, viewH, reduced)
  }

  for (const e of world.enemies) {
    drawEnemy(ctx, cam, e, viewW, viewH, reduced)
  }

  const p = world.player
  const ship = SHIPS[world.shipId]
  ctx.save()
  ctx.strokeStyle = ship.color
  ctx.lineCap = 'round'
  ctx.lineWidth = 3
  ctx.beginPath()
  for (let i = 0; i < p.trail.length; i++) {
    const pt = p.trail[i]
    if (!pt) continue
    const x = sx(cam, pt.x, viewW)
    const y = sy(cam, pt.y, viewH)
    ctx.globalAlpha = (i / Math.max(1, p.trail.length)) * 0.45
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.stroke()
  ctx.restore()

  for (const o of world.orbiters) {
    const x = p.x + Math.cos(o.angle) * o.dist
    const y = p.y + Math.sin(o.angle) * o.dist
    ctx.save()
    ctx.translate(sx(cam, x, viewW), sy(cam, y, viewH))
    ctx.rotate(o.angle)
    ctx.fillStyle = o.kind === 'blade' ? WEAPONS.blades.color : WEAPONS.drones.color
    ctx.shadowColor = ctx.fillStyle
    ctx.shadowBlur = reduced ? 0 : 10
    if (o.kind === 'blade') {
      ctx.beginPath()
      ctx.moveTo(12 * cam.scale, 0)
      ctx.lineTo(-8 * cam.scale, 3.4 * cam.scale)
      ctx.lineTo(-10 * cam.scale, 0)
      ctx.lineTo(-8 * cam.scale, -3.4 * cam.scale)
      ctx.closePath()
      ctx.fill()
    } else {
      ctx.beginPath()
      ctx.moveTo(8 * cam.scale, 0)
      ctx.lineTo(-6 * cam.scale, 5 * cam.scale)
      ctx.lineTo(-3 * cam.scale, 0)
      ctx.lineTo(-6 * cam.scale, -5 * cam.scale)
      ctx.closePath()
      ctx.fill()
    }
    ctx.restore()
  }

  const beam = p.weapons.find((w) => w.id === 'beam')
  if (beam) {
    const range = beam.evolved ? 260 : 170 + beam.level * 12
    drawBeamLine(
      ctx,
      cam,
      viewW,
      viewH,
      p.x,
      p.y,
      p.x + Math.cos(p.aim) * range,
      p.y + Math.sin(p.aim) * range,
      beam.evolved ? 12 : 8,
      WEAPONS.beam.color,
      0.95,
      true,
      reduced,
      true,
    )
  }

  for (const h of world.hazards) {
    if (!h.friendly) continue
    ctx.beginPath()
    ctx.strokeStyle = h.color
    ctx.fillStyle = h.color
    ctx.globalAlpha = 0.16
    ctx.arc(sx(cam, h.x, viewW), sy(cam, h.y, viewH), h.r * cam.scale, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalAlpha = 0.78
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.globalAlpha = 1
  }

  for (const m of world.mines) {
    ctx.beginPath()
    glowStroke(ctx, WEAPONS.mines.color, 2, reduced ? 0 : 8)
    ctx.arc(sx(cam, m.x, viewW), sy(cam, m.y, viewH), m.r * cam.scale, 0, Math.PI * 2)
    ctx.stroke()
    ctx.beginPath()
    ctx.fillStyle = WEAPONS.mines.color
    ctx.globalAlpha = 0.28
    ctx.arc(sx(cam, m.x, viewW), sy(cam, m.y, viewH), m.r * 0.45 * cam.scale, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalAlpha = 1
  }

  drawShip(ctx, cam, world, viewW, viewH, reduced)

  for (const pr of world.projectiles) {
    if (!pr.friendly) continue
    drawPlayerProjectile(ctx, cam, pr, viewW, viewH, reduced)
  }

  for (const pr of world.projectiles) {
    if (pr.friendly) continue
    drawEnemyProjectile(ctx, cam, pr, viewW, viewH, world.time, reduced)
  }

  for (const pt of world.particles) {
    const a = Math.max(0, pt.life / pt.maxLife)
    ctx.globalAlpha = a
    ctx.strokeStyle = pt.color
    ctx.fillStyle = pt.color
    ctx.shadowColor = pt.color
    ctx.shadowBlur = reduced ? 0 : 8
    if (pt.kind === 'ring') {
      ctx.beginPath()
      ctx.lineWidth = 2.4
      ctx.arc(sx(cam, pt.x, viewW), sy(cam, pt.y, viewH), pt.size * (1.25 - a) * cam.scale * 2.4, 0, Math.PI * 2)
      ctx.stroke()
    } else if (pt.kind === 'flash') {
      ctx.beginPath()
      ctx.arc(sx(cam, pt.x, viewW), sy(cam, pt.y, viewH), pt.size * (1.4 - a * 0.4) * cam.scale, 0, Math.PI * 2)
      ctx.fill()
    } else {
      ctx.beginPath()
      ctx.arc(sx(cam, pt.x, viewW), sy(cam, pt.y, viewH), Math.max(1.1, pt.size * 0.55), 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1
  }
  ctx.shadowBlur = 0

  ctx.font = `700 ${Math.max(12, 14 * cam.scale)}px Rajdhani, sans-serif`
  ctx.textAlign = 'center'
  for (const n of world.numbers) {
    ctx.globalAlpha = Math.max(0, n.life / 0.55)
    ctx.fillStyle = n.color
    ctx.shadowColor = n.crit ? '#ffe08a' : '#7af7ff'
    ctx.shadowBlur = reduced ? 0 : 8
    ctx.fillText(String(n.value), sx(cam, n.x, viewW), sy(cam, n.y, viewH))
    ctx.globalAlpha = 1
  }

  ctx.restore()
  ctx.shadowBlur = 0

  drawHitFeedback(ctx, world, viewW, viewH, reduced)

  const boss = livingBoss(world)
  if (boss) {
    const bw = Math.min(420, viewW * 0.72)
    const x = (viewW - bw) / 2
    const y = 58
    ctx.fillStyle = 'rgba(0,0,0,0.5)'
    ctx.fillRect(x, y, bw, 12)
    ctx.fillStyle = boss.color
    ctx.fillRect(x, y, bw * Math.max(0, boss.hp / boss.maxHp), 12)
    ctx.strokeStyle = boss.color
    ctx.strokeRect(x + 0.5, y + 0.5, bw, 12)
  }

  ctx.fillStyle = sector.tint
  ctx.globalAlpha = 0.07
  ctx.fillRect(0, 0, viewW, viewH)
  ctx.globalAlpha = 1
}

function hexAlpha(hex: string, alpha: number): string {
  const raw = hex.replace('#', '')
  const full = raw.length === 3 ? raw.split('').map((c) => c + c).join('') : raw
  const n = Number.parseInt(full, 16)
  if (!Number.isFinite(n)) return `rgba(0, 255, 240, ${alpha})`
  const r = (n >> 16) & 255
  const g = (n >> 8) & 255
  const b = n & 255
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

function drawNebula(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  inner: string,
  mid: string,
): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius)
  g.addColorStop(0, inner)
  g.addColorStop(0.38, mid)
  g.addColorStop(0.72, mid.replace(/[\d.]+\)$/, '0.04)'))
  g.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, Math.PI * 2)
  ctx.fill()
}

function drawHitFeedback(
  ctx: CanvasRenderingContext2D,
  world: World,
  viewW: number,
  viewH: number,
  reduced: boolean,
): void {
  const p = world.player
  const vignette = world.hitVignette
  if (vignette <= 0 && (p.hitFlash <= 0 || reduced)) return
  const hull = world.hitKind === 'hull'
  const pulse = reduced ? 0.62 : 0.78 + Math.min(1, p.hitFlash / 0.38) * 0.35
  const edge = Math.min(0.95, (hull ? 1 : 0.78) * Math.max(vignette, reduced ? vignette * 0.7 : p.hitFlash) * pulse)
  const inner = Math.min(viewW, viewH) * (reduced ? 0.4 : 0.22)
  const outer = Math.max(viewW, viewH) * 0.78
  const vg = ctx.createRadialGradient(viewW * 0.5, viewH * 0.5, inner, viewW * 0.5, viewH * 0.5, outer)
  vg.addColorStop(0, 'rgba(160, 0, 24, 0)')
  vg.addColorStop(0.55, `rgba(210, 16, 48, ${edge * 0.28})`)
  vg.addColorStop(1, `rgba(${hull ? '170, 0, 22' : '110, 30, 90'}, ${edge})`)
  ctx.fillStyle = vg
  ctx.fillRect(0, 0, viewW, viewH)
  if (!reduced && p.hitFlash > 0) {
    ctx.fillStyle = hull ? `rgba(255, 36, 64, ${p.hitFlash * 0.5})` : `rgba(210, 180, 255, ${p.hitFlash * 0.32})`
    ctx.fillRect(0, 0, viewW, viewH)
  }
  if (vignette > 0.08) {
    ctx.save()
    ctx.strokeStyle = hull ? `rgba(255, 48, 72, ${Math.min(0.9, vignette)})` : `rgba(200, 170, 255, ${Math.min(0.75, vignette)})`
    ctx.lineWidth = hull ? 10 : 7
    ctx.strokeRect(4, 4, viewW - 8, viewH - 8)
    ctx.restore()
  }
}

function drawShip(
  ctx: CanvasRenderingContext2D,
  cam: Camera,
  world: World,
  viewW: number,
  viewH: number,
  reduced: boolean,
): void {
  const p = world.player
  const ship = SHIPS[world.shipId]
  const thrust = Math.min(1, Math.hypot(p.vx, p.vy) / Math.max(40, p.speed))
  ctx.save()
  ctx.translate(sx(cam, p.x, viewW), sy(cam, p.y, viewH))
  ctx.rotate(p.facing + Math.PI / 2)
  ctx.scale(cam.scale, cam.scale)
  ctx.shadowColor = ship.color
  ctx.shadowBlur = reduced ? 0 : 16

  ctx.fillStyle = `rgba(255, 154, 60, ${0.35 + thrust * 0.5})`
  ctx.beginPath()
  ctx.moveTo(-3.2, 12)
  ctx.lineTo(0, 18 + thrust * 10 + (reduced ? 0 : Math.random() * 3))
  ctx.lineTo(3.2, 12)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = `rgba(122, 247, 255, ${0.25 + thrust * 0.45})`
  ctx.beginPath()
  ctx.moveTo(-1.6, 12)
  ctx.lineTo(0, 16 + thrust * 7)
  ctx.lineTo(1.6, 12)
  ctx.closePath()
  ctx.fill()

  ctx.fillStyle = p.hitFlash > 0 ? '#ffffff' : ship.color
  ctx.beginPath()
  if (world.shipId === 'aegis') {
    ctx.moveTo(0, -17)
    ctx.lineTo(15, -6)
    ctx.lineTo(17, 8)
    ctx.lineTo(10, 15)
    ctx.lineTo(-10, 15)
    ctx.lineTo(-17, 8)
    ctx.lineTo(-15, -6)
  } else if (world.shipId === 'specter') {
    ctx.moveTo(0, -19)
    ctx.lineTo(8, -4)
    ctx.lineTo(14, 10)
    ctx.lineTo(4, 6)
    ctx.lineTo(0, 12)
    ctx.lineTo(-4, 6)
    ctx.lineTo(-14, 10)
    ctx.lineTo(-8, -4)
  } else {
    ctx.moveTo(0, -19)
    ctx.lineTo(7, -6)
    ctx.lineTo(13, 12)
    ctx.lineTo(4, 8)
    ctx.lineTo(0, 14)
    ctx.lineTo(-4, 8)
    ctx.lineTo(-13, 12)
    ctx.lineTo(-7, -6)
  }
  ctx.closePath()
  ctx.fill()

  ctx.fillStyle = 'rgba(5, 8, 18, 0.55)'
  ctx.beginPath()
  ctx.moveTo(0, -10)
  ctx.lineTo(4.5, 2)
  ctx.lineTo(-4.5, 2)
  ctx.closePath()
  ctx.fill()

  ctx.fillStyle = ship.accent
  ctx.beginPath()
  ctx.moveTo(0, -9)
  ctx.lineTo(3.2, 2)
  ctx.lineTo(-3.2, 2)
  ctx.closePath()
  ctx.fill()

  ctx.strokeStyle = 'rgba(255,255,255,0.35)'
  ctx.lineWidth = 1.1
  ctx.beginPath()
  ctx.moveTo(-6, 4)
  ctx.lineTo(6, 4)
  ctx.stroke()
  ctx.restore()

  if (p.shield > 0) {
    ctx.beginPath()
    ctx.strokeStyle = '#c8b6ff'
    ctx.globalAlpha = 0.6
    ctx.lineWidth = 2
    ctx.shadowColor = '#c8b6ff'
    ctx.shadowBlur = reduced ? 0 : 12
    ctx.arc(sx(cam, p.x, viewW), sy(cam, p.y, viewH), (p.radius + 9) * cam.scale, 0, Math.PI * 2)
    ctx.stroke()
    ctx.globalAlpha = 1
    ctx.shadowBlur = 0
  }
}

function drawEnemy(
  ctx: CanvasRenderingContext2D,
  cam: Camera,
  e: World['enemies'][0],
  viewW: number,
  viewH: number,
  reduced: boolean,
): void {
  ctx.save()
  ctx.translate(sx(cam, e.x, viewW), sy(cam, e.y, viewH))
  ctx.scale(cam.scale, cam.scale)
  ctx.shadowColor = e.color
  ctx.shadowBlur = reduced ? 0 : 12
  const fill = e.flash > 0 ? '#ffffff' : e.color
  ctx.strokeStyle = fill
  ctx.fillStyle = fill
  ctx.lineWidth = 1.6
  ctx.beginPath()
  if (e.boss && e.kind === 'monolith') {
    ctx.rect(-e.radius, -e.radius * 0.7, e.radius * 2, e.radius * 1.4)
    ctx.globalAlpha = 0.28
    ctx.fill()
    ctx.globalAlpha = 1
    ctx.stroke()
    ctx.strokeRect(-e.radius * 0.4, -e.radius * 0.3, e.radius * 0.8, e.radius * 0.6)
    ctx.fillStyle = '#ffe08a'
    ctx.fillRect(-6, -6, 12, 12)
  } else if (e.boss) {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + e.angle
      const x = Math.cos(a) * e.radius
      const y = Math.sin(a) * e.radius
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.closePath()
    ctx.globalAlpha = 0.3
    ctx.fill()
    ctx.globalAlpha = 1
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(0, 0, e.radius * 0.28, 0, Math.PI * 2)
    ctx.fill()
  } else if (e.kind === 'swarmer') {
    ctx.moveTo(0, -e.radius)
    ctx.lineTo(e.radius * 0.9, e.radius * 0.85)
    ctx.lineTo(0, e.radius * 0.35)
    ctx.lineTo(-e.radius * 0.9, e.radius * 0.85)
    ctx.closePath()
    ctx.globalAlpha = 0.85
    ctx.fill()
    ctx.globalAlpha = 1
  } else if (e.kind === 'needle') {
    ctx.moveTo(0, -e.radius * 1.15)
    ctx.lineTo(e.radius * 0.7, 0)
    ctx.lineTo(0, e.radius)
    ctx.lineTo(-e.radius * 0.7, 0)
    ctx.closePath()
    ctx.globalAlpha = 0.88
    ctx.fill()
    ctx.globalAlpha = 1
  } else if (e.kind === 'mortar') {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 6
      const x = Math.cos(a) * e.radius
      const y = Math.sin(a) * e.radius
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.closePath()
    ctx.globalAlpha = 0.8
    ctx.fill()
    ctx.globalAlpha = 1
    ctx.fillStyle = '#05010a'
    ctx.beginPath()
    ctx.arc(0, 0, e.radius * 0.32, 0, Math.PI * 2)
    ctx.fill()
  } else if (e.kind === 'interceptor') {
    ctx.moveTo(e.radius * 1.15, 0)
    ctx.lineTo(-e.radius * 0.2, e.radius * 0.75)
    ctx.lineTo(-e.radius, e.radius * 0.35)
    ctx.lineTo(-e.radius * 0.35, 0)
    ctx.lineTo(-e.radius, -e.radius * 0.35)
    ctx.lineTo(-e.radius * 0.2, -e.radius * 0.75)
    ctx.closePath()
    ctx.globalAlpha = 0.88
    ctx.fill()
    ctx.globalAlpha = 1
  } else {
    ctx.moveTo(-e.radius, -e.radius * 0.35)
    ctx.lineTo(e.radius * 0.2, -e.radius * 0.35)
    ctx.lineTo(e.radius * 1.35, 0)
    ctx.lineTo(e.radius * 0.2, e.radius * 0.35)
    ctx.lineTo(-e.radius, e.radius * 0.35)
    ctx.closePath()
    ctx.globalAlpha = 0.9
    ctx.fill()
    ctx.globalAlpha = 1
    ctx.fillStyle = '#05010a'
    ctx.fillRect(e.radius * 0.15, -1.4, e.radius * 0.9, 2.8)
  }
  if (e.shield > 0) {
    ctx.beginPath()
    ctx.strokeStyle = '#9ad0ff'
    ctx.arc(0, 0, e.radius + 6, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.restore()
}

export function drawSticks(
  ctx: CanvasRenderingContext2D,
  move: { ox: number; oy: number; x: number; y: number } | null,
  aim: { ox: number; oy: number; x: number; y: number } | null,
  dpr: number,
): void {
  const draw = (s: { ox: number; oy: number; x: number; y: number }, color: string) => {
    ctx.beginPath()
    ctx.strokeStyle = color
    ctx.globalAlpha = 0.45
    ctx.lineWidth = 2 * dpr
    ctx.arc(s.ox * dpr, s.oy * dpr, 58 * dpr, 0, Math.PI * 2)
    ctx.stroke()
    ctx.beginPath()
    ctx.fillStyle = color
    ctx.globalAlpha = 0.7
    ctx.arc(s.x * dpr, s.y * dpr, 22 * dpr, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalAlpha = 1
  }
  if (move) draw(move, '#00fff0')
  if (aim) draw(aim, '#ff3cc8')
}
