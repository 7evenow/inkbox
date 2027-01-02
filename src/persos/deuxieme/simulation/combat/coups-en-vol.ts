/** Ses nouveaux coups là-haut (Carré) : dix coups, et l'arbre qui dit lequel peut suivre lequel. Dessins : `coups-poses/outils/aeriens.py`. */
import { hasard } from '../../../../commun/maths'
import type { Effet } from '../../../../simulation/adversaires/effets'
import { type Coup, coup } from './coups'
import { boxe } from './coups-de-boxe'
import emporte from './emporte.json'

/** Elle est légère : chaque coup la fait passer un peu autour de lui, et les garde tous les deux en l'air. `dessus` : elle le frappe plus haut que lui de tant. `tourne` : en degrés. */
const enVol = (un: Coup, tourne: number, suite: number, dessus = 0): Coup => ({ ...un, suite, enLAir: { dessus }, boxe: { ...un.boxe!, tourne: (tourne * Math.PI) / 180 } })
const flotte = (comment: 'plié' | 'cambré' | 'tourne', monte: number): Effet => ({ genre: 'suspend', plie: comment === 'plié', pousse: 0.5, monte, tourne: comment === 'tourne' })

// Pour ouvrir : vif, et tout de suite sur lui.
const GENOU = enVol(boxe('D', 0.21, 0.9, [], coup('Boxe air genou', 'genou', [0.3167, 0.4211], [0.66, 1.15], [0.07, 0.65], flotte('plié', 0.45))), 40, 0.68)
const MONTANT = enVol(boxe('D', 0.19, 1.2, [], coup('Boxe air montant', 'main', [0.35, 0.381], [0.66, 1.5], [0.075, 0.7], flotte('cambré', 0.6))), 35, 0.66)
// Au milieu : elle change de côté.
const COUDE = enVol(boxe('G', 0.15, 0.1, [], coup('Boxe air coude', 'coude', [0.3333, 0.45], [0.74, 1.36], [0.075, 0.7], flotte('tourne', 0.3))), 30, 0.72)
const CROCHET = enVol(boxe('G', 0.15, 0.1, [], coup('Boxe air crochet', 'main', [0.3333, 0.35], [0.78, 1.42], [0.075, 0.7], flotte('tourne', 0.25))), 35, 0.7)
const FOUETTE = enVol(boxe('G', 0.18, 0.2, [{ a: 0.06, ou: 'piedG', taille: 0.34 }], coup('Boxe air fouette', 'pied', [0.3667, 0.3636], [0.9, 1.3], [0.08, 0.75], flotte('tourne', 0.25))), 35, 0.72)
// Puis plus ample.
const TIBIA = enVol(boxe('D', 0.16, 0.2, [{ a: 0.06, ou: 'piedD', taille: 0.34 }], coup('Boxe air tibia', 'pied', [0.4167, 0.32], [0.95, 1.14], [0.085, 0.8], flotte('cambré', 0.25))), 30, 0.74)
const CISEAUX = enVol(boxe('D', 0.17, 1, [{ a: 0.14, ou: 'piedD', taille: 0.36 }], coup('Boxe air ciseaux', 'pied', [0.4, 0.375], [0.82, 1.45], [0.085, 0.8], flotte('cambré', 0.5))), 35, 0.74)

/** Tout son poids au dernier : il s'écrase au sol. Elle, elle reste en haut. */
const ecrase = (un: Coup, tourne: number, dessus: number): Coup => ({ ...enVol(un, tourne, 0.8), enLAir: { dessus, recul: [1.2, 7] }, grand: true, lourd: true })
const VERS_LE_BAS: Effet = { genre: 'projette', plie: false, pousse: 2.5, monte: -25 }
/** Un salto avant, et son talon s'abat. */
const TALON = ecrase(boxe('D', 0.36, -1.1, [{ a: 0.33, ou: 'piedD', taille: 0.55 }], coup('Boxe air talon', 'pied', [0.55, 0.4545], [0.95, 1.4], [0.15, 1], VERS_LE_BAS)), 35, 0.4)
/** Tout le corps en arc, et ses deux poings l'abattent. */
const MARTEAU = ecrase(boxe('D', 0.29, -1.1, [{ a: 0.33, ou: 'coudeG', taille: 0.5 }], coup('Boxe air marteau', 'main', [0.5667, 0.4118], [1.1, 1.4], [0.15, 1], VERS_LE_BAS)), 30, 0.35)
/** En boule, elle tourne au-dessus de lui, puis ses deux talons partent ensemble. */
const PIEDS_JOINTS = ecrase(boxe('D', 0.32, -1, [{ a: 0.33, ou: 'piedD', taille: 0.55 }], { ...coup('Boxe air pieds joints', 'pied', [0.5667, 0.4118], [0.85, 1.35], [0.15, 1], VERS_LE_BAS), deux: true }), 25, 0.75)

