import type {
  BossId,
  HangarNode,
  ModifierDef,
  ModifierId,
  PassiveDef,
  PassiveId,
  SectorDef,
  SectorId,
  ShipDef,
  ShipId,
  WeaponDef,
  WeaponId,
} from './types'

export const SHIPS: Record<ShipId, ShipDef> = {
  valkyrie: {
    id: 'valkyrie',
    name: 'Valkyrie',
    title: 'Interceptor',
    blurb: 'Fast twin-pulse hull built for weaving through swarms.',
    skillName: 'Phase Dash',
    skillDesc: 'Blink forward with i-frames and slice anything in the wake.',
    unlockCost: 0,
    hp: 100,
    speed: 248,
    armor: 0,
    crit: 0.06,
    magnet: 78,
    starter: 'pulse',
    color: '#00fff0',
    accent: '#7af7ff',
  },
  aegis: {
    id: 'aegis',
    name: 'Aegis',
    title: 'Bastion',
    blurb: 'Heavy hull, thick plating, and a crowd-breaking EMP.',
    skillName: 'EMP Shockwave',
    skillDesc: 'Detonate a radial pulse that damages and stuns nearby foes.',
    unlockCost: 80,
    hp: 165,
    speed: 188,
    armor: 0.12,
    crit: 0.04,
    magnet: 70,
    starter: 'nova',
    color: '#ffb020',
    accent: '#ffe08a',
  },
  specter: {
    id: 'specter',
    name: 'Specter',
    title: 'Phantom',
    blurb: 'Crit hunter with seeker munitions and a time-slow field.',
    skillName: 'Chrono Pulse',
    skillDesc: 'Dilate time around the ship, slowing enemies and their shots.',
    unlockCost: 140,
    hp: 88,
    speed: 226,
    armor: 0,
    crit: 0.18,
    magnet: 86,
    starter: 'missiles',
    color: '#ff3cc8',
    accent: '#ff9ae6',
  },
}

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  pulse: {
    id: 'pulse',
    name: 'Pulse Repeater',
    desc: 'Rapid neon bolts along your aim line.',
    color: '#00fff0',
    maxLevel: 5,
    evolveWith: 'coolant',
    evolveName: 'Storm Repeater',
    evolveDesc: 'A storm of twin bolts with higher cadence and pierce.',
  },
  missiles: {
    id: 'missiles',
    name: 'Homing Micro-Missiles',
    desc: 'Seekers that curve into the nearest hostile.',
    color: '#ff9ae6',
    maxLevel: 5,
    evolveWith: 'targeting',
    evolveName: 'Seeker Swarm',
    evolveDesc: 'A flock of aggressive missiles with splash detonations.',
  },
  arc: {
    id: 'arc',
    name: 'Chain Arc Laser',
    desc: 'Lightning that leaps between clustered enemies.',
    color: '#7af7ff',
    maxLevel: 5,
    evolveWith: 'overcharge',
    evolveName: 'Tesla Lattice',
    evolveDesc: 'A wider lattice that forks through entire packs.',
  },
  blades: {
    id: 'blades',
    name: 'Orbital Plasma Blades',
    desc: 'Spinning blades that carve a close-range halo.',
    color: '#b8ff4a',
    maxLevel: 5,
    evolveWith: 'afterburners',
    evolveName: 'Razor Halo',
    evolveDesc: 'A wider, faster halo that shreds anything nearby.',
  },
  rail: {
    id: 'rail',
    name: 'Piercing Railgun',
    desc: 'A slow, heavy slug that punches through lanes.',
    color: '#ffe08a',
    maxLevel: 5,
    evolveWith: 'coolant',
    evolveName: 'Gauss Lance',
    evolveDesc: 'A faster lance with deeper pierce and a wider slug.',
  },
  nova: {
    id: 'nova',
    name: 'Nova Pulse',
    desc: 'Periodic shock rings that shove and burn nearby foes.',
    color: '#ffb020',
    maxLevel: 5,
    evolveWith: 'plating',
    evolveName: 'Singularity Nova',
    evolveDesc: 'A crushing ring that pulls enemies inward, then detonates.',
  },
  flak: {
    id: 'flak',
    name: 'Flak Turret',
    desc: 'Auto-turret shells that burst on impact.',
    color: '#ff6b4a',
    maxLevel: 5,
    evolveWith: 'rack',
    evolveName: 'CIWS Battery',
    evolveDesc: 'A twin battery that saturates the sky with flak.',
  },
  scatter: {
    id: 'scatter',
    name: 'Scatter Cannon',
    desc: 'A close cone of plasma pellets.',
    color: '#ff4ad2',
    maxLevel: 5,
    evolveWith: 'overcharge',
    evolveName: 'Plasma Shotgun',
    evolveDesc: 'A denser cone with heavier pellets and knockback.',
  },
  beam: {
    id: 'beam',
    name: 'Ion Beam',
    desc: 'A short cutting beam that ticks along your aim.',
    color: '#6affd8',
    maxLevel: 5,
    evolveWith: 'targeting',
    evolveName: 'Prism Lance',
    evolveDesc: 'A longer prism that refracts into side beams.',
  },
  drones: {
    id: 'drones',
    name: 'Wing Drones',
    desc: 'Escorts that orbit and fire independently.',
    color: '#9ad0ff',
    maxLevel: 5,
    evolveWith: 'magnet',
    evolveName: 'Escort Wing',
    evolveDesc: 'More drones with faster guns and pickup assistance.',
  },
  mines: {
    id: 'mines',
    name: 'Proximity Mines',
    desc: 'Drop armed mines that pop when foes close in.',
    color: '#ffd24a',
    maxLevel: 5,
    evolveWith: 'capacitor',
    evolveName: 'Singularity Mines',
    evolveDesc: 'Mines that yank enemies inward before collapsing.',
  },
}

