import { angleCourt, borner, melanger, palier } from '../../commun/maths'
import { MARCHE } from '../corps'
import type { Jeu } from '../jeu'
import type { Terrain } from '../terrain'
import { type Coup, type Effet, FORT } from './coups'
import { JAILLIT, REPAND } from './coups-flaque'
import type { Forme } from './formes'
import type { Mannequin } from './mannequin'

/** Ce que coûte la flaque, puis chaque arme qui en sort, en gouttes. */
const COUTE = 1
/** Elle s'étale jusque-là, en mètres. */
export const RAYON = 5
/** Le temps qu'elle met à s'étaler, celui où elle reste, et celui où elle sèche. En secondes. */
export const [S_ETALE, RESTE, SECHE] = [0.32, 11, 0.7]
/** Les directions où l'on mesure jusqu'où elle peut couler, l'écart entre deux points, et la marche qu'elle ne passe pas. En mètres. */
export const RAYONS = 48
const [SONDE, MARCHE_AU_PLUS] = [0.2, 0.14]
/** Un pied à cette hauteur au-dessus d'elle est encore dedans, en mètres. */
const RAS_DU_SOL = 0.3
/** Il vise quelqu'un jusque-là, en mètres. Un angle d'un radian compte autant que cette distance. */
const [LOIN, DE_TRAVERS] = [14, 6]
/** Son arme prend aussi ceux qui sont à cette distance de lui, en mètres. */
const TOUT_PRES = 1.3
/** Il y glisse plus vite, et s'y jette plus vite sur les autres : de tant de fois. */
const [GLISSE, S_ELANCE] = [1.4, 1.35]

/** À la lame, ils montent là-haut, et y restent assez longtemps pour qu'il les rejoigne. */
const SOULEVE: Effet = { genre: 'suspend', plie: false, pousse: 0, monte: 2.7, tourne: false }
const EN_L_AIR = 1.5
/** Aux tentacules, ils le tiennent en l'air, à portée de poing, puis le jettent par terre. */
const TIENT: Effet = { genre: 'suspend', plie: true, pousse: 0, monte: 0.95, tourne: false }
export const TENU = 1.9
const JETE: Effet = { genre: 'projette', plie: false, pousse: 0, monte: -17, releve: true }
/** Sans défense, il ne se relève pas. */
const EMPALE: Effet = { genre: 'projette', plie: false, pousse: 0, monte: 9.5, vol: 'culbute' }
const JETE_POUR_DE_BON: Effet = { genre: 'projette', plie: false, pousse: 0, monte: -17 }
/** L'encre les prend par les pieds : ils tressautent, sans tomber. */
const SURPRIS: Effet = { genre: 'encaisse', reaction: 'secousse', miroir: false, pousse: 0 }
const ARRET = 0.1

/** Une arme sortie de la flaque, sous quelqu'un. `depuis` : en secondes. */
export interface Jet {
  readonly genre: Exclude<Forme, 'normale'>
  readonly lui: Mannequin
  readonly x: number
  readonly y: number
  readonly z: number
  /** Vu du perso, où est l'autre. */
  readonly dx: number
  readonly dz: number
  /** Ses tentacules tiennent quelqu'un, et ce sera pour de bon. */
  tient: boolean
  readonly fini: boolean
  depuis: number
}

/** L'encre qu'il a répandue au sol. C'est son terrain : les autres y restent collés, lui y va plus vite, et son arme peut en sortir n'importe où. */
export class Flaque {
  x = 0
  y = 0
  z = 0
  /** Jusqu'où elle va, dans chaque direction, en mètres. */
  readonly bords = new Float32Array(RAYONS)
  depuis = Infinity
  readonly jets: Jet[] = []
  /** Celui sous qui son arme va sortir. */
  vise: Mannequin | null = null

  get la(): boolean {
    return this.depuis < S_ETALE + RESTE
  }

  /** De 0 à 1 : ce qu'elle couvre de sa place. */
  get etendue(): number {
    if (this.depuis >= S_ETALE + RESTE + SECHE) return 0
    return (1 - (1 - borner(this.depuis / S_ETALE, 0, 1)) ** 3) * (1 - palier(S_ETALE + RESTE, S_ETALE + RESTE + SECHE, this.depuis))
  }

