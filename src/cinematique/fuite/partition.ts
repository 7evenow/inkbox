/**
 * La fuite, sur le toit du parking, juste après le final : à genoux, il rappelle toute son encre, se relève blessé, lui dit qu'il
 * reviendra, et s'éparpille. L'encre file devant elle et se jette dans la cage d'escalier qu'il a éventrée.
 *
 * Écrite comme le duel et jouée par le même lecteur (`../duel/duel.ts`), d'une seule prise comme le final : la caméra est dans
 * `camera.ts`. Elle reprend là où le final le laisse : mêmes places, même dalle.
 */

import type { Retouche } from '../film/format'
import type { Jeu, Partition, Pas, Plan, Qui, Replique, Signal } from '../duel/partition'
import { ARENE, ESQUIVE, LAMPES as DU_FINAL } from '../final/partition'
import { CAGE, TOIT } from '../../ville/grand-quartier/toit-du-parking'

export { ARENE }
export const FIN: number = 23

const EST = Math.PI / 2

/** Là où le final les laisse : lui à genoux, elle debout en face (`tests/fuite.test.ts` le vérifie). */
export const LUI = { a: -4.4, b: ESQUIVE }
const ELLE = { a: 2.2, b: ESQUIVE }

/** Le milieu de la trémie, sous la cage éventrée, au ras de la dalle. */
export const TROU = [TOIT.x + CAGE.a - ARENE.x, 0, CAGE.b] as const
/** Quand il s'enroule d'encre, et quand il n'est plus là. */
export const [ENROULE, DISPARU] = [13.6, 14.35]

export const CHEMINS: Readonly<Record<Qui, readonly Pas[]>> = {
  lui: [
    { t: 0, a: LUI.a, b: LUI.b, cap: EST },
    { t: DISPARU, a: LUI.a },
    // Parti : on le range sous la ville.
    { t: DISPARU + 0.001, a: LUI.a, h: -40, courbe: 'droit' },
  ],
  elle: [
    { t: 0, a: ELLE.a, b: ELLE.b, cap: -EST },
    { t: 12.7, a: ELLE.a },
    // Elle s'élance pour l'arrêter.
    { t: 13.3, a: 1, courbe: 'droit' },
    { t: 13.95, a: -1.2, courbe: 'file' },
    // Le souffle la fait glisser en arrière.
    { t: 14.3, a: -1.25 },
    { t: 15.1, a: 0.3, courbe: 'file' },
    { t: 15.35, a: 0.35 },
    // Elle fait demi-tour en courant et suit l'encre jusqu'à la cage.
    { t: 15.85, a: 1.2, b: 3.7, cap: 0.35, courbe: 'droit' },
    { t: 16.3, a: 3.1, b: 3.3, cap: EST, courbe: 'droit' },
    { t: 18.1, a: 11, b: 1.3, courbe: 'droit' },
    { t: 19, a: 13.45, b: 0.45, courbe: 'file' },
  ],
}

export const ENTREES: Readonly<Record<Qui, number>> = { lui: 0, elle: 0 }

export const JEUX: Readonly<Record<Qui, readonly Jeu[]>> = {
  lui: [
    { t: 0, anim: 'Final releve', de: 0.999, pieds: true },
    { t: 0.9, anim: 'Fuite appelle', duree: 4, pieds: true, fondu: 0.3 },
    { t: 5.1, anim: 'Fuite releve', duree: 3.2, fondu: 0.2 },
    { t: 8.3, anim: 'Fuite blesse', boucle: true, fondu: 0.3, pieds: true },
    { t: 8.6, anim: 'Fuite parle', duree: 4.4, pieds: true, fondu: 0.4 },
    { t: 12.9, anim: 'Fuite eparpille', duree: 2.2, pieds: true, fondu: 0.25 },
  ],
  elle: [
    { t: 0, anim: 'Garde de rue', boucle: true, pieds: true },
    { t: 12.25, anim: 'Se charge', duree: 0.8, a: 0.9, pieds: true, fondu: 0.25 },
    { t: 12.75, anim: 'Sprint', boucle: true, fondu: 0.15, pieds: true },
    { t: 13.9, anim: 'Duel glisse', duree: 1.5, fondu: 0.1 },
    { t: 15.3, anim: 'Sprint', boucle: true, fondu: 0.2, pieds: true },
    // Posé dans l'éditeur : deux coupes vers « Final releve » à la fin de sa course.
    { t: 18.22, anim: 'Final releve', de: 0, duree: 0.8, fondu: 0.6, enchaine: true, pieds: true },
    { t: 18.8, anim: 'Garde de rue', boucle: true, pieds: true, fondu: 0.45 },
    { t: 18.93, anim: 'Final releve', de: 0, duree: 0.8, fondu: 0.68, enchaine: true, pieds: true },
  ],
}

