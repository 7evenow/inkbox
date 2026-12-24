import { angleCourt } from '../../commun/maths'
import type { Jeu } from '../jeu'
import { BALAYAGE, COUDE, type Coup, EN_LAIR, FINS, GENOU_SAUTE, REPOUSSE, SUITES, UPPERCUT } from './coups'
import { A_LA_LAME, AUX_TENTACULES, FENDOIR, FENDOIR_LOURD, GRAND_TOUR, LAME_EN_LAIR, MOISSON, RUEE, TENTACULES_EN_LAIR, TOUPIE, TOUPIE_LOURDE } from './coups-formes'
import type { Forme } from './formes'
import type { Mannequin } from './mannequin'

/** Après un coup, l'enchaînement continue si le suivant part avant ce temps, en secondes. */
export const ENCHAINE = 0.55
/** Au-dessus de cette hauteur, sa cible se frappe en l'air. En mètres. */
const EN_HAUT = 0.7
/** Plus loin que ça, il arrive en vol, le genou ou la pointe de sa lame la première. */
const LOIN = 4.2
/** À plus de cet angle, l'autre est dans son dos : à cette distance au plus, le coude part tout seul. */
const [DANS_LE_DOS, PRES] = [2.1, 3.8]
/** Un mur à cette distance derrière l'autre, sous cet angle au moins, vu à ces hauteurs. */
const [MUR, DE_FACE, HAUTEURS] = [4.2, 0.6, [0.6, 1.5]] as const

/** Au tentacule, plus loin que ça, il pique d'abord. En mètres. */
const PIQUE_DABORD = 4.4

/**
 * Quel coup vient ensuite. Les coups rapides et ceux de l'arme comptent dans le même enchaînement : on passe de l'un à l'autre à tout moment.
 * Le joueur choisit la touche, la situation choisit le coup.
 */
export class Enchainement {
  /** Combien il en a donné de suite, toutes touches confondues, et quelle suite il joue de ses poings. */
  private rang = 0
  private suite = 0
  private fin = 0
  private haut = false
  /** Ses tentacules ont commencé par piquer. */
  private pique = false
  /** Le fouet ne finit pas deux fois de suite. */
  fouetPret = true
  /** Temps depuis la fin du dernier coup. */
  depuis = Infinity

  revenir(): void {
    this.rang = this.suite = this.fin = 0
    this.haut = this.pique = false
    this.fouetPret = true
    this.depuis = Infinity
  }

  /** Sa cible s'est couverte, ou il vient de finir quelqu'un : tout est à refaire, avec une autre suite. */
  recommencer(): void {
    this.rang = 0
    this.suite = (this.suite + 1) % SUITES.length
  }

  /** Il le finit au fouet. */
  auFouet(): void {
    this.recommencer()
    this.fouetPret = false
  }

  /** Au sol, le prochain coup finit cette cible : c'est le dernier de la suite, ou elle n'a plus de garde. */
  finit(cible: Mannequin, forme: Forme): boolean {
    return cible.surSesPieds && (cible.sansDefense || (!this.haut && this.rang >= this.enCours(forme).length && this.depuis <= ENCHAINE))
  }

  private enCours(forme: Forme): readonly Coup[] {
    return forme === 'lame' ? A_LA_LAME : forme === 'tentacules' ? AUX_TENTACULES : SUITES[this.suite]!
  }

  /** `forme` : ce avec quoi il frappe. `garde` : la touche reste enfoncée. */
  choisir(jeu: Jeu, cible: Mannequin | null, forme: Forme, garde: boolean): Coup {
    if (this.depuis > ENCHAINE && this.rang > 0) this.recommencer()
    if (garde) {
      this.recommencer()
      return forme === 'normale' ? UPPERCUT : forme === 'lame' ? FENDOIR_LOURD : TOUPIE_LOURDE
    }
    const haut = cible ? enHaut(jeu, cible) : !jeu.corps.auSol
    if (haut !== this.haut) this.rang = 0
    this.haut = haut
    if (haut) {
      const suite = forme === 'lame' ? LAME_EN_LAIR : forme === 'tentacules' ? TENTACULES_EN_LAIR : EN_LAIR
      return suite[this.rang++ % suite.length]!
    }
    if (cible && this.finit(cible, forme)) {
      this.recommencer()
      this.fouetPret = true
      if (forme === 'lame') return jeu.combat.autresAutour(jeu, cible, GRAND_TOUR) ? MOISSON : FENDOIR
      if (forme === 'tentacules') return TOUPIE
      return dansCetteSituation(jeu, cible) ?? FINS[this.fin++ % FINS.length]!
    }
    if (this.rang >= this.enCours(forme).length) this.recommencer()
    const rang = this.rang++
    const loin = cible ? Math.hypot(cible.x - jeu.corps.x, cible.z - jeu.corps.z) : 0
    if (forme === 'lame') return rang === 0 && loin > LOIN ? RUEE : A_LA_LAME[rang]!
    if (forme === 'tentacules') {
      if (rang === 0) this.pique = loin > PIQUE_DABORD
      return AUX_TENTACULES[this.pique && rang < 2 ? 1 - rang : rang]!
    }
    return (cible && selonLaPlace(jeu, cible, rang === 0)) ?? this.enCours(forme)[rang]!
  }
}

function enHaut({ terrain }: Jeu, { enLAir, x, y, z }: Mannequin): boolean {
  return enLAir && y - (terrain.sol(x, z, 0.2, y + 0.2)?.hauteur ?? -Infinity) > EN_HAUT
}

/** L'autre est dans son dos, ou loin. */
function selonLaPlace({ corps }: Jeu, cible: Mannequin, premier: boolean): Coup | null {
  const [ex, ez] = [cible.x - corps.x, cible.z - corps.z]
  const loin = Math.hypot(ex, ez)
  if (corps.auSol && loin < PRES && Math.abs(angleCourt(Math.atan2(ex, ez) - corps.cap)) > DANS_LE_DOS) return COUDE
  return premier && loin > LOIN ? GENOU_SAUTE : null
}

/** Pour finir : plusieurs autour de lui, ou un mur derrière l'autre. */
export function dansCetteSituation(jeu: Jeu, cible: Mannequin): Coup | null {
  const { corps, terrain, combat } = jeu
  if (combat.entoure(cible)) return BALAYAGE
  const [ex, ez] = [cible.x - corps.x, cible.z - corps.z]
  const loin = Math.hypot(ex, ez) || 1
  const [dx, dz] = [ex / loin, ez / loin]
  const mur = HAUTEURS.every((haut) => {
    const impact = terrain.rayon(cible.x, cible.y + haut, cible.z, dx, 0, dz, MUR, ({ element }) => element.role !== 'limite')
    return impact !== null && Math.abs(impact.nx * dx + impact.nz * dz) > DE_FACE
  })
  return mur ? REPOUSSE : null
}
