import { SECTORS, SHIPS, WEAPONS } from './content'
import { livingBoss } from './world'
import type { Settings, World } from './types'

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
  const short = Math.min(w, h)
  const base = short < 520 ? short / 500 : short / 720
  const scale = base * zoomScale(settings.zoom)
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

function glowStroke(ctx: CanvasRenderingContext2D, color: string, width: number): void {
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.shadowColor = color
  ctx.shadowBlur = 12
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
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.fillStyle = '#05010a'
  ctx.fillRect(0, 0, viewW, viewH)

  const g = ctx.createRadialGradient(viewW * 0.5, viewH * 0.45, 20, viewW * 0.5, viewH * 0.5, Math.max(viewW, viewH) * 0.7)
  g.addColorStop(0, '#12081c')
  g.addColorStop(1, '#05010a')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, viewW, viewH)

  ctx.save()
  for (const s of stars) {
    const px = ((s.x - cam.x * s.z * 0.15) % viewW + viewW) % viewW
    const py = ((s.y - cam.y * s.z * 0.15) % viewH + viewH) % viewH
    ctx.fillStyle = `rgba(180, 240, 255, ${0.25 + s.z * 0.5})`
    ctx.fillRect(px, py, s.z > 0.7 ? 2 : 1, s.z > 0.7 ? 2 : 1)
  }
  ctx.restore()

  ctx.save()
  ctx.strokeStyle = 'rgba(0, 255, 240, 0.05)'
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
  ctx.shadowBlur = settings.reducedMotion ? 0 : 10

  for (const t of world.telegraphs) {
    const a = Math.max(0.25, t.life / t.maxLife)
    ctx.globalAlpha = a
    if (t.kind === 'ring') {
      ctx.beginPath()
      ctx.strokeStyle = t.color
      ctx.lineWidth = t.width
      ctx.arc(sx(cam, t.x, viewW), sy(cam, t.y, viewH), t.r * cam.scale, 0, Math.PI * 2)
      ctx.stroke()
      ctx.globalAlpha = a * 0.18
      ctx.fillStyle = t.color
      ctx.fill()
    } else {
      ctx.beginPath()
      ctx.strokeStyle = t.color
      ctx.lineWidth = (t.kind === 'beam' ? t.width : t.width) * cam.scale * (t.kind === 'line' ? 0.7 : 1)
      ctx.moveTo(sx(cam, t.x, viewW), sy(cam, t.y, viewH))
      ctx.lineTo(sx(cam, t.x2, viewW), sy(cam, t.y2, viewH))
      ctx.stroke()
    }
    ctx.globalAlpha = 1
  }

  for (const h of world.hazards) {
    ctx.beginPath()
    ctx.strokeStyle = h.color
    ctx.fillStyle = h.color
    ctx.globalAlpha = 0.22
    ctx.arc(sx(cam, h.x, viewW), sy(cam, h.y, viewH), h.r * cam.scale, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalAlpha = 0.9
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.globalAlpha = 1
  }

  for (const m of world.mines) {
    ctx.beginPath()
    glowStroke(ctx, WEAPONS.mines.color, 2)
    ctx.arc(sx(cam, m.x, viewW), sy(cam, m.y, viewH), m.r * cam.scale, 0, Math.PI * 2)
    ctx.stroke()
  }

  for (const s of world.pickups) {
    ctx.beginPath()
    ctx.fillStyle = '#7af7ff'
    ctx.shadowColor = '#7af7ff'
    ctx.arc(sx(cam, s.x, viewW), sy(cam, s.y, viewH), 4.2 * cam.scale, 0, Math.PI * 2)
    ctx.fill()
  }

  for (const pr of world.projectiles) {
    ctx.save()
    ctx.translate(sx(cam, pr.x, viewW), sy(cam, pr.y, viewH))
    ctx.rotate(pr.angle)
    ctx.fillStyle = pr.color
    ctx.shadowColor = pr.color
    if (pr.kind === 'rail' || pr.kind === 'snipe') {
      ctx.fillRect(-10 * cam.scale, -2 * cam.scale, 20 * cam.scale, 4 * cam.scale)
    } else if (pr.kind === 'missile') {
      ctx.beginPath()
      ctx.moveTo(7 * cam.scale, 0)
      ctx.lineTo(-5 * cam.scale, 3.5 * cam.scale)
      ctx.lineTo(-5 * cam.scale, -3.5 * cam.scale)
      ctx.closePath()
      ctx.fill()
    } else {
      ctx.beginPath()
      ctx.arc(0, 0, pr.r * cam.scale, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
  }

  for (const e of world.enemies) {
    drawEnemy(ctx, cam, e, viewW, viewH, settings.reducedMotion)
  }

  const p = world.player
  const ship = SHIPS[world.shipId]
  ctx.save()
  ctx.strokeStyle = ship.color
  ctx.globalAlpha = 0.35
  ctx.lineWidth = 2
  ctx.beginPath()
  for (let i = 0; i < p.trail.length; i++) {
    const pt = p.trail[i]
    if (!pt) continue
    const x = sx(cam, pt.x, viewW)
    const y = sy(cam, pt.y, viewH)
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
    if (o.kind === 'blade') {
      ctx.fillRect(-10 * cam.scale, -2.5 * cam.scale, 20 * cam.scale, 5 * cam.scale)
    } else {
      ctx.beginPath()
      ctx.moveTo(8 * cam.scale, 0)
      ctx.lineTo(-6 * cam.scale, 5 * cam.scale)
      ctx.lineTo(-6 * cam.scale, -5 * cam.scale)
      ctx.closePath()
      ctx.fill()
    }
    ctx.restore()
  }

  const beam = p.weapons.find((w) => w.id === 'beam')
  if (beam) {
    const range = beam.evolved ? 260 : 170 + beam.level * 12
    ctx.beginPath()
    glowStroke(ctx, WEAPONS.beam.color, beam.evolved ? 5 : 3)
    ctx.moveTo(sx(cam, p.x, viewW), sy(cam, p.y, viewH))
    ctx.lineTo(sx(cam, p.x + Math.cos(p.aim) * range, viewW), sy(cam, p.y + Math.sin(p.aim) * range, viewH))
    ctx.stroke()
  }

  drawShip(ctx, cam, world, viewW, viewH)

  for (const pt of world.particles) {
    const a = Math.max(0, pt.life / pt.maxLife)
    ctx.globalAlpha = a
    ctx.strokeStyle = pt.color
    ctx.fillStyle = pt.color
    if (pt.kind === 'ring') {
      ctx.beginPath()
      ctx.lineWidth = 2
      ctx.arc(sx(cam, pt.x, viewW), sy(cam, pt.y, viewH), pt.size * (1.2 - a) * cam.scale * 2.2, 0, Math.PI * 2)
      ctx.stroke()
    } else {
      ctx.fillRect(sx(cam, pt.x, viewW), sy(cam, pt.y, viewH), pt.size, pt.size)
    }
    ctx.globalAlpha = 1
  }

  ctx.font = `700 ${Math.max(11, 13 * cam.scale)}px Rajdhani, sans-serif`
  ctx.textAlign = 'center'
  for (const n of world.numbers) {
    ctx.globalAlpha = Math.max(0, n.life / 0.55)
    ctx.fillStyle = n.color
    ctx.fillText(String(n.value), sx(cam, n.x, viewW), sy(cam, n.y, viewH))
    ctx.globalAlpha = 1
  }

  ctx.restore()
  ctx.shadowBlur = 0

  if (p.hitFlash > 0 && !settings.reducedMotion) {
    ctx.fillStyle = `rgba(255, 80, 120, ${p.hitFlash * 0.35})`
    ctx.fillRect(0, 0, viewW, viewH)
  }

  const boss = livingBoss(world)
  if (boss) {
    const bw = Math.min(420, viewW * 0.72)
    const x = (viewW - bw) / 2
    const y = 54
    ctx.fillStyle = 'rgba(0,0,0,0.45)'
    ctx.fillRect(x, y, bw, 12)
    ctx.fillStyle = boss.color
    ctx.fillRect(x, y, bw * Math.max(0, boss.hp / boss.maxHp), 12)
    ctx.strokeStyle = boss.color
    ctx.strokeRect(x, y, bw, 12)
  }

  ctx.fillStyle = sector.tint
  ctx.globalAlpha = 0.08
  ctx.fillRect(0, 0, viewW, viewH)
  ctx.globalAlpha = 1
}

function drawShip(ctx: CanvasRenderingContext2D, cam: Camera, world: World, viewW: number, viewH: number): void {
  const p = world.player
  const ship = SHIPS[world.shipId]
  ctx.save()
  ctx.translate(sx(cam, p.x, viewW), sy(cam, p.y, viewH))
  ctx.rotate(p.facing + Math.PI / 2)
  ctx.scale(cam.scale, cam.scale)
  ctx.shadowColor = ship.color
  ctx.shadowBlur = 16
  ctx.fillStyle = p.hitFlash > 0 ? '#ffffff' : ship.color
  ctx.beginPath()
  if (world.shipId === 'aegis') {
    ctx.moveTo(0, -16)
    ctx.lineTo(16, -4)
    ctx.lineTo(14, 14)
    ctx.lineTo(-14, 14)
    ctx.lineTo(-16, -4)
  } else if (world.shipId === 'specter') {
    ctx.moveTo(0, -18)
    ctx.lineTo(12, 8)
    ctx.lineTo(0, 4)
    ctx.lineTo(-12, 8)
  } else {
    ctx.moveTo(0, -18)
    ctx.lineTo(11, 14)
    ctx.lineTo(0, 8)
    ctx.lineTo(-11, 14)
  }
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = ship.accent
  ctx.beginPath()
  ctx.moveTo(0, -8)
  ctx.lineTo(4, 4)
  ctx.lineTo(-4, 4)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = '#ff9a3c'
  ctx.globalAlpha = 0.8
  ctx.fillRect(-3, 12, 6, 8 + Math.random() * 4)
  ctx.restore()

  if (p.shield > 0) {
    ctx.beginPath()
    ctx.strokeStyle = '#c8b6ff'
    ctx.globalAlpha = 0.55
    ctx.lineWidth = 2
    ctx.arc(sx(cam, p.x, viewW), sy(cam, p.y, viewH), (p.radius + 8) * cam.scale, 0, Math.PI * 2)
    ctx.stroke()
    ctx.globalAlpha = 1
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
  ctx.strokeStyle = e.flash > 0 ? '#ffffff' : e.color
  ctx.fillStyle = e.flash > 0 ? '#ffffff' : e.color
  ctx.lineWidth = 2
  ctx.beginPath()
  if (e.boss && e.kind === 'monolith') {
    ctx.rect(-e.radius, -e.radius * 0.7, e.radius * 2, e.radius * 1.4)
    ctx.stroke()
    ctx.strokeRect(-e.radius * 0.4, -e.radius * 0.3, e.radius * 0.8, e.radius * 0.6)
  } else if (e.boss) {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + e.angle
      const x = Math.cos(a) * e.radius
      const y = Math.sin(a) * e.radius
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.closePath()
    ctx.stroke()
  } else if (e.kind === 'swarmer') {
    ctx.moveTo(0, -e.radius)
    ctx.lineTo(e.radius, e.radius)
    ctx.lineTo(-e.radius, e.radius)
    ctx.closePath()
    ctx.stroke()
  } else if (e.kind === 'needle') {
    ctx.moveTo(0, -e.radius)
    ctx.lineTo(e.radius, 0)
    ctx.lineTo(0, e.radius)
    ctx.lineTo(-e.radius, 0)
    ctx.closePath()
    ctx.stroke()
  } else if (e.kind === 'mortar') {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2
      const x = Math.cos(a) * e.radius
      const y = Math.sin(a) * e.radius
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.closePath()
    ctx.stroke()
  } else if (e.kind === 'interceptor') {
    ctx.moveTo(e.radius, 0)
    ctx.lineTo(-e.radius, e.radius * 0.7)
    ctx.lineTo(-e.radius * 0.3, 0)
    ctx.lineTo(-e.radius, -e.radius * 0.7)
    ctx.closePath()
    ctx.stroke()
  } else {
    ctx.moveTo(-e.radius, 0)
    ctx.lineTo(e.radius * 1.3, 0)
    ctx.moveTo(e.radius * 0.4, -e.radius * 0.6)
    ctx.lineTo(e.radius * 1.3, 0)
    ctx.lineTo(e.radius * 0.4, e.radius * 0.6)
    ctx.stroke()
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
