import { SHIPS } from './content'
import type { PassiveId, Player, ShipId, WeaponInst } from './types'

export interface StatInput {
  shipId: ShipId
  hangar: Record<string, number>
  passives: Partial<Record<PassiveId, number>>
  passivePower?: Partial<Record<PassiveId, number>>
  weapons: WeaponInst[]
}

export function rank(map: Record<string, number>, id: string): number {
  return map[id] ?? 0
}

export function passiveLevel(passives: Partial<Record<PassiveId, number>>, id: PassiveId): number {
  return passives[id] ?? 0
}

export function passivePowerOf(
  passives: Partial<Record<PassiveId, number>>,
  power: Partial<Record<PassiveId, number>> | undefined,
  id: PassiveId,
): number {
  if (power && power[id] != null) return power[id] ?? 0
  return passiveLevel(passives, id)
}

export function computeDerived(input: StatInput): {
  maxHp: number
  speed: number
  armor: number
  damageMul: number
  fireMul: number
  crit: number
  critMul: number
  magnet: number
  xpMul: number
  skillCdMax: number
  maxShield: number
  extraProjectiles: number
} {
  const ship = SHIPS[input.shipId]
  const p = input.passives
  const pow = (id: PassiveId) => passivePowerOf(p, input.passivePower, id)
  const h = input.hangar
  const maxHp = ship.hp + rank(h, 'hull') * 12 + pow('plating') * 14
  const speed = ship.speed * (1 + rank(h, 'thrusters') * 0.06 + pow('afterburners') * 0.07)
  const armor = Math.min(0.45, ship.armor + pow('plating') * 0.03)
  const damageMul = 1 + rank(h, 'firepower') * 0.07 + pow('overcharge') * 0.1
  const fireMul = 1 + rank(h, 'cycle') * 0.05 + pow('coolant') * 0.08
  const crit = Math.min(0.65, ship.crit + pow('targeting') * 0.06)
  const magnet = ship.magnet + rank(h, 'coils') * 10 + pow('magnet') * 16
  const xpMul = 1 + pow('amplifier') * 0.1
  const skillCdMax = Math.max(1.4, 4.2 * (1 - pow('capacitor') * 0.08))
  const maxShield = rank(h, 'plating') * 8 + pow('barrier') * 12
  const extraProjectiles = Math.floor(pow('rack') / 2)
  return { maxHp, speed, armor, damageMul, fireMul, crit, critMul: 1.75, magnet, xpMul, skillCdMax, maxShield, extraProjectiles }
}

export function refreshPlayerStats(
  player: Player,
  shipId: ShipId,
  hangar: Record<string, number>,
  healFromPlating = false,
): void {
  const before = player.maxHp
  const d = computeDerived({
    shipId,
    hangar,
    passives: player.passives,
    passivePower: player.passivePower,
    weapons: player.weapons,
  })
  player.maxHp = d.maxHp
  if (healFromPlating && d.maxHp > before) player.hp += d.maxHp - before
  player.hp = Math.min(player.hp, player.maxHp)
  player.speed = d.speed
  player.armor = d.armor
  player.damageMul = d.damageMul
  player.fireMul = d.fireMul
  player.crit = d.crit
  player.critMul = d.critMul
  player.magnet = d.magnet
  player.xpMul = d.xpMul
  player.skillCdMax = d.skillCdMax
  if (d.maxShield > player.maxShield) player.shield += d.maxShield - player.maxShield
  player.maxShield = d.maxShield
  player.shield = Math.min(player.shield, player.maxShield)
}
