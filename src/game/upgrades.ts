import { PASSIVES, PASSIVE_IDS, WEAPONS, WEAPON_IDS } from './content'
import { Rng } from './rng'
import { passiveLevel, refreshPlayerStats } from './stats'
import type { DraftOption, PassiveId, Player, WeaponId, World } from './types'

const MAX_WEAPONS = 6
const MAX_PASSIVES = 6

export function weaponOf(player: Player, id: WeaponId) {
  return player.weapons.find((w) => w.id === id)
}

export function canEvolve(player: Player, id: WeaponId): boolean {
  const w = weaponOf(player, id)
  if (!w || w.evolved || w.level < WEAPONS[id].maxLevel) return false
  return passiveLevel(player.passives, WEAPONS[id].evolveWith) >= 3
}

export function evolutionReady(player: Player): WeaponId[] {
  return player.weapons.filter((w) => canEvolve(player, w.id)).map((w) => w.id)
}

function ownedPassiveCount(player: Player): number {
  return PASSIVE_IDS.filter((id) => (player.passives[id] ?? 0) > 0).length
}

export function buildPool(world: World): DraftOption[] {
  const player = world.player
  const pool: DraftOption[] = []
  const banished = new Set(world.banished)

  for (const id of evolutionReady(player)) {
    const key = `evolve:${id}`
    if (banished.has(key)) continue
    const def = WEAPONS[id]
    pool.push({
      kind: 'evolve',
      id,
      name: def.evolveName,
      desc: def.evolveDesc,
      color: def.color,
      level: 6,
    })
  }

  for (const id of WEAPON_IDS) {
    const owned = weaponOf(player, id)
    const key = `weapon:${id}`
    if (banished.has(key)) continue
    if (owned) {
      if (!owned.evolved && owned.level < WEAPONS[id].maxLevel) {
        pool.push({
          kind: 'weapon',
          id,
          name: WEAPONS[id].name,
          desc: `${WEAPONS[id].desc} Rank ${owned.level} → ${owned.level + 1}.`,
          color: WEAPONS[id].color,
          level: owned.level + 1,
        })
      }
    } else if (player.weapons.length < MAX_WEAPONS) {
      pool.push({
        kind: 'weapon',
        id,
        name: WEAPONS[id].name,
        desc: WEAPONS[id].desc,
        color: WEAPONS[id].color,
        level: 1,
      })
    }
  }

  for (const id of PASSIVE_IDS) {
    const lv = player.passives[id] ?? 0
    const key = `passive:${id}`
    if (banished.has(key)) continue
    if (lv > 0) {
      if (lv < PASSIVES[id].maxLevel) {
        pool.push({
          kind: 'passive',
          id,
          name: PASSIVES[id].name,
          desc: `${PASSIVES[id].desc} Rank ${lv} → ${lv + 1}.`,
          color: PASSIVES[id].color,
          level: lv + 1,
        })
      }
    } else if (ownedPassiveCount(player) < MAX_PASSIVES) {
      pool.push({
        kind: 'passive',
        id,
        name: PASSIVES[id].name,
        desc: PASSIVES[id].desc,
        color: PASSIVES[id].color,
        level: 1,
      })
    }
  }

  pool.push({
    kind: 'heal',
    id: 'heal',
    name: 'Field Repair',
    desc: 'Restore 28% of maximum hull.',
    color: '#b8ff4a',
    level: 1,
  })
  pool.push({
    kind: 'shards',
    id: 'shards',
    name: 'Salvage Cache',
    desc: 'Bank 12 bonus shards from this draft.',
    color: '#ffe08a',
    level: 1,
  })
  return pool
}

export function rollDraft(world: World, rng: Rng, count = 3): DraftOption[] {
  const pool = buildPool(world)
  const evolutions = pool.filter((o) => o.kind === 'evolve')
  const rest = pool.filter((o) => o.kind !== 'evolve')
  rng.shuffle(rest)
  const picks: DraftOption[] = []
  if (evolutions.length > 0) picks.push(evolutions[0] as DraftOption)
  for (const opt of rest) {
    if (picks.length >= count) break
    if (picks.some((p) => p.kind === opt.kind && p.id === opt.id)) continue
    picks.push(opt)
  }
  while (picks.length < count && rest.length > 0) {
    picks.push(rest[picks.length % rest.length] as DraftOption)
  }
  return picks.slice(0, count)
}

export function applyDraft(world: World, option: DraftOption): void {
  const player = world.player
  if (option.kind === 'weapon') {
    const id = option.id as WeaponId
    const owned = weaponOf(player, id)
    if (owned) owned.level = Math.min(WEAPONS[id].maxLevel, owned.level + 1)
    else player.weapons.push({ id, level: 1, evolved: false, cd: 0.15 })
  } else if (option.kind === 'passive') {
    const id = option.id as PassiveId
    player.passives[id] = Math.min(PASSIVES[id].maxLevel, (player.passives[id] ?? 0) + 1)
    refreshPlayerStats(player, world.shipId, world.hangar, id === 'plating')
  } else if (option.kind === 'evolve') {
    const id = option.id as WeaponId
    const owned = weaponOf(player, id)
    if (owned && canEvolve(player, id)) {
      owned.evolved = true
      world.events.push({ type: 'evolve' })
    }
  } else if (option.kind === 'heal') {
    player.hp = Math.min(player.maxHp, player.hp + player.maxHp * 0.28)
  } else if (option.kind === 'shards') {
    world.shardsEarned += 12
  }
  world.draft = []
}

export function banishOption(world: World, option: DraftOption): boolean {
  if (world.banishes <= 0) return false
  if (option.kind === 'heal' || option.kind === 'shards') return false
  const key = `${option.kind}:${option.id}`
  if (!world.banished.includes(key)) world.banished.push(key)
  world.banishes -= 1
  return true
}

export function skipDraft(world: World): void {
  world.player.hp = Math.min(world.player.maxHp, world.player.hp + world.player.maxHp * 0.08)
  world.draft = []
}
