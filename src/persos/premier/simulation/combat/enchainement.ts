import { angleCourt } from '../../../../commun/maths'
import type { Mannequin } from '../../../../simulation/adversaires/mannequin'
import type { Jeu } from '../jeu'
import { BALAYAGE, COUDE, type Coup, EN_LAIR, FINS, FINS_DANS_LE_TAS, GENOU_SAUTE, LANCEURS, REPOUSSE, SUITES } from './coups'
import { ECHASSES, ECLAIR, FENDOIR, FINS_A_LA_LAME, FINS_AUX_TENTACULES, FINS_ENTOURE, GRAND_TOUR, LAME_EN_LAIR, MOISSON, PIEUX, PIQUE, RUEE, SUITES_A_LA_LAME, SUITES_AUX_TENTACULES, TENTACULES_EN_LAIR } from './coups-formes'
import { ATTRAPE, CYCLONE, FRONDE, LOURDS_A_LA_LAME, LOURDS_AUX_TENTACULES } from './coups-lourds'
import type { Forme } from './formes'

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
/** Un coup lourd qui n'envoie rien devant lui ne va pas plus loin que ça. En mètres. */
const HORS_DE_PORTEE = 5
/** Avec quoi il frappe : ses suites. */
const DE_CHAQUE_FORME: Readonly<Record<Forme, readonly (readonly Coup[])[]>> = { normale: SUITES, lame: SUITES_A_LA_LAME, tentacules: SUITES_AUX_TENTACULES }
const DANS_LES_AIRS: Readonly<Record<Forme, readonly (readonly Coup[])[]>> = { normale: EN_LAIR, lame: LAME_EN_LAIR, tentacules: TENTACULES_EN_LAIR }
/** Et touche gardée. */
const LOURDS: Readonly<Record<Forme, readonly Coup[]>> = { normale: LANCEURS, lame: LOURDS_A_LA_LAME, tentacules: LOURDS_AUX_TENTACULES }
/** Pour le traverser, il lui faut cette place derrière l'autre. Pour se hisser sur ses tentacules, cette hauteur libre. En mètres. */
const [DERRIERE, AU_DESSUS] = [2.9, 3.8]

/**
 * Quel coup vient ensuite. Les coups rapides et ceux de l'arme comptent dans le même enchaînement : on passe de l'un à l'autre à tout moment.
 * Le joueur choisit la touche, la situation choisit le coup.
 */
export class Enchainement {
  /** Combien il en a donné de suite, toutes touches confondues, et quelle suite il joue. */
  private rang = 0
  private suite = 0
  private fin = 0
  /** Combien de coups lourds il a donnés avec chaque arme : lequel vient ensuite. */
  private lourds: Record<Forme, number> = { normale: 0, lame: 0, tentacules: 0 }
  /** Combien de fois il s'est battu en l'air : à chaque fois une autre suite. */
  private envol = -1
  private haut = false
  /** Le fouet ne finit pas deux fois de suite. */
  fouetPret = true
  /** Temps depuis la fin du dernier coup. */
  depuis = Infinity

  revenir(): void {
    this.rang = this.suite = this.fin = 0
    this.lourds = { normale: 0, lame: 0, tentacules: 0 }
    this.envol = -1
    this.haut = false
    this.fouetPret = true
    this.depuis = Infinity
  }

  /** Sa cible s'est couverte, ou il vient de finir quelqu'un : tout est à refaire, avec une autre suite. */
  recommencer(): void {
    this.rang = 0
    this.suite++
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
    const suites = DE_CHAQUE_FORME[forme]
    return suites[this.suite % suites.length]!
  }

  /** Chacune son tour, jamais deux fois la même. À chaque tour, elles se décalent d'un cran : une même suite ne finit pas toujours pareil. */
  private uneFin(fins: readonly Coup[]): Coup {
    const n = this.fin++
    return fins[(n + (fins.length > 2 ? Math.floor(n / fins.length) : 0)) % fins.length]!
  }

  /** Le coup lourd qui vient ensuite : chacun son tour, parmi ceux qui conviennent ici. */
  private prochainLourd(jeu: Jeu, cible: Mannequin | null, forme: Forme, sauf?: Coup): Coup {
    const lourds = LOURDS[forme]
    const tour = this.lourds[forme]
    return lourds.map((_, n) => lourds[(tour + n) % lourds.length]!).find((lourd) => lourd !== sauf && convient(jeu, lourd, cible)) ?? lourds[0]!
  }

  /** C'est au tour de celui qui l'attrape. */
  vaAttraper(jeu: Jeu, cible: Mannequin): boolean {
    return this.prochainLourd(jeu, cible, 'tentacules') === ATTRAPE
  }

  /** Il part : un autre viendra après lui. */
  lourdParti(lourd: Coup, forme: Forme): Coup {
    this.lourds[forme] = LOURDS[forme].indexOf(lourd) + 1
    this.recommencer()
    return lourd
  }

