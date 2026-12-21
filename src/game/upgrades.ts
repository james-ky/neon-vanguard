import { LEVELS, PASSIVES, PASSIVE_IDS, WEAPONS, WEAPON_IDS } from './content'
import {
  HEAL_RARITY_PCT,
  RARITY_LABEL,
  RARITY_MULT,
  SHARD_RARITY_AMT,
  WEAPON_RARITY_DMG,
  WEAPON_RARITY_RANKS,
  rollRarity,
} from './rarity'
import { Rng } from './rng'
import { computeDerived, passiveLevel, refreshPlayerStats } from './stats'
import type { DraftOption, PassiveId, Player, Rarity, WeaponId, World } from './types'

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

function optionKey(opt: Pick<DraftOption, 'kind' | 'id'>): string {
  return `${opt.kind}:${opt.id}`
}

function pct(n: number): string {
  return `${Math.round(n * 100)}%`
}

function signedPct(n: number): string {
  const v = Math.round(n * 100)
  return `${v >= 0 ? '+' : ''}${v}%`
}

function signedNum(n: number, digits = 0): string {
  const v = digits > 0 ? n.toFixed(digits) : String(Math.round(n))
  return `${n >= 0 ? '+' : ''}${v}`
}

function derivedOf(world: World) {
  return computeDerived({
    shipId: world.shipId,
    hangar: world.hangar,
    passives: world.player.passives,
    passivePower: world.player.passivePower,
    weapons: world.player.weapons,
  })
}

function previewPassive(world: World, id: PassiveId, rarity: Rarity) {
  const player = world.player
  const nextPassives = { ...player.passives, [id]: Math.min(PASSIVES[id].maxLevel, (player.passives[id] ?? 0) + 1) }
  const nextPower = {
    ...player.passivePower,
    [id]: (player.passivePower[id] ?? player.passives[id] ?? 0) + RARITY_MULT[rarity],
  }
  return computeDerived({
    shipId: world.shipId,
    hangar: world.hangar,
    passives: nextPassives,
    passivePower: nextPower,
    weapons: player.weapons,
  })
}

export function describePassiveBonus(world: World, id: PassiveId, rarity: Rarity): { bonus: string; desc: string } {
  const before = derivedOf(world)
  const after = previewPassive(world, id, rarity)
  const rank = (world.player.passives[id] ?? 0) + 1
  const rarityName = RARITY_LABEL[rarity]
  if (id === 'afterburners') {
    const delta = after.speed / Math.max(1, before.speed) - 1
    return {
      bonus: `${signedPct(delta)} Move Speed`,
      desc: `${Math.round(before.speed)} → ${Math.round(after.speed)} speed. Rank ${rank}. ${rarityName}.`,
    }
  }
  if (id === 'plating') {
    return {
      bonus: `${signedNum(after.maxHp - before.maxHp)} Max Hull · ${signedPct(after.armor - before.armor)} Armor`,
      desc: `Hull ${Math.round(before.maxHp)} → ${Math.round(after.maxHp)}. Armor ${pct(before.armor)} → ${pct(after.armor)}. Rank ${rank}.`,
    }
  }
  if (id === 'targeting') {
    return {
      bonus: `${signedPct(after.crit - before.crit)} Crit Chance`,
      desc: `${pct(before.crit)} → ${pct(after.crit)} crit chance. Rank ${rank}.`,
    }
  }
  if (id === 'magnet') {
    return {
      bonus: `${signedNum(after.magnet - before.magnet)} Pickup Range`,
      desc: `${Math.round(before.magnet)} → ${Math.round(after.magnet)} pickup range. Rank ${rank}.`,
    }
  }
  if (id === 'coolant') {
    const delta = after.fireMul / Math.max(0.01, before.fireMul) - 1
    return {
      bonus: `${signedPct(delta)} Fire Rate`,
      desc: `${pct(before.fireMul)} → ${pct(after.fireMul)} fire rate. Rank ${rank}.`,
    }
  }
  if (id === 'overcharge') {
    const delta = after.damageMul / Math.max(0.01, before.damageMul) - 1
    return {
      bonus: `${signedPct(delta)} Damage`,
      desc: `${pct(before.damageMul)} → ${pct(after.damageMul)} damage. Rank ${rank}.`,
    }
  }
  if (id === 'capacitor') {
    return {
      bonus: `${signedNum(after.skillCdMax - before.skillCdMax, 2)}s Skill Cooldown`,
      desc: `${before.skillCdMax.toFixed(2)}s → ${after.skillCdMax.toFixed(2)}s skill cooldown. Rank ${rank}.`,
    }
  }
  if (id === 'amplifier') {
    return {
      bonus: `${signedPct(after.xpMul - before.xpMul)} XP Gain`,
      desc: `${pct(before.xpMul)} → ${pct(after.xpMul)} XP. Rank ${rank}.`,
    }
  }
  if (id === 'barrier') {
    return {
      bonus: `${signedNum(after.maxShield - before.maxShield)} Max Shield`,
      desc: `${Math.round(before.maxShield)} → ${Math.round(after.maxShield)} shield. Rank ${rank}.`,
    }
  }
  const extra = after.extraProjectiles - before.extraProjectiles
  const power = RARITY_MULT[rarity]
  return {
    bonus: extra > 0 ? `+${extra} Extra Projectile${extra === 1 ? '' : 's'}` : `+${power % 1 === 0 ? power.toFixed(0) : power.toFixed(1)} Rack Power`,
    desc:
      extra > 0
        ? `${before.extraProjectiles} → ${after.extraProjectiles} extra projectiles. Rank ${rank}.`
        : `Builds toward the next extra projectile (${after.extraProjectiles} currently). Rank ${rank}.`,
  }
}