/** L'arbre : après celui-ci, lesquels. Ceux d'une même branche s'enchaînent bien : son élan va déjà de ce côté. */
const SUITES: ReadonlyMap<Coup, readonly Coup[]> = new Map([
  [GENOU, [COUDE, FOUETTE]],
  [MONTANT, [CROCHET, FOUETTE]],
  [COUDE, [TIBIA, CISEAUX]],
  [CROCHET, [TIBIA, CISEAUX]],
  [FOUETTE, [TIBIA, CISEAUX]],
  [TIBIA, [PIEDS_JOINTS, MARTEAU]],
  [CISEAUX, [TALON, MARTEAU]],
])
const OUVRENT = [GENOU, MONTANT] as const
export const EN_VOL: readonly Coup[] = [...SUITES.keys()]
export const ECRASENT: readonly Coup[] = [TALON, MARTEAU, PIEDS_JOINTS]

/** Triangle, tout contre lui là-haut (`coups-poses/outils/trois_air.py`). Une petite explosion de sa gauche la fait pivoter, et sa paume droite éclate sur son ventre : il part à plat, à quelques mètres, et R1 l'y rejette. */
export const REPOUSSE: Coup = {
  ...boxe('D', 0.13, 0, [], coup('Boxe air repousse', 'main', [0.55, 0.2727], [1, 1.08], [0.08, 0.75], { genre: 'projette', plie: false, pousse: 9, monte: 1.6, releve: true })),
  ...{ suite: 0.6, enLAir: { dessus: 0, recul: [2.6, 2.6], repousse: true }, souffles: [{ a: 0.091, genre: 'pivote' }, { a: 0.2727, genre: 'paumes' }] },
}
/** Il n'a plus rien, ou il y est depuis trop longtemps : la même, et tout part avec. */
export const REPOUSSE_LOIN: Coup = {
  ...REPOUSSE,
  ...{ arret: 0.14, poids: 1, grand: true, effet: { genre: 'projette', plie: true, pousse: 18, monte: 2.4, vol: 'culbute' }, enLAir: { dessus: 0, recul: [4.5, 4] }, souffles: [{ a: 0.091, genre: 'pivote' }, { a: 0.2727, genre: 'face' }] },
}

/** Triangle gardé là-haut : elle l'attrape au col, l'autre main explose vers le ciel, et ils tombent ensemble. Voir `emporter.ts`. */
const tenu = (nom: string, { duree, touche }: { duree: number; touche: number }, plus: Partial<Coup>): Coup => ({ ...boxe('D', 0, 0, [], coup(nom, 'main', [duree, touche], [1, 1.2], [0.05, 0.6], { genre: 'encaisse', reaction: 'secousse', miroir: false, pousse: 0 })), ...plus })
export const SAISIT = tenu('Boxe air saisie', emporte.saisie, { distance: emporte.saisie.distance, souffles: [{ a: 0.75, genre: 'plonge' }] })
/** Il n'y touche personne. */
export const TOMBE_AVEC = tenu('Boxe air descente', { ...emporte.chute, touche: -9 }, {})
export const PLAQUE = tenu('Boxe air plaque', emporte.plaque, { suite: 0.72, arret: 0.15, poids: 1, hauteur: 0.3, grand: true, effet: { genre: 'projette', plie: false, pousse: 0.6, monte: 4.2 }, rayon: 3.4, auxAutres: { genre: 'projette', plie: true, pousse: 9, monte: 5 } })

export const GESTES_EN_VOL: readonly string[] = [...EN_VOL, ...ECRASENT, REPOUSSE, SAISIT, TOMBE_AVEC, PLAQUE].map(({ nom }) => nom)

/** Un chemin dans l'arbre : trois coups, et celui qui l'écrase. */
export type Chemin = readonly Coup[]
const depuis = (un: Coup): Chemin[] => SUITES.get(un)?.flatMap((suivant) => depuis(suivant).map((reste) => [un, ...reste])) ?? [[un]]
export const CHEMINS: readonly Chemin[] = OUVRENT.flatMap(depuis)

/** Du sol, une explosion sous son pied la jette sur lui. */
const DU_SOL: ReadonlyMap<Coup, Coup> = new Map(OUVRENT.map((un) => [un, { ...un, claques: [{ a: 0.06, ou: 'piedG', taille: 0.5 }] }]))
export const depuisLeSol = (un: Coup): Coup => DU_SOL.get(un) ?? un

/** Elle choisit son chemin : celui qui ressemble le moins aux deux derniers, et qu'elle a le moins donné. Jamais deux fois de suite la même fin. */
export class Arbre {
  private readonly tirage = hasard(83)
  private readonly donnes = new Map<Chemin, number>()
  private derniers: readonly Chemin[] = []

  tirer(): Chemin {
    const pareils = (un: Chemin, autre: Chemin | undefined): number => un.filter((coup, i) => autre?.[i] === coup).length
    const note = (un: Chemin): number => {
      const [dernier, avant] = this.derniers
      return (un.at(-1) === dernier?.at(-1) ? 100 : 0) + (pareils(un, dernier) > 1 ? 50 : 0) + 6 * pareils(un, dernier) + 2 * pareils(un, avant) + 5 * (this.donnes.get(un) ?? 0) + this.tirage()
    }
    const choisi = CHEMINS.map((un) => [un, note(un)] as const).reduce((a, b) => (b[1] < a[1] ? b : a))[0]
    this.donnes.set(choisi, (this.donnes.get(choisi) ?? 0) + 1)
    this.derniers = [choisi, ...this.derniers.slice(0, 1)]
    return choisi
  }
}
