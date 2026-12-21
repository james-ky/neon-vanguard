import { HANGAR_NODES, hangarCost } from './content'
import type { SaveData } from './types'

export interface BuyResult {
  ok: boolean
  reason?: 'missing' | 'locked' | 'maxed' | 'funds'
  cost: number
}

export function tryBuyUpgrade(save: SaveData, id: string): BuyResult {
  const node = HANGAR_NODES.find((n) => n.id === id)
  if (!node) return { ok: false, reason: 'missing', cost: 0 }
  if (node.requires && (save.upgrades[node.requires] ?? 0) <= 0) {
    return { ok: false, reason: 'locked', cost: 0 }
  }
  const rank = save.upgrades[id] ?? 0
  if (rank >= node.max) return { ok: false, reason: 'maxed', cost: 0 }
  const cost = hangarCost(node, rank)
  if (save.shards < cost) return { ok: false, reason: 'funds', cost }
  save.shards -= cost
  save.upgrades[id] = rank + 1
  if (id === 'unlock_aegis' && !save.unlockedShips.includes('aegis')) save.unlockedShips.push('aegis')
  if (id === 'unlock_specter' && !save.unlockedShips.includes('specter')) save.unlockedShips.push('specter')
  return { ok: true, cost }
}