  /** `forme` : ce avec quoi il frappe. `garde` : la touche reste enfoncée. */
  choisir(jeu: Jeu, cible: Mannequin | null, forme: Forme, garde: boolean): Coup {
    if (this.depuis > ENCHAINE && this.rang > 0) this.recommencer()
    // Attraper est un mouvement à part : voir `ecrasement.ts`.
    if (garde) return this.lourdParti(this.prochainLourd(jeu, cible, forme, ATTRAPE), forme)
    const loin = cible ? Math.hypot(cible.x - jeu.corps.x, cible.z - jeu.corps.z) : 0
    const haut = cible ? enHaut(jeu, cible) : !jeu.corps.auSol
    if (haut !== this.haut) this.rang = 0
    if (haut && this.rang === 0) this.envol++
    this.haut = haut
    if (haut) {
      const suites = DANS_LES_AIRS[forme]
      const suite = suites[this.envol % suites.length]!
      // À bout, il ne remonte plus : le dernier coup de la suite le renvoie au sol.
      if (cible?.aBout) {
        this.recommencer()
        return suite.at(-1)!
      }
      return suite[this.rang++ % suite.length]!
    }
    if (cible && this.finit(cible, forme)) {
      this.recommencer()
      this.fouetPret = true
      if (forme === 'normale') {
        const fin = dansCetteSituation(jeu, cible)
        return fin === BALAYAGE ? this.uneFin(FINS_DANS_LE_TAS) : (fin ?? this.uneFin(FINS))
      }
      const entoure = jeu.pouvoirs.combat.autresAutour(jeu, cible, GRAND_TOUR)
      if (forme === 'tentacules') {
        const fin = this.uneFin(entoure ? FINS_ENTOURE : FINS_AUX_TENTACULES)
        return fin === ECHASSES && !peutSeHisser(jeu) ? PIEUX : fin
      }
      if (entoure) return MOISSON
      const fin = this.uneFin(FINS_A_LA_LAME)
      return fin === ECLAIR && !peutLeTraverser(jeu, cible) ? FENDOIR : fin
    }
    if (this.rang >= this.enCours(forme).length) this.recommencer()
    const rang = this.rang++
    if (forme === 'lame' && rang === 0 && loin > LOIN) return RUEE
    if (forme === 'tentacules' && rang === 0 && loin > PIQUE_DABORD) return PIQUE
    return (forme === 'normale' && cible && selonLaPlace(jeu, cible, rang === 0)) || this.enCours(forme)[rang]!
  }
}

function enHaut({ terrain }: Jeu, { enLAir, x, y, z }: Mannequin): boolean {
  return enLAir && y - (terrain.sol(x, z, 0.2, y + 0.2)?.hauteur ?? -Infinity) > EN_HAUT
}

/** Celui-là va assez loin, et a de quoi faire. */
function convient(jeu: Jeu, lourd: Coup, cible: Mannequin | null): boolean {
  if (!cible) return lourd !== ATTRAPE && lourd !== FRONDE
  if (Math.hypot(cible.x - jeu.corps.x, cible.z - jeu.corps.z) >= (lourd.loin ?? lourd.onde?.loin ?? HORS_DE_PORTEE)) return false
  return lourd === ATTRAPE ? cible.surSesPieds : lourd !== CYCLONE || jeu.pouvoirs.combat.autresAutour(jeu, cible, GRAND_TOUR)
}

/** L'autre est dans son dos, ou loin. */
function selonLaPlace({ corps }: Jeu, cible: Mannequin, premier: boolean): Coup | null {
  const [ex, ez] = [cible.x - corps.x, cible.z - corps.z]
  const loin = Math.hypot(ex, ez)
  if (corps.auSol && loin < PRES && Math.abs(angleCourt(Math.atan2(ex, ez) - corps.cap)) > DANS_LE_DOS) return COUDE
  return premier && loin > LOIN ? GENOU_SAUTE : null
}

/** Rien ne l'arrête derrière l'autre, et il y a du sol pour s'y poser. */
function peutLeTraverser({ corps, terrain }: Jeu, cible: Mannequin): boolean {
  const [ex, ez] = [cible.x - corps.x, cible.z - corps.z]
  const loin = Math.hypot(ex, ez) || 1
  const [dx, dz] = [ex / loin, ez / loin]
  const sol = terrain.sol(cible.x + dx * DERRIERE, cible.z + dz * DERRIERE, 0.2, cible.y + 0.5)
  return sol !== null && cible.y - sol.hauteur < 0.5 && HAUTEURS.every((haut) => terrain.rayon(cible.x, cible.y + haut, cible.z, dx, 0, dz, DERRIERE) === null)
}

const peutSeHisser = ({ corps: { x, y, z }, terrain }: Jeu): boolean => terrain.plafond(x, z, 0.4, y + 1) > y + AU_DESSUS

/** Pour finir : plusieurs autour de lui, ou un mur derrière l'autre. */
export function dansCetteSituation(jeu: Jeu, cible: Mannequin): Coup | null {
  const { corps, terrain } = jeu
  const { combat } = jeu.pouvoirs
  if (combat.entoure(jeu, cible)) return BALAYAGE
  const [ex, ez] = [cible.x - corps.x, cible.z - corps.z]
  const loin = Math.hypot(ex, ez) || 1
  const [dx, dz] = [ex / loin, ez / loin]
  const mur = HAUTEURS.every((haut) => {
    const impact = terrain.rayon(cible.x, cible.y + haut, cible.z, dx, 0, dz, MUR, ({ element }) => element.role !== 'limite')
    return impact !== null && Math.abs(impact.nx * dx + impact.nz * dz) > DE_FACE
  })
  return mur ? REPOUSSE : null
}
