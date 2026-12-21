import { HANGAR_NODES, MODIFIER_IDS, SECTOR_IDS, SHIP_IDS } from './content'
import type { ModifierId, SaveData, SectorId, Settings, ShipId } from './types'

export const SAVE_KEY = 'neon-vanguard-save-v1'

export const DEFAULT_SETTINGS: Settings = {
  twinStick: false,
  autoFire: true,
  zoom: 'normal',
  reducedMotion: false,
  mute: false,
}

export function defaultSave(): SaveData {
  return {
    version: 1,
    shards: 0,
    unlockedShips: ['valkyrie'],
    upgrades: {},
    selectedShip: 'valkyrie',
    selectedSector: 'drift',
    modifiers: [],
    settings: { ...DEFAULT_SETTINGS },
    stats: { runs: 0, wins: 0, kills: 0, bestTime: 0 },
  }
}

function isShip(v: unknown): v is ShipId {
  return typeof v === 'string' && (SHIP_IDS as string[]).includes(v)
}

function isSector(v: unknown): v is SectorId {
  return typeof v === 'string' && (SECTOR_IDS as string[]).includes(v)
}

function isMod(v: unknown): v is ModifierId {
  return typeof v === 'string' && (MODIFIER_IDS as string[]).includes(v)
}

export function sanitizeSave(raw: unknown): SaveData {
  const base = defaultSave()
  if (!raw || typeof raw !== 'object') return base
  const data = raw as Partial<SaveData>
  const shards = typeof data.shards === 'number' && Number.isFinite(data.shards) ? Math.max(0, Math.floor(data.shards)) : 0
  const unlocked: ShipId[] = Array.isArray(data.unlockedShips) ? data.unlockedShips.filter(isShip) : ['valkyrie']
  if (!unlocked.includes('valkyrie')) unlocked.unshift('valkyrie')
  const upgrades: Record<string, number> = {}
  if (data.upgrades && typeof data.upgrades === 'object') {
    for (const node of HANGAR_NODES) {
      const rank = data.upgrades[node.id]
      if (typeof rank === 'number' && rank > 0) upgrades[node.id] = Math.min(node.max, Math.floor(rank))
    }
  }
  if ((upgrades.unlock_aegis ?? 0) > 0 && !unlocked.includes('aegis')) unlocked.push('aegis')
  if ((upgrades.unlock_specter ?? 0) > 0 && !unlocked.includes('specter')) unlocked.push('specter')
  const selectedShip = isShip(data.selectedShip) && unlocked.includes(data.selectedShip) ? data.selectedShip : 'valkyrie'
  const selectedSector = isSector(data.selectedSector) ? data.selectedSector : 'drift'
  const modifiers = Array.isArray(data.modifiers) ? data.modifiers.filter(isMod) : []
  const settings: Settings = {
    twinStick: Boolean(data.settings?.twinStick),
    autoFire: data.settings?.autoFire !== false,
    zoom: data.settings?.zoom === 'close' || data.settings?.zoom === 'wide' ? data.settings.zoom : 'normal',
    reducedMotion: Boolean(data.settings?.reducedMotion),
    mute: Boolean(data.settings?.mute),
  }
  const stats = {
    runs: Math.max(0, Math.floor(data.stats?.runs ?? 0)),
    wins: Math.max(0, Math.floor(data.stats?.wins ?? 0)),
    kills: Math.max(0, Math.floor(data.stats?.kills ?? 0)),
    bestTime: Math.max(0, data.stats?.bestTime ?? 0),
  }
  return { version: 1, shards, unlockedShips: unlocked, upgrades, selectedShip, selectedSector, modifiers, settings, stats }
}

export function loadSave(storage: Pick<Storage, 'getItem'> = localStorage): SaveData {
  try {
    const raw = storage.getItem(SAVE_KEY)
    if (!raw) return defaultSave()
    return sanitizeSave(JSON.parse(raw) as unknown)
  } catch {
    return defaultSave()
  }
}

export function writeSave(save: SaveData, storage: Pick<Storage, 'setItem'> = localStorage): void {
  storage.setItem(SAVE_KEY, JSON.stringify(sanitizeSave(save)))
}

export function bankRun(
  save: SaveData,
  earned: number,
  kills: number,
  time: number,
  victory: boolean,
): SaveData {
  const next = sanitizeSave(save)
  next.shards += Math.max(0, Math.floor(earned))
  next.stats.runs += 1
  next.stats.kills += Math.max(0, Math.floor(kills))
  if (victory) next.stats.wins += 1
  next.stats.bestTime = Math.max(next.stats.bestTime, time)
  return next
}
