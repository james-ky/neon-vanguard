import { SHIPS } from './content'
import type { PassiveId, Player, ShipId, WeaponInst } from './types'

export interface StatInput {
  shipId: ShipId
  hangar: Record<string, number>
  passives: Partial<Record<PassiveId, number>>
  weapons: WeaponInst[]
}

export function rank(map: Record<string, number>, id: string): number {
  return map[id] ?? 0
}

export function passiveLevel(passives: Partial<Record<PassiveId, number>>, id: PassiveId): number {
  return passives[id] ?? 0
}

export function computeDerived(input: StatInput): {
  maxHp: number
  speed: number
  armor: number
  damageMul: number
  fireMul: number
  crit: number
  magnet: number
  xpMul: number
  skillCdMax: number
  maxShield: number
  extraProjectiles: number
} {
  const ship = SHIPS[input.shipId]
  const p = input.passives
  const h = input.hangar
  const maxHp = ship.hp + rank(h, 'hull') * 12 + passiveLevel(p, 'plating') * 14
  const speed = ship.speed * (1 + rank(h, 'thrusters') * 0.06 + passiveLevel(p, 'afterburners') * 0.07)
  const armor = Math.min(0.45, ship.armor + passiveLevel(p, 'plating') * 0.03)
  const damageMul = 1 + rank(h, 'firepower') * 0.07 + passiveLevel(p, 'overcharge') * 0.1
  const fireMul = 1 + rank(h, 'cycle') * 0.05 + passiveLevel(p, 'coolant') * 0.08
  const crit = Math.min(0.65, ship.crit + passiveLevel(p, 'targeting') * 0.06)
  const magnet = ship.magnet + rank(h, 'coils') * 10 + passiveLevel(p, 'magnet') * 16
  const xpMul = 1 + passiveLevel(p, 'amplifier') * 0.1
  const skillCdMax = Math.max(1.4, 4.2 * (1 - passiveLevel(p, 'capacitor') * 0.08))
  const maxShield = rank(h, 'plating') * 8 + passiveLevel(p, 'barrier') * 12
  const extraProjectiles = Math.floor(passiveLevel(p, 'rack') / 2)
  return { maxHp, speed, armor, damageMul, fireMul, crit, magnet, xpMul, skillCdMax, maxShield, extraProjectiles }
}

export function refreshPlayerStats(
  player: Player,
  shipId: ShipId,
  hangar: Record<string, number>,
  healFromPlating = false,
): void {
  const before = player.maxHp
  const d = computeDerived({ shipId, hangar, passives: player.passives, weapons: player.weapons })
  player.maxHp = d.maxHp
  if (healFromPlating && d.maxHp > before) player.hp += d.maxHp - before
  player.hp = Math.min(player.hp, player.maxHp)
  player.speed = d.speed
  player.armor = d.armor
  player.damageMul = d.damageMul
  player.fireMul = d.fireMul
  player.crit = d.crit
  player.magnet = d.magnet
  player.xpMul = d.xpMul
  player.skillCdMax = d.skillCdMax
  if (d.maxShield > player.maxShield) player.shield += d.maxShield - player.maxShield
  player.maxShield = d.maxShield
  player.shield = Math.min(player.shield, player.maxShield)
}
