export type ShipId = 'valkyrie' | 'aegis' | 'specter'
export type WeaponId =
  | 'pulse'
  | 'missiles'
  | 'arc'
  | 'blades'
  | 'rail'
  | 'nova'
  | 'flak'
  | 'scatter'
  | 'beam'
  | 'drones'
  | 'mines'
export type PassiveId =
  | 'afterburners'
  | 'plating'
  | 'targeting'
  | 'magnet'
  | 'coolant'
  | 'overcharge'
  | 'capacitor'
  | 'amplifier'
  | 'barrier'
  | 'rack'
export type EnemyKind = 'swarmer' | 'needle' | 'mortar' | 'interceptor' | 'sniper'
export type BossId = 'monolith' | 'weaver'
export type SectorId = 'drift' | 'graveyard' | 'gate' | 'endless'
export type LevelId =
  | 't1-drift'
  | 't1-swarm'
  | 't1-monolith'
  | 't2-wrecks'
  | 't2-snipers'
  | 't2-weaver'
  | 't3-approach'
  | 't3-crossfire'
  | 't3-gate'
  | 'endless'
export type ModifierId = 'hyperswarm' | 'shielded' | 'volatile' | 'enraged' | 'telegraphs'
export type ZoomMode = 'close' | 'normal' | 'wide'
export type AppPhase = 'hangar' | 'map' | 'skills' | 'playing' | 'draft' | 'paused' | 'results'
export type DraftKind = 'weapon' | 'passive' | 'evolve' | 'heal' | 'shards'
export type Rarity = 'common' | 'rare' | 'epic' | 'legendary'
export type MusicTrackId = 'neon-sunset' | 'void-runner' | 'starlight-monolith'
export type MusicTrackPref = 'auto' | MusicTrackId
export type HitKind = 'none' | 'shield' | 'hull'

export interface Vec2 {
  x: number
  y: number
}

export interface ShipDef {
  id: ShipId
  name: string
  title: string
  blurb: string
  skillName: string
  skillDesc: string
  unlockCost: number
  hp: number
  speed: number
  armor: number
  crit: number
  magnet: number
  starter: WeaponId
  color: string
  accent: string
}

export interface WeaponDef {
  id: WeaponId
  name: string
  desc: string
  color: string
  maxLevel: number
  evolveWith: PassiveId
  evolveName: string
  evolveDesc: string
}

export interface PassiveDef {
  id: PassiveId
  name: string
  desc: string
  color: string
  maxLevel: number
}

export interface SectorDef {
  id: SectorId
  name: string
  blurb: string
  duration: number
  bosses: BossId[]
  bossTimes: number[]
  tint: string
}

export interface LevelDef {
  id: LevelId
  tier: number
  slot: number
  name: string
  blurb: string
  sectorId: SectorId
  duration: number
  bosses: BossId[]
  bossTimes: number[]
  spawnMul: number
  hpMul: number
  damageMul: number
  shardMul: number
  eliteBonus: number
  unlockNeedle: number
  unlockInterceptor: number
  unlockMortar: number
  unlockSniper: number
  requires?: LevelId
}

export interface ModifierDef {
  id: ModifierId
  name: string
  desc: string
  shardBonus: number
}

export interface HangarNode {
  id: string
  name: string
  desc: string
  max: number
  baseCost: number
  costStep: number
  requires?: string
}

export interface Settings {
  twinStick: boolean
  autoFire: boolean
  zoom: ZoomMode
  reducedMotion: boolean
  mute: boolean
  musicMute: boolean
  musicVolume: number
  musicTrack: MusicTrackPref
}

export interface SaveData {
  version: 1
  shards: number
  unlockedShips: ShipId[]
  upgrades: Record<string, number>
  selectedShip: ShipId
  selectedSector: SectorId
  selectedLevel: LevelId
  clearedLevels: LevelId[]
  modifiers: ModifierId[]
  settings: Settings
  stats: {
    runs: number
    wins: number
    kills: number
    bestTime: number
  }
}

export interface WeaponInst {
  id: WeaponId
  level: number
  evolved: boolean
  cd: number
  dmgMul: number
}