export const POCHES: Partition['POCHES'] = [[0, 0]]
// Dès la première image : le final le laisse la tête tournée vers elle.
export const REGARDS: Partition['REGARDS'] = [[0, 1.4], [8.9, 12.6]]
export const REPLIQUES: readonly Replique[] = [
  { a: 9.5, duree: 1.5, qui: 'lui', texte: 'C’est pas fini.' },
  { a: 11.3, duree: 1.8, qui: 'lui', texte: 'Je reviendrai.' },
]
export const GESTES: Partition['GESTES'] = []

const lui = (t: number, nom: string, plus: Partial<Signal> = {}): Signal => ({ t, qui: 'lui', nom, ...plus })
const elle = (t: number, nom: string, plus: Partial<Signal> = {}): Signal => ({ t, qui: 'elle', nom, ...plus })

const ICI = [LUI.a, 0, LUI.b] as const

export const SIGNAUX: readonly Signal[] = [
  lui(0.001, 'deja', { genre: 'mixte', force: 1.5 }),
  lui(0.002, 'territoire', { genre: 'deja' }),
  // Ses deux mains au sol : sa lame et son tentacule fondent, et toute son encre répond.
  // La lame rentre avant qu'il baisse les mains : sinon elle s'enfonce dans la dalle.
  lui(0.5, 'forme', { genre: 'normale' }),
  lui(1.75, 'mare', { ou: ICI, force: 1.4, nombre: 10 }),
  lui(1.75, 'bruit', { son: { nom: 'sol fendu' } }),
  lui(2, 'reflux', { genre: 'revient', force: 11, nombre: 3.1 }),
  lui(2.9, 'mare', { ou: ICI, force: 2.4, nombre: 9 }),
  lui(3.1, 'bruit', { son: { nom: 'coup', coup: 'Lame geyser' } }),
  lui(4.6, 'bruit', { son: { nom: 'sol écrasé' } }),
  // Debout, l'encre coule encore de lui : il en perd.
  lui(6.4, 'coule', { genre: 'G', force: 1.4 }),
  lui(7.6, 'mare', { ou: [LUI.a - 0.25, 0, LUI.b], force: 0.8, nombre: 6 }),
  lui(9.2, 'coule', { genre: 'D', force: 1.2 }),
  lui(11, 'coule', { genre: 'G', force: 1.2 }),
  elle(12.3, 'crepite', { force: 1 }),
  elle(12.75, 'crepite', { force: 0 }),
  elle(12.8, 'explosion', { genre: 'petite', ou: { qui: 'elle', plus: [0.6, 0.6, 0] }, vers: [1, 0.2, 0], force: 0.6 }),
  elle(12.8, 'trainee', { genre: 'oui' }),
  elle(13.95, 'trainee', { genre: 'non' }),
  // Il se ramasse, l'encre l'avale.
  lui(13.2, 'tenue', { genre: 'noir' }),
  lui(ENROULE, 'reflux', { genre: 'part', ou: TROU }),
  lui(ENROULE, 'bruit', { son: { nom: 'sol fendu' } }),
  // Et tout part d'un coup, en coulées seulement : ni gouttes, ni étoile, qui se lisaient en boules et en anneaux.
  lui(DISPARU, 'tenue', { genre: 'humain' }),
  // La flaque reste petite : sous les coulées, ses langues ne se lisent pas comme des flèches.
  lui(DISPARU, 'mare', { ou: ICI, force: 1.7, nombre: 7 }),
  lui(DISPARU, 'bruit', { son: { nom: 'coup', coup: 'Lame geyser' } }),
  lui(DISPARU, 'bruit', { son: { nom: 'sol écrasé' } }),
  elle(DISPARU, 'choc', { ou: [-1.5, 1.1, LUI.b], vers: [1, 0, 0], force: 1 }),
  // Là où l'encre passe, elle laisse des flaques.
  ...([[15.3, -2.2, 2.6], [15.95, 1, 2.1], [16.55, 4.5, 1.6], [17.1, 8.5, 1], [17.6, 12, 0.5]] as const).map(([t, a, b]) => lui(t, 'mare', { ou: [a, 0, b], force: 1.1, nombre: 9 })),
  lui(18, 'bruit', { son: { nom: 'sol fendu' } }),
]

