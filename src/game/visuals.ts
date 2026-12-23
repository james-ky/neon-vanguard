/** Combat readability contract: enemy threats, friendly fire, and XP loot. */

export const HAZARD = {
  crimson: '#ff2a4a',
  orangeRed: '#ff5a2a',
  magenta: '#ff2e93',
  core: '#fff5f7',
  halo: 'rgba(22, 0, 8, 0.94)',
  ring: 'rgba(48, 0, 14, 0.88)',
} as const

export const FRIENDLY = {
  cyan: '#38f2ff',
  ice: '#7dd3fc',
  whiteCyan: '#d7f6ff',
  mint: '#6affd8',
  violet: '#b8a4ff',
  drone: '#9ad0ff',
} as const

export const XP_CRYSTAL = {
  small: '#34d399',
  medium: '#2dd4bf',
  large: '#e8c547',
  edge: 'rgba(3, 16, 12, 0.94)',
  glint: '#f4fffb',
  facet: 'rgba(255, 255, 255, 0.38)',
} as const

export const COMBAT_DRAW_ORDER = [
  'xpPickups',
  'enemies',
  'playerShip',
  'playerProjectiles',
  'enemyProjectiles',
] as const

export type EnemyProjectileKind = 'needle' | 'snipe' | 'pod' | 'spiral'
export type EnemyProjectileShape = 'orb' | 'diamond' | 'plasma'

export const ENEMY_PROJECTILE_COLORS: Record<EnemyProjectileKind, string> = {
  needle: HAZARD.magenta,
  snipe: HAZARD.crimson,
  pod: HAZARD.orangeRed,
  spiral: HAZARD.magenta,
}

export const ENEMY_PROJECTILE_SHAPES: Record<EnemyProjectileKind, EnemyProjectileShape> = {
  needle: 'orb',
  snipe: 'diamond',
  pod: 'plasma',
  spiral: 'orb',
}

export interface Rgb {
  r: number
  g: number
  b: number
}

export function parseHex(hex: string): Rgb | null {
  const raw = hex.replace('#', '').trim()
  const full = raw.length === 3 ? raw.split('').map((c) => c + c).join('') : raw
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return null
  const n = Number.parseInt(full, 16)
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 }
}

export function isHazardColor(hex: string): boolean {
  const c = parseHex(hex)
  if (!c) return false
  const { r, g, b } = c
  if (r < 220) return false
  const crimsonOrOrange = g <= 140 && b <= 160
  const magenta = b >= 120 && g <= 90
  return crimsonOrOrange || magenta
}

export function isWarmCombatColor(hex: string): boolean {
  const c = parseHex(hex)
  if (!c) return false
  if (isHazardColor(hex)) return true
  return c.r >= 220 && c.b <= 100 && c.g >= 80
}

export function isCoolFriendlyColor(hex: string): boolean {
  const c = parseHex(hex)
  if (!c) return false
  if (isWarmCombatColor(hex) || isHazardColor(hex)) return false
  const { r, g, b } = c
  const cyanFamily = b >= 180 && g >= 140 && r <= 220
  const violetFamily = b >= 180 && r >= 140 && r <= 210 && g <= 190
  const whiteCyan = r >= 200 && g >= 230 && b >= 230
  return cyanFamily || violetFamily || whiteCyan
}

export function enemyProjectileColor(kind: string): string {
  if (kind === 'snipe') return ENEMY_PROJECTILE_COLORS.snipe
  if (kind === 'pod') return ENEMY_PROJECTILE_COLORS.pod
  if (kind === 'spiral') return ENEMY_PROJECTILE_COLORS.spiral
  return ENEMY_PROJECTILE_COLORS.needle
}

export function enemyProjectileShape(kind: string): EnemyProjectileShape {
  if (kind === 'snipe') return ENEMY_PROJECTILE_SHAPES.snipe
  if (kind === 'pod') return ENEMY_PROJECTILE_SHAPES.pod
  if (kind === 'spiral') return ENEMY_PROJECTILE_SHAPES.spiral
  return ENEMY_PROJECTILE_SHAPES.needle
}

export interface XpCrystalStyle {
  color: string
  height: number
  width: number
  glow: number
}

export function xpCrystalStyle(value: number): XpCrystalStyle {
  if (value >= 7) return { color: XP_CRYSTAL.large, height: 9.4, width: 5.4, glow: 4.5 }
  if (value >= 4) return { color: XP_CRYSTAL.medium, height: 7.8, width: 4.5, glow: 3.6 }
  return { color: XP_CRYSTAL.small, height: 6.5, width: 3.7, glow: 2.8 }
}

export function playerProjectileIsElongated(kind: string): boolean {
  return kind === 'bolt' || kind === 'missile' || kind === 'rail' || kind === 'flak' || kind === 'pellet'
}