export const PASSIVES: Record<PassiveId, PassiveDef> = {
  afterburners: {
    id: 'afterburners',
    name: 'Afterburners',
    desc: 'Increase thrust and strafe speed.',
    color: '#00fff0',
    maxLevel: 5,
  },
  plating: {
    id: 'plating',
    name: 'Hull Plating',
    desc: 'Raise maximum hull and soak more hits.',
    color: '#ffb020',
    maxLevel: 5,
  },
  targeting: {
    id: 'targeting',
    name: 'Targeting Computer',
    desc: 'Increase critical strike chance.',
    color: '#ff3cc8',
    maxLevel: 5,
  },
  magnet: {
    id: 'magnet',
    name: 'Magnet Coils',
    desc: 'Widen XP shard pickup range.',
    color: '#7af7ff',
    maxLevel: 5,
  },
  coolant: {
    id: 'coolant',
    name: 'Coolant Loop',
    desc: 'Weapons cycle faster.',
    color: '#6affd8',
    maxLevel: 5,
  },
  overcharge: {
    id: 'overcharge',
    name: 'Overcharge',
    desc: 'All weapons deal more damage.',
    color: '#ffe08a',
    maxLevel: 5,
  },
  capacitor: {
    id: 'capacitor',
    name: 'Phase Capacitor',
    desc: 'Active skill recharges faster.',
    color: '#b8ff4a',
    maxLevel: 5,
  },
  amplifier: {
    id: 'amplifier',
    name: 'XP Amplifier',
    desc: 'Shards grant more experience.',
    color: '#9ad0ff',
    maxLevel: 5,
  },
  barrier: {
    id: 'barrier',
    name: 'Barrier Field',
    desc: 'Gain a regenerating energy shield.',
    color: '#c8b6ff',
    maxLevel: 5,
  },
  rack: {
    id: 'rack',
    name: 'Munitions Rack',
    desc: 'Add extra projectiles to volley weapons.',
    color: '#ff6b4a',
    maxLevel: 5,
  },
}

export const SECTORS: Record<SectorId, SectorDef> = {
  drift: {
    id: 'drift',
    name: 'Neon Drift',
    blurb: 'A 3-minute sweep through swarm lanes. Boss: The Monolith.',
    duration: 180,
    bosses: ['monolith'],
    bossTimes: [180],
    tint: '#00fff0',
  },
  graveyard: {
    id: 'graveyard',
    name: 'Ion Graveyard',
    blurb: 'Four minutes of snipers and mortar fire. Boss: Vortex Weaver.',
    duration: 240,
    bosses: ['weaver'],
    bossTimes: [240],
    tint: '#ff3cc8',
  },
  gate: {
    id: 'gate',
    name: 'Crimson Gate',
    blurb: 'Five brutal minutes. Monolith mid-run, Weaver at the gate.',
    duration: 300,
    bosses: ['monolith', 'weaver'],
    bossTimes: [150, 300],
    tint: '#ff6b4a',
  },
  endless: {
    id: 'endless',
    name: 'Endless Overdrive',
    blurb: 'No extraction. Bosses cycle until the hull gives out.',
    duration: 0,
    bosses: ['monolith', 'weaver'],
    bossTimes: [90],
    tint: '#b8ff4a',
  },
}