export const BRAS: Partition['BRAS'] = []
export const VISEES: Partition['VISEES'] = []
export const SECOUSSES: Partition['SECOUSSES'] = [
  [1.75, 0.45], [2.9, 0.25], [3.6, 0.3], [4.6, 0.55], [ENROULE, 0.3], [DISPARU, 1], [18, 0.35],
]
export const HEURTS: Partition['HEURTS'] = [DISPARU]
export const CASSE: Partition['CASSE'] = []
export const ALARME: Partition['ALARME'] = [0, 0]
export const RALENTIS: Partition['RALENTIS'] = [[DISPARU, DISPARU + 0.35, 0.28]]
export const IMAGES_DE_CHOC: Partition['IMAGES_DE_CHOC'] = [{ de: DISPARU, a: DISPARU + 0.035, ou: [LUI.a, 1.1, LUI.b] }]
export const OMBRES: Partition['OMBRES'] = [[0, 0.45], [2, 0.65], [8, 0.45], [FIN, 0.45]]
export const FONDUS: Partition['FONDUS'] = [[FIN - 0.8, FIN - 0.05, 0, 1], [FIN - 0.05, FIN, 1, 1]]
export const BARRE = [0, 0] as const
export const CARTON = { de: 99, a: 99, titre: '' }
/** Celles du final : sinon la lumière saute au raccord. */
export const LAMPES: Partition['LAMPES'] = DU_FINAL

/** La prise d'une seule traite est dans `camera.ts` : ce plan ne sert qu'à qui ne la demande pas. */
export const PLANS: readonly Plan[] = [{ de: 0, champ: 45, oeil: [8, 1.6, 4], vise: [-2, 1.5, 0] }]

/** Posée dans l'éditeur : son bras gauche, pendant qu'il rappelle l'encre et parle. */
export const RETOUCHES: readonly Retouche[] = [
  { de: 6.2, a: 14.35, fondu: 0.35, qui: 'lui', os: { brasG: [52.9, -61.4, 2.3], avantbrasG: [-10.7, 2.9, -18.2], mainG: [0, 0, 0] } },
  // Au début de « Final releve », fait pour ses jambes à lui, elle s'enfonce de 20 cm dans la dalle : on la remonte d'autant.
  // Mesuré sur sa peau tous les 1/30 s.
  {
    de: 18.22,
    a: 19.2,
    fondu: 0,
    qui: 'elle',
    os: { corps: [0, 0, 0], deplacement: [0, 0, 0] },
    poses: ([[0.22, 0.2], [0.46, 0.075], [0.98, 0]] as const).map(([apres, haut]) => ({ apres, os: { corps: [0, 0, 0] as [number, number, number], deplacement: [0, haut, 0] as [number, number, number] } })),
  },
]
