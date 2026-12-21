export function clamp(v: number, a: number, b: number): number {
  return Math.max(a, Math.min(b, v))
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

export function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(bx - ax, by - ay)
}

export function len(x: number, y: number): number {
  return Math.hypot(x, y)
}

export function norm(x: number, y: number): { x: number; y: number } {
  const l = Math.hypot(x, y)
  if (l < 1e-6) return { x: 0, y: 0 }
  return { x: x / l, y: y / l }
}

export function ang(x: number, y: number): number {
  return Math.atan2(y, x)
}

export function approach(cur: number, target: number, maxDelta: number): number {
  if (cur < target) return Math.min(target, cur + maxDelta)
  return Math.max(target, cur - maxDelta)
}

export function wrapAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2
  while (a < -Math.PI) a += Math.PI * 2
  return a
}

export function circlesHit(ax: number, ay: number, ar: number, bx: number, by: number, br: number): boolean {
  const r = ar + br
  const dx = bx - ax
  const dy = by - ay
  return dx * dx + dy * dy <= r * r
}

export function pointSegDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax
  const dy = by - ay
  const l2 = dx * dx + dy * dy
  if (l2 < 1e-6) return dist(px, py, ax, ay)
  let t = ((px - ax) * dx + (py - ay) * dy) / l2
  t = clamp(t, 0, 1)
  return dist(px, py, ax + dx * t, ay + dy * t)
}

/** Far intersection of a ray with an axis-aligned rectangle, or null if it misses. */
export function rayRectExit(
  ox: number,
  oy: number,
  dx: number,
  dy: number,
  left: number,
  top: number,
  right: number,
  bottom: number,
): { x: number; y: number; t: number } | null {
  let tmin = -Infinity
  let tmax = Infinity

  if (Math.abs(dx) < 1e-8) {
    if (ox < left || ox > right) return null
  } else {
    let t1 = (left - ox) / dx
    let t2 = (right - ox) / dx
    if (t1 > t2) {
      const tmp = t1
      t1 = t2
      t2 = tmp
    }
    tmin = Math.max(tmin, t1)
    tmax = Math.min(tmax, t2)
  }

  if (Math.abs(dy) < 1e-8) {
    if (oy < top || oy > bottom) return null
  } else {
    let t1 = (top - oy) / dy
    let t2 = (bottom - oy) / dy
    if (t1 > t2) {
      const tmp = t1
      t1 = t2
      t2 = tmp
    }
    tmin = Math.max(tmin, t1)
    tmax = Math.min(tmax, t2)
  }

  if (tmax < tmin || tmax < 0) return null
  return { x: ox + dx * tmax, y: oy + dy * tmax, t: tmax }
}

export function cameraScale(viewW: number, viewH: number, zoom: 'close' | 'normal' | 'wide'): number {
  const short = Math.min(viewW, viewH)
  const base = short < 520 ? short / 500 : short / 720
  const zoomMul = zoom === 'close' ? 1.22 : zoom === 'wide' ? 0.78 : 1
  return base * zoomMul
}

export function viewportWorldBounds(
  camX: number,
  camY: number,
  viewW: number,
  viewH: number,
  scale: number,
): { left: number; top: number; right: number; bottom: number } {
  const halfW = viewW / (2 * Math.max(0.05, scale))
  const halfH = viewH / (2 * Math.max(0.05, scale))
  return {
    left: camX - halfW,
    right: camX + halfW,
    top: camY - halfH,
    bottom: camY + halfH,
  }
}
