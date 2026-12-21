import type { Rarity } from './types'
import { Rng } from './rng'

export const RARITIES: Rarity[] = ['common', 'rare', 'epic', 'legendary']

export const RARITY_LABEL: Record<Rarity, string> = {
  common: 'Common',
  rare: 'Rare',
  epic: 'Epic',
  legendary: 'Legendary',
}

export const RARITY_COLOR: Record<Rarity, string> = {
  common: '#9bb4be',
  rare: '#4aa8ff',
  epic: '#c86bff',
  legendary: '#ffb020',
}

export const RARITY_MULT: Record<Rarity, number> = {
  common: 1,
  rare: 1.5,
  epic: 2,
  legendary: 3,
}

export const WEAPON_RARITY_DMG: Record<Rarity, number> = {
  common: 0,
  rare: 0.1,
  epic: 0.18,
  legendary: 0.28,
}

export const WEAPON_RARITY_RANKS: Record<Rarity, number> = {
  common: 1,
  rare: 1,
  epic: 1,
  legendary: 2,
}

export const HEAL_RARITY_PCT: Record<Rarity, number> = {
  common: 0.28,
  rare: 0.36,
  epic: 0.46,
  legendary: 0.6,
}

export const SHARD_RARITY_AMT: Record<Rarity, number> = {
  common: 12,
  rare: 18,
  epic: 26,
  legendary: 40,
}

export function rarityWeights(level: number, tier: number): Record<Rarity, number> {
  const t = Math.max(0, Math.min(1, (level - 1) / 16 + (Math.max(1, tier) - 1) * 0.14))
  return {
    common: 70 - t * 30,
    rare: 21 + t * 8,
    epic: 7 + t * 13,
    legendary: 2 + t * 9,
  }
}

export function rollRarity(rng: Rng, level: number, tier: number): Rarity {
  const weights = rarityWeights(level, tier)
  const total = RARITIES.reduce((sum, id) => sum + weights[id], 0)
  let pick = rng.next() * total
  for (const id of RARITIES) {
    pick -= weights[id]
    if (pick <= 0) return id
  }
  return 'common'
}

export function isRarity(value: unknown): value is Rarity {
  return value === 'common' || value === 'rare' || value === 'epic' || value === 'legendary'
}
