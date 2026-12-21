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