  contient({ x, y, z }: { x: number; y: number; z: number }): boolean {
    if (!this.la || Math.abs(y - this.y) > MARCHE_AU_PLUS * 8) return false
    const [ex, ez] = [x - this.x, z - this.z]
    const loin = Math.hypot(ex, ez)
    return loin < RAYON && loin < this.bord(Math.atan2(ex, ez)) * this.etendue
  }

  /** Jusqu'où elle va dans cette direction, en radians. */
  bord(vers: number): number {
    const rang = ((vers / (Math.PI * 2) + 1) % 1) * RAYONS
    const [n, reste] = [Math.floor(rang), rang % 1]
    return melanger(this.bords[n % RAYONS]!, this.bords[(n + 1) % RAYONS]!, reste)
  }

  revenir(): void {
    this.depuis = Infinity
    this.jets.length = 0
    this.vise = null
  }

  /** Il en répand une autre : la première sèche aussitôt. */
  repandre(jeu: Jeu): void {
    const { corps: { x, y, z }, terrain, combat, reglages } = jeu
    this.lacher()
    Object.assign(this, { x, y, z, depuis: 0 })
    for (let n = 0; n < RAYONS; n++) this.bords[n] = couler(terrain, x, y, z, (n / RAYONS) * Math.PI * 2)
    for (const lui of combat.mannequins) {
      if (!lui.surSesPieds || lui.sansDefense || !this.aSaPlace(lui)) continue
      lui.recevoir(SURPRIS, 0, 0, 0, reglages.combat.suspension)
      lui.cap = Math.atan2(x - lui.x, z - lui.z)
    }
    combat.menace.reveiller(jeu)
    jeu.signaler({ nom: 'flaque', x, y, z })
  }

  /** Il y sera, une fois qu'elle sera étalée. */
  private aSaPlace({ x, y, z }: Mannequin): boolean {
    const [ex, ez] = [x - this.x, z - this.z]
    return Math.abs(y - this.y) < MARCHE_AU_PLUS * 8 && Math.hypot(ex, ez) < this.bord(Math.atan2(ex, ez))
  }

  /** Son arme sort sous celui qu'il visait. */
  jaillir(jeu: Jeu, genre: Exclude<Forme, 'normale'>): void {
    const { combat, reglages, corps } = jeu
    const { vise } = this
    this.vise = null
    if (!vise?.debout || !this.contient(vise)) return
    const { x, y, z } = vise
    const eux = combat.mannequins.filter((lui) => lui === vise || (genre === 'lame' && lui.surSesPieds && this.contient(lui) && Math.hypot(lui.x - x, lui.z - z) < TOUT_PRES))
    const loin = Math.hypot(x - corps.x, z - corps.z) || 1
    const [dx, dz] = [(x - corps.x) / loin, (z - corps.z) / loin]
    const fini = vise.sansDefense
    for (const lui of eux) {
      const seul = lui.sansDefense
      lui.recevoir(genre === 'tentacules' ? TIENT : seul ? EMPALE : SOULEVE, dx, dz, ARRET, genre === 'tentacules' ? TENU + 1 : Math.max(EN_L_AIR, reglages.combat.suspension))
      jeu.signaler({ nom: 'mannequin heurté', x: lui.x, y: lui.y + 1, z: lui.z, dx: 0, dz: 0 })
      if (seul && genre === 'lame') combat.achever(jeu, lui, FORT)
    }
    this.jets.push({ genre, lui: vise, x, y, z, dx, dz, tient: genre === 'tentacules', fini, depuis: 0 })
    combat.menace.reveiller(jeu)
    combat.finisher.gagner(jeu, 'coup')
    jeu.signaler({ nom: 'jaillit', forme: genre, x, y, z })
  }

  avancer(jeu: Jeu, dt: number): void {
    this.depuis += dt
    for (const lui of jeu.combat.mannequins) {
      lui.englue = lui.surSesPieds && lui.y - this.y < RAS_DU_SOL + MARCHE && this.contient(lui)
      if (lui.auSol || !this.la) lui.retenu = false
    }
    for (let n = this.jets.length - 1; n >= 0; n--) {
      const jet = this.jets[n]!
      jet.depuis += dt
      // Un coup l'a emporté : ils n'ont plus personne.
      if (jet.tient && jet.lui.etat !== 'suspendu') jet.tient = false
      if (jet.tient && jet.depuis >= TENU) this.jeter(jeu, jet)
      if (jet.depuis > TENU + 1) this.jets.splice(n, 1)
    }
  }

