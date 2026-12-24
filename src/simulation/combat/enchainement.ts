import { angleCourt } from '../../commun/maths'
import type { Jeu } from '../jeu'
import { BALAYAGE, COUDE, type Coup, EN_LAIR, FINS, GENOU_SAUTE, REPOUSSE, SUITES, UPPERCUT } from './coups'
import { FENDOIR, FOUETTE, MOISSON, PIQUE, RAFALE, REVERS_DE_LAME, TAILLE } from './coups-formes'
import type { Forme } from './formes'
import type { Mannequin } from './mannequin'

/** Après un coup, l'enchaînement continue si le suivant part avant ce temps, en secondes. */
export const ENCHAINE = 0.55
/** Au-dessus de cette hauteur, sa cible se frappe en l'air. En mètres. */
const EN_HAUT = 0.7
/** Plus loin que ça, il arrive en vol, le genou le premier. */
const LOIN = 4.2
/** À plus de cet angle, l'autre est dans son dos : à cette distance au plus, le coude part tout seul. */
const [DANS_LE_DOS, PRES] = [2.1, 3.8]
/** Un mur à cette distance derrière l'autre, sous cet angle au moins, vu à ces hauteurs. */
const [MUR, DE_FACE, HAUTEURS] = [4.2, 0.6, [0.6, 1.5]] as const

/** Au tentacule, plus loin que ça, il joue la seconde suite : il pique d'abord. En mètres. */
const PIQUE_DABORD = 4.4
/** Au sol, ce qu'il enchaîne dans chaque forme avant le coup qui finit. */
const ENCHAINEMENTS: Record<Forme, readonly (readonly Coup[])[]> = { normale: SUITES, lame: [[TAILLE, REVERS_DE_LAME]], tentacules: [[FOUETTE, PIQUE], [PIQUE, FOUETTE]] }

/** Quel coup vient ensuite. La touche est toujours la même : c'est la situation qui choisit. */
export class Enchainement {
  /** Combien il en a donné de suite, et quelle suite il joue. */
  private rang = 0
  private suite = 0
  private fin = 0
  private haut = false
  private forme: Forme = 'normale'
  /** Le fouet ne finit pas deux fois de suite. */
  fouetPret = true
  /** Temps depuis la fin du dernier coup. */
  depuis = Infinity

  revenir(): void {
    this.changer('normale')
    this.fin = 0
    this.haut = false
    this.fouetPret = true
    this.depuis = Infinity
  }

  /** Une autre forme, d'autres coups. */
  changer(forme: Forme): void {
    this.forme = forme
    this.rang = this.suite = 0
  }

  /** Sa cible s'est couverte, ou il vient de finir quelqu'un : tout est à refaire, avec une autre suite. */
  recommencer(): void {
    this.rang = 0
    this.suite = (this.suite + 1) % ENCHAINEMENTS[this.forme].length
  }

  /** Il le finit au fouet. */
  auFouet(): void {
    this.recommencer()
    this.fouetPret = false
  }

  /** Au sol, le prochain coup finit cette cible : c'est le dernier de la suite, ou elle n'a plus de garde. */
  finit(cible: Mannequin): boolean {
    return cible.surSesPieds && (cible.sansDefense || (!this.haut && this.rang === this.enCours.length && this.depuis <= ENCHAINE))
  }

  private get enCours(): readonly Coup[] {
    return ENCHAINEMENTS[this.forme][this.suite]!
  }

  choisir(jeu: Jeu, cible: Mannequin | null, garde: boolean): Coup {
    if (this.depuis > ENCHAINE && this.rang > 0) this.recommencer()
    if (garde) {
      this.rang = 0
      return UPPERCUT
    }
    const haut = cible ? enHaut(jeu, cible) : !jeu.corps.auSol
    if (haut !== this.haut) this.rang = 0
    this.haut = haut
    if (haut) return this.avancer(EN_LAIR)
    if (cible && this.finit(cible)) {
      this.recommencer()
      this.fouetPret = true
      if (this.forme === 'lame') return jeu.combat.entoure(cible) ? MOISSON : FENDOIR
      if (this.forme === 'tentacules') return RAFALE
      return dansCetteSituation(jeu, cible) ?? FINS[this.fin++ % FINS.length]!
    }
    if (this.rang === this.enCours.length) this.recommencer()
    if (this.forme === 'tentacules' && this.rang === 0) this.suite = cible && Math.hypot(cible.x - jeu.corps.x, cible.z - jeu.corps.z) > PIQUE_DABORD ? 1 : 0
    const voulu = this.avancer(this.enCours, this.enCours.length + 1)
    if (this.forme !== 'normale') return voulu
    return (cible && selonLaPlace(jeu, cible, this.rang === 1)) ?? voulu
  }

  private avancer(coups: readonly Coup[], tour = coups.length): Coup {
    const coup = coups[this.rang]!
    this.rang = (this.rang + 1) % tour
    return coup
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
