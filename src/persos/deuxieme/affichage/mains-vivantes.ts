import { borner, lisser, melanger, palier } from '../../../commun/maths'
import type { Coup } from '../simulation/combat/coups'
import type { EvenementDuDeuxieme, GenreDExplosion } from '../simulation/evenements'
import { DETENTE, GESTE, SE_REMET } from '../simulation/tirs'
import dessinees from '../mains-dessinees.json'
import { mainsQuiPoussent } from './bras'
import type { VueDuDeuxieme } from './vue'

/**
 * Ses mains, quand elle se bat : souples, le poing se serre juste avant de toucher, et la paume s'ouvre d'un coup quand elle explose.
 * Quand elle vole, se propulse, se renvoie ou esquive, elles gardent leur pose, et vivent autour de chaque explosion : ramassées avant, grandes ouvertes, puis le recul les referme.
 * C'est la règle par défaut. Une animation qui a besoin de mains précises porte une étiquette dans `mains-dessinees.json` :
 *   "Boxe saisie": true                                  les deux mains, tout le long, viennent de Blender
 *   "Boxe saisie": [{ "main": "D", "de": 0.2, "a": 0.6 }]  la droite seulement, entre ces deux parts du geste ; sans `main`, les deux
 * L'export de Blender (`vol-poses/outils/export.py`) lit le même fichier : sans étiquette, il ne donne pas les doigts au jeu.
 */
export type Etiquettes = Readonly<Record<string, true | readonly { readonly main?: 'G' | 'D'; readonly de?: number; readonly a?: number }[]>>
export const MAINS_DESSINEES = dessinees as unknown as Etiquettes

/** D'une main à l'autre façon de faire, de ce temps-là : ses doigts ne sautent pas. En secondes. */
const FOND = 0.06
/** De 0 à 1 : de combien les doigts de cette main sont ceux de l'animation, à cet endroit du geste. */
export function partDessinee(main: 'G' | 'D', nom: string, place: number, duree: number, etiquettes: Etiquettes = MAINS_DESSINEES): number {
  const une = etiquettes[nom]
  if (!une) return 0
  if (une === true) return 1
  const bord = FOND / duree
  return une.reduce((part, { main: la, de = 0, a = 1 }) => {
    if (la && la !== main) return part
    const entre = de <= 0 ? 1 : palier(de - bord, de, place)
    return Math.max(part, entre * (a >= 1 ? 1 : 1 - palier(a, a + bord, place)))
  }, 0)
}

/** 1 : le poing serré. 0 : la main naturelle. -1 : grande ouverte, les doigts écartés. */
const [SOUPLE, EN_GARDE, SERRE, ACCOMPAGNE, AU_SOL] = [0.45, 0.55, 1, 0.8, -0.7]
/** Une main en garde n'est jamais immobile : elle se serre et se relâche d'autant, à ce rythme, jamais avec l'autre. */
const [VIT, RYTHME, DECALEE] = [0.1, 2.6, 2.1]
/** Elle suit ce qu'on lui demande à cette vivacité. */
const SUIT = 70

/** Le poing, à tant de secondes du choc. */
const frappe = (t: number, a: number): number => melanger(SOUPLE, a, palier(-0.07, -0.015, t) * (1 - palier(0.07, 0.24, t)))
/** La paume : elle se ramasse, s'ouvre d'un coup quand ça part, puis le recul la referme à moitié. */
const explose = (t: number): number => (t < -0.05 ? melanger(SOUPLE, 0.75, palier(-0.16, -0.06, t)) : t < 0.11 ? melanger(0.75, -1, palier(-0.05, 0, t)) : melanger(-1, SOUPLE, palier(0.11, 0.34, t)))

function pourUnCoup({ souffles, membre, deux, nom, touche, duree }: Coup, place: number, donne: boolean): number {
  if (nom === 'Boxe moulin') return melanger(SOUPLE, AU_SOL, palier(0.06, 0.16, place) * (1 - palier(0.82, 0.95, place)))
  const t = (place - touche) * duree
  if (souffles?.some(({ genre }) => genre === 'paumes')) return explose(t)
  return frappe(t, membre === 'main' && (donne || deux) ? SERRE : ACCOMPAGNE)
}