  private jeter(jeu: Jeu, jet: Jet): void {
    const { lui, fini, dx, dz } = jet
    jet.tient = false
    lui.recevoir(fini ? JETE_POUR_DE_BON : JETE, dx, dz, 0, 0)
    if (fini) jeu.combat.achever(jeu, lui, ARRET)
  }

  /** Elle s'en va : ceux que ses tentacules tenaient retombent. */
  private lacher(): void {
    for (const jet of this.jets) {
      if (jet.tient && jet.lui.etat === 'suspendu') jet.lui.recevoir(JETE, jet.dx, jet.dz, 0, 0)
      jet.tient = false
    }
  }
}

/** Jusqu'où l'encre coule dans cette direction : ni mur, ni marche, ni vide. Son bord n'est jamais tout à fait rond. */
function couler(terrain: Terrain, x: number, y: number, z: number, vers: number): number {
  const jusque = RAYON * (0.86 + 0.07 * Math.sin(vers * 3 + x) + 0.05 * Math.sin(vers * 7 + z * 2))
  const [dx, dz] = [Math.sin(vers), Math.cos(vers)]
  let haut = y
  for (let loin = SONDE; loin < jusque; loin += SONDE) {
    const [px, pz] = [x + dx * loin, z + dz * loin]
    const sol = terrain.sol(px, pz, 0.05, haut + MARCHE_AU_PLUS)
    if (!sol || haut - sol.hauteur > MARCHE_AU_PLUS || terrain.mur(px, pz, 0.05, sol.hauteur + 0.2, sol.hauteur + 0.5)) return loin - SONDE
    haut = sol.hauteur
  }
  return jusque
}

/** Celui qu'il vise dans sa flaque : là où il pousse, sinon là où regarde le joueur. */
function viser({ corps, ordres, combat }: Jeu): Mannequin | null {
  const vers = ordres.force > 0.2 ? Math.atan2(ordres.x, ordres.z) : (ordres.regard ?? corps.cap)
  let choix: Mannequin | null = null
  let meilleure = Infinity
  for (const lui of combat.mannequins) {
    const [ex, ez] = [lui.x - corps.x, lui.z - corps.z]
    const loin = Math.hypot(ex, ez)
    if (!lui.surSesPieds || loin > LOIN || !combat.flaque.contient(lui)) continue
    const note = loin + Math.abs(angleCourt(Math.atan2(ex, ez) - vers)) * DE_TRAVERS
    if (note >= meilleure) continue
    choix = lui
    meilleure = note
  }
  return choix
}

export const aDeLEncre = ({ encre }: Jeu): boolean => encre.gouttes >= COUTE

/** La garde et un coup ensemble, les pieds au sol. */
export const veutLaFlaque = (jeu: Jeu): boolean => jeu.combat.special && jeu.corps.auSol && !jeu.liquide && aDeLEncre(jeu)

/** Ce qu'il en fait. L'arme sort de la flaque s'il y a quelqu'un dedans. Sinon, il en répand une. */
export function coupDeFlaque(jeu: Jeu): { coup: Coup; lui: null } | null {
  if (!veutLaFlaque(jeu)) return null
  const { combat, corps } = jeu
  const { style, flaque } = combat
  combat.special = false
  jeu.encre.depenser(COUTE)
  flaque.vise = style === 'normale' ? null : viser(jeu)
  if (style === 'normale' || !flaque.vise) return { coup: REPAND, lui: null }
  corps.cap = Math.atan2(flaque.vise.x - corps.x, flaque.vise.z - corps.z)
  return { coup: JAILLIT[style], lui: null }
}

/** Son geste est au plus bas : l'encre part. */
export function verser(jeu: Jeu): void {
  const { frappe: { coup }, flaque } = jeu.combat
  if (coup.flaque === 'répand') flaque.repandre(jeu)
  else if (coup.flaque === 'jaillit') flaque.jaillir(jeu, coup === JAILLIT.lame ? 'lame' : 'tentacules')
}

/** Sur son encre, il court plus vite. */
export const enGlissant = ({ corps, combat: { flaque } }: Jeu): number => (corps.auSol && flaque.contient(corps) ? GLISSE : 1)
/** Il se jette plus vite sur quelqu'un. */
export const enSElancant = ({ corps, combat: { flaque } }: Jeu): number => (flaque.contient(corps) ? S_ELANCE : 1)