export interface Player {
  x: number
  y: number
  vx: number
  vy: number
  hp: number
  maxHp: number
  shield: number
  maxShield: number
  radius: number
  speed: number
  armor: number
  damageMul: number
  fireMul: number
  crit: number
  critMul: number
  magnet: number
  xpMul: number
  skillCdMax: number
  skillCd: number
  skillBuf: number
  dashTime: number
  iframe: number
  aim: number
  facing: number
  hitFlash: number
  level: number
  xp: number
  xpToNext: number
  weapons: WeaponInst[]
  passives: Partial<Record<PassiveId, number>>
  passivePower: Partial<Record<PassiveId, number>>
  trail: Vec2[]
}

export interface Enemy {
  id: number
  kind: EnemyKind | BossId
  boss: boolean
  elite: boolean
  x: number
  y: number
  vx: number
  vy: number
  hp: number
  maxHp: number
  shield: number
  radius: number
  speed: number
  damage: number
  xp: number
  color: string
  flash: number
  stun: number
  slow: number
  state: string
  timer: number
  angle: number
  phase: number
  aux: number
}

export interface Projectile {
  id: number
  x: number
  y: number
  vx: number
  vy: number
  r: number
  damage: number
  life: number
  pierce: number
  friendly: boolean
  homing: number
  explode: number
  color: string
  kind: string
  hit: number[]
  angle: number
}

export interface Pickup {
  id: number
  x: number
  y: number
  vx: number
  vy: number
  value: number
  magnet: boolean
  life: number
}

export interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  maxLife: number
  size: number
  color: string
  kind: 'spark' | 'ring' | 'trail' | 'flash'
}

export interface DamageNum {
  x: number
  y: number
  value: number
  life: number
  crit: boolean
  color: string
}

export interface Telegraph {
  kind: 'line' | 'ring' | 'beam' | 'charge'
  x: number
  y: number
  x2: number
  y2: number
  r: number
  life: number
  maxLife: number
  width: number
  color: string
  owner: number
}

export interface Hazard {
  x: number
  y: number
  r: number
  maxR: number
  damage: number
  life: number
  friendly: boolean
  color: string
}

export interface BeamShot {
  x: number
  y: number
  x2: number
  y2: number
  width: number
  life: number
  maxLife: number
  damage: number
  color: string
  owner: number
  hit: boolean
}

export interface Orbiter {
  kind: 'blade' | 'drone'
  angle: number
  dist: number
  damage: number
  tick: number
}

export interface Mine {
  id: number
  x: number
  y: number
  r: number
  damage: number
  life: number
  arm: number
}

export interface DraftOption {
  kind: DraftKind
  id: string
  name: string
  desc: string
  color: string
  level: number
  rarity?: Rarity
  bonus?: string
}

export interface GameEvent {
  type:
    | 'fire'
    | 'pop'
    | 'xp'
    | 'level'
    | 'boss'
    | 'dash'
    | 'hit'
    | 'hitShield'
    | 'hitHull'
    | 'explode'
    | 'ui'
    | 'evolve'
    | 'win'
    | 'lose'
  x?: number
  y?: number
  n?: number
}

export interface FrameInput {
  moveX: number
  moveY: number
  aimX: number
  aimY: number
  aiming: boolean
  skill: boolean
  pause: boolean
}

export interface World {
  seed: number
  time: number
  sectorId: SectorId
  levelId: LevelId
  shipId: ShipId
  viewW: number
  viewH: number
  camScale: number
  zoom: ZoomMode
  modifiers: ModifierId[]
  hangar: Record<string, number>
  player: Player
  enemies: Enemy[]
  projectiles: Projectile[]
  pickups: Pickup[]
  particles: Particle[]
  numbers: DamageNum[]
  telegraphs: Telegraph[]
  hazards: Hazard[]
  beams: BeamShot[]
  orbiters: Orbiter[]
  mines: Mine[]
  events: GameEvent[]
  nextId: number
  spawnAcc: number
  kills: number
  shardsEarned: number
  rerolls: number
  banishes: number
  skips: number
  banished: string[]
  draft: DraftOption[]
  draftNonce: number
  paused: boolean
  over: boolean
  victory: boolean
  bossAlive: boolean
  bossesSpawned: BossId[]
  warning: string
  warningTime: number
  shake: number
  hitVignette: number
  hitKind: HitKind
  hitstop: number
  combo: number
  comboTime: number
  endlessCycle: number
  skillActive: number
  slowMo: number
}
