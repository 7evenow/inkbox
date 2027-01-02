import { angleCourt } from '../../../../commun/maths'
import { libre } from '../../../../simulation/adversaires/adversaires'
import type { Mannequin } from '../../../../simulation/adversaires/mannequin'
import type { Jeu } from '../jeu'

/** Celui qu'elle a frappé, visé ou rejoint en dernier reste sa cible tant que le combat dure : sans rien faire ce temps-là, elle l'oublie. En secondes. */
const SOUVIENT = 6
/** En dessous, il ne pousse vers rien. */
const POUSSE = 0.2

/** Ce qui change d'une attaque à l'autre : jusqu'où elle va, et qui elle accepte. */
export interface Recherche {
  /** Il peut être visé : à cette distance à plat, et de tant plus haut qu'elle. En mètres. */
  convient(lui: Mannequin, loin: number, haut: number): boolean
  /** Un radian d'écart compte autant que ces mètres-là. */
  readonly deTravers: number
  /** À cet angle au plus de là où il pousse, et de là où il regarde, en radians. Tout contre elle, l'angle ne compte pas. */
  readonly vers: number
  readonly regard: number
  readonly contre: number
  /** Sa cible, elle, peut être à cet angle-là d'où il pousse. Et il ne choisit qu'en poussant au moins d'autant. */
  readonly versLaSienne?: number
  readonly franchement?: number
  /** Il pousse ailleurs que vers quelqu'un : personne, sa cible quand même, ou le regard décide. */
  readonly ailleurs: 'personne' | 'cible' | 'regard'
  /** Sa cible reste la sienne à cet angle du regard, en radians. */
  readonly garde: number
  /** Ces mètres-là en moins pour quelqu'un : il passe plus facilement avant les autres. */
  avantage?(lui: Mannequin): number
  /** Là où elle est tournée compte aussi, à tant de radians de plus que le regard. */
  readonly devant?: number
}

/** Un autre doit être meilleur que sa cible d'au moins tant de mètres pour qu'elle en change. */
const MARGE = 1

/**
 * La cible de tout ce qu'elle fait : Carré, Triangle et R1 parlent toujours du même. Là où il pousse choisit.
 * S'il ne pousse pas, elle garde celui dont elle s'occupe, même loin. Sinon, c'est là où il regarde.
 */
export class Cible {
  private lui: Mannequin | null = null
  private depuis = Infinity

  /** Celui dont elle s'occupe encore. Null : personne. */
  get actuelle(): Mannequin | null {
    const { lui } = this
    // Un mannequin d'encre est battu dès qu'il s'envole : tant qu'il vole, elle peut encore aller le chercher.
    return lui && this.depuis < SOUVIENT && (!lui.vaincu || (!lui.humain && lui.enLAir)) ? lui : null
  }

  retenir(lui: Mannequin | null): void {
    if (!lui) return
    this.lui = lui
    this.depuis = 0
  }

  oublier(): void {
    this.lui = null
    this.depuis = Infinity
  }

  avancer(dt: number): void {
    this.depuis += dt
  }

  choisir(jeu: Jeu, recherche: Recherche): Mannequin | null {
    const { corps, ordres } = jeu
    const regard = ordres.regard ?? corps.cap
    const pousse = ordres.force > (recherche.franchement ?? POUSSE)
    if (pousse) {
      const lui = this.meilleur(jeu, recherche, Math.atan2(ordres.x, ordres.z), recherche.vers)
      if (lui || recherche.ailleurs === 'personne') return lui
    }
    const { actuelle } = this
    if (actuelle && !(pousse && recherche.ailleurs === 'regard') && accepte(jeu, recherche, actuelle) && ecart(jeu, actuelle, regard) <= recherche.garde) return actuelle
    return this.meilleur(jeu, recherche, regard, recherche.regard, recherche.devant)
  }

  private meilleur(jeu: Jeu, recherche: Recherche, sens: number, angleMax: number, devant?: number): Mannequin | null {
    const { corps, adversaires } = jeu
    let choix: Mannequin | null = null
    let meilleure = Infinity
    for (const lui of adversaires.mannequins) {
      const loin = Math.hypot(lui.x - corps.x, lui.z - corps.z)
      const angle = Math.min(ecart(jeu, lui, sens), devant === undefined ? Infinity : ecart(jeu, lui, corps.cap) + devant)
      const large = lui === this.actuelle ? Math.max(angleMax, recherche.versLaSienne ?? 0) : angleMax
      if (angle > large && loin > recherche.contre) continue
      const note = loin + angle * recherche.deTravers - (recherche.avantage?.(lui) ?? 0) - (lui === this.actuelle ? MARGE : 0)
      if (note >= meilleure || !accepte(jeu, recherche, lui)) continue
      choix = lui
      meilleure = note
    }
    return choix
  }
}

const ecart = ({ corps }: Jeu, lui: Mannequin, sens: number): number => Math.abs(angleCourt(Math.atan2(lui.x - corps.x, lui.z - corps.z) - sens))

function accepte(jeu: Jeu, { convient }: Recherche, lui: Mannequin): boolean {
  const { corps } = jeu
  return convient(lui, Math.hypot(lui.x - corps.x, lui.z - corps.z), lui.y - corps.y) && libre(jeu, lui)
}