/** Celles-là partent de ses deux mains, sauf si l'explosion dit lesquelles. Les autres ne sont pas dans ses paumes, ou c'est un coup. */
const DES_DEUX: ReadonlySet<GenreDExplosion> = new Set(['propulsion', 'départ', 'frein', 'charge', 'bout', 'vol', 'super saut', 'rebond', 'retient'] as const)
/** Elle se ramasse avant R1, au plus ce temps-là, et ses paumes restent à ses explosions tant de secondes après la dernière, puis reprennent leur pose. */
const [SE_RAMASSE, RESTE, REPREND] = [0.4, 0.3, 0.55]
/** Une toute petite explosion n'ouvre la main qu'à moitié. */
const A_PEINE = 0.5

/** Les mains d'où part cette explosion : 1 la gauche, -1 la droite. Comme dans `explosions.ts`. */
export function mainsQuiExplosent({ genre, mains, dx, dz }: Pick<Extract<EvenementDuDeuxieme, { nom: 'explosion' }>, 'genre' | 'mains' | 'dx' | 'dz'>, { cap, bond, esquive }: Pick<VueDuDeuxieme, 'cap' | 'bond' | 'esquive'>): readonly number[] {
  if (DES_DEUX.has(genre)) return mains ?? [1, -1]
  if (genre === 'main') return mains ?? mainsQuiPoussent(dx, dz, cap)
  if (genre === 'bond') return [bond?.aGauche ? 1 : -1]
  if (genre === 'esquive') return mains ?? (esquive?.geste.deux ? [1, -1] : [esquive?.aDroite ? 1 : -1])
  return []
}

interface Main {
  forme: number
  /** De 0 à 1 : à quel point le jeu la pose, hors du combat. */
  prend: number
  /** Depuis sa dernière explosion, et la force de celle-ci. Depuis qu'elle se ramasse, ou null. */
  depuis: number
  force: number
  ramasse: number | null
}
const neuve = (): Main => ({ forme: SOUPLE, prend: 0, depuis: Infinity, force: 0, ramasse: null })

export class MainsVivantes {
  readonly G = neuve()
  readonly D = neuve()
  private heure = 0

  oublier(): void {
    Object.assign(this.G, neuve())
    Object.assign(this.D, neuve())
  }

  /** R1 est tombé : ses deux mains se ramassent, l'explosion va partir. */
  ramasser(): void {
    this.G.ramasse = this.D.ramasse = 0
  }

  /** Une explosion part de ces mains-là, de force 0 à 1. */
  pousser(mains: readonly number[], force: number): void {
    for (const main of mains) Object.assign(main > 0 ? this.G : this.D, { depuis: 0, force: melanger(A_PEINE, 1, borner(force, 0, 1)), ramasse: null })
  }

  /** `hautes` : à quelle hauteur du sol est chaque main, en mètres. */
  avancer({ coup, jet, visee, danse }: Pick<VueDuDeuxieme, 'coup' | 'jet' | 'visee' | 'danse'>, dt: number, hautes: Readonly<Record<'G' | 'D', number>> = { G: 1, D: 1 }): void {
    this.heure += dt
    for (const main of ['G', 'D'] as const) {
      const elle = this[main]
      elle.depuis += dt
      if (elle.ramasse !== null && (elle.ramasse += dt) > SE_RAMASSE) elle.ramasse = null
      const pousse = elle.ramasse !== null ? 1 : 1 - palier(RESTE, REPREND, elle.depuis)
      let but = EN_GARDE + VIT * Math.sin(this.heure * RYTHME + (main === 'G' ? 0 : DECALEE))
      if (coup) but = pourUnCoup(coup.geste, coup.place, main === (coup.aGauche ? 'G' : 'D'))
      // Elle danse : à plat quand elle s'appuie dessus, ouverte quand elle tire, et souple le reste du temps.
      else if (danse) but = danse.dOu === (main === 'G' ? 1 : -1) ? explose(danse.temps) : melanger(AU_SOL, 0.1, palier(0.12, 0.35, hautes[main]))
      else if (visee) but = visee.lachee === null ? melanger(SOUPLE, 0.85, visee.charge) : explose(visee.lachee * SE_REMET - DETENTE)
      else if (jet && main === (jet.aGauche ? 'G' : 'D')) but = explose(jet.place * GESTE - DETENTE)
      else if (elle.ramasse !== null) but = 0.75
      else if (pousse > 0) but = melanger(SOUPLE, explose(elle.depuis), elle.force)
      elle.forme = borner(lisser(elle.forme, but, SUIT, dt), -1, 1)
      elle.prend = lisser(elle.prend, pousse, SUIT, dt)
    }
  }
}