function describeWeaponBonus(world: World, id: WeaponId, rarity: Rarity, nextLevel: number, owned: boolean): { bonus: string; desc: string } {
  const ranks = owned ? Math.min(WEAPON_RARITY_RANKS[rarity], WEAPONS[id].maxLevel - (weaponOf(world.player, id)?.level ?? 0)) : Math.min(WEAPON_RARITY_RANKS[rarity], WEAPONS[id].maxLevel)
  const dmg = WEAPON_RARITY_DMG[rarity]
  const current = weaponOf(world.player, id)
  const from = current?.level ?? 0
  const dmgText = dmg > 0 ? ` · ${signedPct(dmg)} weapon damage` : ''
  if (!owned) {
    return {
      bonus: `Unlock Rank ${nextLevel}${dmgText}`,
      desc: `${WEAPONS[id].desc} Starts at rank ${nextLevel}.`,
    }
  }
  return {
    bonus: `Rank ${from} → ${from + ranks}${dmgText}`,
    desc: `${WEAPONS[id].desc} Rank ${from} → ${from + ranks}.`,
  }
}

export function decorateDraftOption(world: World, option: DraftOption, rarity: Rarity): DraftOption {
  const next: DraftOption = { ...option, rarity }
  if (option.kind === 'passive') {
    const text = describePassiveBonus(world, option.id as PassiveId, rarity)
    next.bonus = text.bonus
    next.desc = text.desc
    next.level = (world.player.passives[option.id as PassiveId] ?? 0) + 1
  } else if (option.kind === 'weapon') {
    const owned = weaponOf(world.player, option.id as WeaponId)
    const ranks = owned
      ? Math.min(WEAPON_RARITY_RANKS[rarity], WEAPONS[option.id as WeaponId].maxLevel - owned.level)
      : Math.min(WEAPON_RARITY_RANKS[rarity], WEAPONS[option.id as WeaponId].maxLevel)
    const nextLevel = owned ? owned.level + ranks : ranks
    const text = describeWeaponBonus(world, option.id as WeaponId, rarity, nextLevel, Boolean(owned))
    next.bonus = text.bonus
    next.desc = text.desc
    next.level = nextLevel
  } else if (option.kind === 'heal') {
    const pctHeal = HEAL_RARITY_PCT[rarity]
    const amount = world.player.maxHp * pctHeal
    next.bonus = `Restore ${pct(pctHeal)} Max Hull`
    next.desc = `Repair ${Math.round(amount)} hull (${Math.round(world.player.hp)} → ${Math.round(Math.min(world.player.maxHp, world.player.hp + amount))}).`
    next.level = 1
  } else if (option.kind === 'shards') {
    const amt = SHARD_RARITY_AMT[rarity]
    next.bonus = `+${amt} Bonus Shards`
    next.desc = `Bank ${amt} bonus shards from this draft.`
    next.level = 1
  } else if (option.kind === 'evolve') {
    next.rarity = 'legendary'
    next.bonus = 'Weapon Evolution'
    next.desc = option.desc
    next.level = 6
  }
  return next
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
      rarity: 'legendary',
      bonus: 'Weapon Evolution',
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

function pickFrom(pool: DraftOption[], picks: DraftOption[], count: number, avoid: Set<string>): void {
  const preferred = pool.filter((opt) => !avoid.has(optionKey(opt)))
  const fallback = pool.filter((opt) => avoid.has(optionKey(opt)))
  for (const opt of [...preferred, ...fallback]) {
    if (picks.length >= count) break
    if (picks.some((p) => p.kind === opt.kind && p.id === opt.id)) continue
    picks.push(opt)
  }
}

export function rollDraft(world: World, rng: Rng, count = 3, avoidKeys: string[] = []): DraftOption[] {
  const pool = buildPool(world)
  const evolutions = pool.filter((o) => o.kind === 'evolve')
  const rest = pool.filter((o) => o.kind !== 'evolve')
  rng.shuffle(rest)
  const picks: DraftOption[] = []
  const avoid = new Set(avoidKeys)
  if (evolutions.length > 0) picks.push(evolutions[0] as DraftOption)
  pickFrom(rest, picks, count, avoid)
  while (picks.length < count && rest.length > 0) {
    picks.push(rest[picks.length % rest.length] as DraftOption)
  }
  const tier = LEVELS[world.levelId]?.tier ?? 1
  return picks.slice(0, count).map((opt) => {
    const rarity = opt.kind === 'evolve' ? 'legendary' : rollRarity(rng, world.player.level, tier)
    return decorateDraftOption(world, opt, rarity)
  })
}

export function applyDraft(world: World, option: DraftOption): void {
  const player = world.player
  const rarity = option.rarity ?? 'common'
  if (option.kind === 'weapon') {
    const id = option.id as WeaponId
    const owned = weaponOf(player, id)
    const ranks = WEAPON_RARITY_RANKS[rarity]
    const dmg = WEAPON_RARITY_DMG[rarity]
    if (owned) {
      owned.level = Math.min(WEAPONS[id].maxLevel, owned.level + ranks)
      owned.dmgMul = (owned.dmgMul ?? 1) + dmg
    } else {
      player.weapons.push({
        id,
        level: Math.min(WEAPONS[id].maxLevel, Math.max(1, ranks)),
        evolved: false,
        cd: 0.15,
        dmgMul: 1 + dmg,
      })
    }
  } else if (option.kind === 'passive') {
    const id = option.id as PassiveId
    player.passives[id] = Math.min(PASSIVES[id].maxLevel, (player.passives[id] ?? 0) + 1)
    player.passivePower[id] = (player.passivePower[id] ?? 0) + RARITY_MULT[rarity]
    refreshPlayerStats(player, world.shipId, world.hangar, id === 'plating')
  } else if (option.kind === 'evolve') {
    const id = option.id as WeaponId
    const owned = weaponOf(player, id)
    if (owned && canEvolve(player, id)) {
      owned.evolved = true
      world.events.push({ type: 'evolve' })
    }
  } else if (option.kind === 'heal') {
    player.hp = Math.min(player.maxHp, player.hp + player.maxHp * HEAL_RARITY_PCT[rarity])
  } else if (option.kind === 'shards') {
    world.shardsEarned += SHARD_RARITY_AMT[rarity]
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