export const MODIFIERS: Record<ModifierId, ModifierDef> = {
  hyperswarm: {
    id: 'hyperswarm',
    name: 'Hyper-Swarm',
    desc: 'Spawn density surges and swarmers arrive in thicker packs.',
    shardBonus: 0.25,
  },
  shielded: {
    id: 'shielded',
    name: 'Shielded Elites',
    desc: 'Elites and snipers gain regenerating energy shields.',
    shardBonus: 0.2,
  },
  volatile: {
    id: 'volatile',
    name: 'Volatile Cores',
    desc: 'Destroyed enemies detonate, punishing close-range greed.',
    shardBonus: 0.2,
  },
  enraged: {
    id: 'enraged',
    name: 'Enraged Bosses',
    desc: 'Bosses move faster, fire sooner, and hit harder.',
    shardBonus: 0.35,
  },
  telegraphs: {
    id: 'telegraphs',
    name: 'Tighter Telegraphs',
    desc: 'Warning lines and rings resolve much faster.',
    shardBonus: 0.25,
  },
}

export const HANGAR_NODES: HangarNode[] = [
  { id: 'hull', name: 'Reinforced Hull', desc: '+12 max HP per rank.', max: 5, baseCost: 18, costStep: 14 },
  { id: 'thrusters', name: 'Tuned Thrusters', desc: '+6% move speed per rank.', max: 5, baseCost: 16, costStep: 12 },
  { id: 'firepower', name: 'Fire Control', desc: '+7% weapon damage per rank.', max: 5, baseCost: 20, costStep: 16 },
  { id: 'cycle', name: 'Coolant Manifold', desc: '+5% fire rate per rank.', max: 4, baseCost: 22, costStep: 16 },
  { id: 'coils', name: 'Salvage Coils', desc: '+10 pickup range per rank.', max: 4, baseCost: 14, costStep: 10 },
  { id: 'salvage', name: 'Shard Refinery', desc: '+8% banked shards per rank.', max: 5, baseCost: 24, costStep: 18 },
  { id: 'reroll', name: 'Draft Uplink', desc: '+1 Reroll charge per rank.', max: 3, baseCost: 30, costStep: 28 },
  { id: 'banish', name: 'Blacklist Protocol', desc: '+1 Banish charge per rank.', max: 2, baseCost: 36, costStep: 32, requires: 'reroll' },
  { id: 'plating', name: 'Ablative Weave', desc: 'Start each run with a small shield.', max: 3, baseCost: 26, costStep: 20, requires: 'hull' },
  { id: 'unlock_aegis', name: 'Aegis Clearance', desc: 'Unlock the Aegis bastion hull.', max: 1, baseCost: 80, costStep: 0 },
  { id: 'unlock_specter', name: 'Specter Clearance', desc: 'Unlock the Specter phantom hull.', max: 1, baseCost: 140, costStep: 0, requires: 'unlock_aegis' },
]

export const WEAPON_IDS = Object.keys(WEAPONS) as WeaponId[]
export const PASSIVE_IDS = Object.keys(PASSIVES) as PassiveId[]
export const SHIP_IDS = Object.keys(SHIPS) as ShipId[]
export const SECTOR_IDS = Object.keys(SECTORS) as SectorId[]
export const MODIFIER_IDS = Object.keys(MODIFIERS) as ModifierId[]

export function hangarCost(node: HangarNode, rank: number): number {
  return node.baseCost + node.costStep * rank
}

export function xpForLevel(level: number): number {
  return Math.floor(10 + level * 7 + level * level * 0.55)
}

export function modifierShardMul(mods: readonly ModifierId[]): number {
  return 1 + mods.reduce((sum, id) => sum + MODIFIERS[id].shardBonus, 0)
}

export function telegraphScale(mods: readonly ModifierId[]): number {
  return mods.includes('telegraphs') ? 0.55 : 1
}

export function bossAggro(mods: readonly ModifierId[]): number {
  return mods.includes('enraged') ? 1.32 : 1
}

export const BOSS_NAMES: Record<BossId, string> = {
  monolith: 'THE MONOLITH',
  weaver: 'VORTEX WEAVER',
}
