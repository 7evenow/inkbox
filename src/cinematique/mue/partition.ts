/**
 * La mue, sur le toit du parking : entre la seconde phase et la dernière. Ils sont au corps à corps, une explosion les
 * sépare ; à bout de forces, il se replie, son encre se referme sur lui, et il en sort dans sa dernière forme : la crinière
 * blanche, les griffes, la lame à un bras et le tentacule à l'autre.
 *
 * Écrite comme le duel, et jouée par le même lecteur : voir `../duel/partition.ts`.
 */

import type { Lissage, Raccord, Retouche, Prise } from '../film/format'
import DONNEES from './retouches.json'
import type { Jeu, Partition, Pas, Plan, Qui, Replique, Signal } from '../duel/partition'
import { encaisser, enchainer } from '../duel/enchainement'
import { ARENE } from '../duel/partition'

export { ARENE }
export const FIN: number = 34.5

const EST = Math.PI / 2
const OUEST = -Math.PI / 2

export const CHEMINS: Readonly<Record<Qui, readonly Pas[]>> = {
  lui: [
    { t: 0, a: -0.9, cap: EST },
    { t: 2.95, a: -0.9 },
    { t: 4.1, a: -4, courbe: 'file' },
  ],
  elle: [
    { t: 0, a: 0.85, cap: OUEST },
    { t: 2.95, a: 0.85 },
    { t: 4.1, a: 2.9, courbe: 'file' },
    { t: 16.45, a: 2.9 },
    { t: 17.5, a: 4.6, courbe: 'file' },
  ],
}

export const ENTREES: Readonly<Record<Qui, number>> = { lui: 0, elle: 0 }

export const JEUX: Readonly<Record<Qui, readonly Jeu[]>> = {
  lui: [
    // Sa claque porte à 0,4 s, puis il continue jusqu'au coup suivant : arrêtée à 0,7, il restait figé 0,35 s.
    { t: 0, anim: 'Claque', duree: 0.85, cles: [[0, 0], [0.4, 0.47], [0.97, 0.745]] },
    ...encaisser(2.98, [
      { anim: 'Encaisse visage', t: 0.97 },
      { anim: 'Encaisse tour', t: 1.62 },
      { anim: 'Encaisse ventre', t: 2.31 },
    ]),
    { t: 2.98, anim: 'Duel glisse', duree: 1.7, fondu: 0.14, enchaine: true },
    { t: 4.6, anim: 'Mue vacille', boucle: true, pieds: true, colle: true, fondu: 0.5 },
    // Ses gestes à lui : il plante ses deux tentacules, l'encre monte de là ; dedans, ils reprennent et la font voler.
    { t: 9.4, anim: 'Mue plie', duree: 2.2, colle: true, fondu: 0.35 },
    { t: 11.55, anim: 'Mue couve', duree: 4.2, colle: true, fondu: 0.15 },
    { t: 15.6, anim: 'Tentacules poussent', duree: 2.2, fondu: 0.2 },
    { t: 17.8, anim: 'Mue dresse', duree: 2.95, colle: true, fondu: 0.3 },
    { t: 20.7, anim: 'Lame pousse', duree: 1.9, fondu: 0.25 },
    { t: 22.6, anim: 'Garde lame', boucle: true, pieds: true, fondu: 0.35 },
    // Un seul tour, la pointe de sa lame au sol : il trace le rond du dernier combat.
    { t: 25.7, anim: 'Mue trace', duree: 3.6, colle: true, fondu: 0.3 },
    { t: 29.3, anim: 'Garde lame', boucle: true, pieds: true, fondu: 0.3 },
  ],
  elle: [
    { t: 0, anim: 'Esquive cote', duree: 0.68, a: 0.74 },
    ...enchainer(0.5, 2.65, [
      { anim: 'Casse nez', duree: 0.6, touche: 0.36, impact: 1.0 },
      { anim: 'Coude retourne', duree: 0.6, touche: 0.4, impact: 1.65, suite: 0.66 },
      { anim: 'Semelle', duree: 0.65, touche: 0.4, impact: 2.34 },
    ]),
    { t: 2.65, anim: 'Se charge', duree: 0.6, fondu: 0.14, enchaine: true },
    { t: 2.98, anim: 'Duel glisse', duree: 1.7, fondu: 0.14, enchaine: true },
    { t: 4.6, anim: 'Garde de rue', boucle: true, pieds: true, fondu: 0.4 },
    { t: 5.3, anim: 'Son attente', boucle: true, pieds: true, fondu: 0.7 },
    { t: 11, anim: 'Garde de rue', boucle: true, pieds: true, fondu: 0.4 },
    { t: 16.35, anim: 'Air cambre', duree: 0.6, fondu: 0.08 },
    { t: 16.8, anim: 'Duel glisse', duree: 1.7, fondu: 0.15 },
    { t: 18.6, anim: 'Garde de rue', boucle: true, pieds: true, fondu: 0.5 },
    { t: 30.3, anim: 'Se charge', duree: 0.8, pieds: true, fondu: 0.2 },
    { t: 31.1, anim: 'Garde de rue', boucle: true, pieds: true, fondu: 0.3 },
  ],
}

export const POCHES: Partition['POCHES'] = [[0, 0]]

export const REGARDS: Partition['REGARDS'] = [
  [4.4, 9.4],
  [10, 16],
  [22.6, 25.6],
  [29.4, FIN],
]

export const REPLIQUES: readonly Replique[] = [
  { a: 5.3, duree: 2.3, qui: 'elle', texte: 'C’est fini. Tu tiens à peine debout.' },
  { a: 8.1, duree: 1.2, qui: 'lui', texte: 'Fini ?' },
  { a: 9.7, duree: 2.4, qui: 'lui', texte: 'Je me retenais encore.' },
  { a: 12.6, duree: 1.8, qui: 'elle', texte: 'Arrête. Ça va te bouffer.' },
  { a: 23.4, duree: 2.1, qui: 'lui', texte: 'Regarde-moi bien.' },
]

export const GESTES: Partition['GESTES'] = []

const lui = (t: number, nom: string, plus: Partial<Signal> = {}): Signal => ({ t, qui: 'lui', nom, ...plus })
const elle = (t: number, nom: string, plus: Partial<Signal> = {}): Signal => ({ t, qui: 'elle', nom, ...plus })
/** Un de ses coups à elle le touche. */
const touche = (t: number, h: number, force: number): Signal[] => [
  elle(t, 'choc', { ou: { qui: 'lui', plus: [0.3, h, 0] }, vers: [-1, 0, 0], force }),
  elle(t, 'explosion', { genre: 'petite', ou: { qui: 'lui', plus: [0.35, h, 0.05] }, vers: [-1, 0.2, 0.3], force: 0.45 * force }),
  lui(t, 'gouttes', { ou: { qui: 'lui', plus: [0, h, 0] }, vers: [-1, 0.5, 0], force: 0.8, nombre: 14 }),
]

/** Le milieu du rond sec : celui du combat qui suit. */
const MILIEU_DU_ROND = [0, 0, 1.5] as const

/** Là où il se replie. */
const LA = [-4, 0, 0] as const

export const SIGNAUX: readonly Signal[] = [
  // Il est déjà en forme : ses deux bras sont des tentacules, un peu moins gros qu'au combat pour qu'on voie son corps.
  lui(0.001, 'deja', { genre: 'tentacules', force: 1.6 }),
  lui(0.4, 'bruit', { son: { nom: 'coup', coup: 'Claque' } }),
  lui(0.45, 'gouttes', { ou: [0.4, 0.2, 0.6], vers: [0, 1, 0], force: 1, nombre: 24 }),
  ...touche(1.0, 1.35, 0.8),
  ...touche(1.65, 1.3, 0.9),
  ...touche(2.34, 1.05, 1.1),
  // Ses deux paumes entre eux : ça les sépare.
  elle(2.72, 'crepite', { force: 0.9 }),
  elle(2.98, 'crepite', { force: 0 }),
  elle(3, 'explosion', { genre: 'grande', ou: [0, 1.15, 0], vers: [0, 1, 0], force: 1.2 }),
  elle(3, 'explosion', { genre: 'cratere', ou: [0, 0.1, 0], vers: [0, 1, 0], force: 0.7 }),
  elle(3, 'choc', { ou: [-0.3, 1.2, 0], vers: [-1, 0, 0], force: 1.5 }),
  lui(3, 'gicle', { ou: [-0.6, 1.3, 0], vers: [-1, 0.4, 0.3], force: 2 }),
  lui(3, 'gouttes', { ou: [-0.6, 1.3, 0], vers: [-0.5, 1, 0], force: 1.5, nombre: 44 }),
  lui(3.05, 'glisse', { force: 1.3 }),
  ...[3.15, 3.4, 3.7].map((t, i) => elle(t, 'marque', { ou: { qui: 'elle', plus: [0, 0.3, 0] }, vers: [0, -1, 0], force: 0.7 - 0.12 * i })),
  // Il se replie : ses deux tentacules plongent, l'encre s'étale de là et remonte sur lui.
  lui(10.8, 'mare', { ou: LA, force: 1.6, nombre: 8 }),
  lui(10.8, 'bruit', { son: { nom: 'sol fendu' } }),
  lui(10.8, 'tenue', { genre: 'noir' }),
  lui(11.2, 'mare', { ou: LA, force: 2.4, nombre: 7 }),
  lui(11.3, 'cocon', { genre: 'monte', ou: LA, nombre: 2.8 }),
  elle(13.2, 'crepite', { force: 0.4 }),
  // Son cœur bat dedans, de plus en plus vite.
  lui(14.3, 'cocon', { genre: 'bat' }),
  lui(15.05, 'cocon', { genre: 'bat' }),
  lui(15.6, 'cocon', { genre: 'bat' }),
  lui(15.95, 'cocon', { genre: 'bat' }),
  ...[14.3, 15.05, 15.6, 15.95].map((t) => lui(t, 'bruit', { son: { nom: 'sol écrasé' } })),
  lui(16.25, 'territoire', { genre: 'oui' }),
  // Et ça vole en éclats.
  lui(16.4, 'cocon', { genre: 'eclate' }),
  lui(16.4, 'eclair', { ou: [-4, 1.1, 0], vers: [0, 1, 0], force: 4 }),
  lui(16.4, 'mare', { ou: LA, force: 3.4, nombre: 12 }),
  lui(16.4, 'gouttes', { ou: [-4, 1, 0], vers: [0, 1, 0], force: 2.4, nombre: 90 }),
  lui(16.4, 'gicle', { ou: [-4, 1.2, 0], vers: [1, 0.5, 0.3], force: 2.6 }),
  lui(16.42, 'gicle', { ou: [-4, 1.2, 0], vers: [-0.4, 0.6, -1], force: 2.4 }),
  lui(16.4, 'bruit', { son: { nom: 'sol écrasé' } }),
  lui(16.4, 'bruit', { son: { nom: 'coup', coup: 'Lame geyser' } }),
  // Elle encaisse le souffle et recule.
  elle(16.75, 'explosion', { genre: 'ras', ou: { qui: 'elle', plus: [0, 0.1, 0] }, vers: [-1, 0.3, 0], force: 0.5 }),
  // Debout : il jette son bras droit sur le côté, la lame en jaillit. Le tentacule reste à gauche.
  lui(21.4, 'forme', { genre: 'mixte' }),
  lui(21.5, 'mare', { ou: LA, force: 2, nombre: 9 }),
  lui(21.5, 'bruit', { son: { nom: 'sol fendu' } }),
  // Le trait, un silence, puis tout ce qui est dehors disparaît sous l'encre.
  lui(26.65, 'cercle', { genre: 'trace', ou: MILIEU_DU_ROND, force: 13 }),
  lui(26.7, 'bruit', { son: { nom: 'coup', coup: 'Lame geyser' } }),
  lui(29.85, 'cercle', { genre: 'deborde' }),
  lui(29.85, 'bruit', { son: { nom: 'sol écrasé' } }),
  lui(29.95, 'bruit', { son: { nom: 'sol fendu' } }),
  elle(30.3, 'crepite', { force: 0.6 }),
  elle(31, 'crepite', { force: 1 }),
]

export const BRAS: Partition['BRAS'] = []
export const VISEES: Partition['VISEES'] = [{ de: 0, a: 0.9, ou: [0.6, 0.15, 0.7] }]

export const SECOUSSES: Partition['SECOUSSES'] = [
  [0.4, 0.5], [1.0, 0.4], [1.65, 0.45], [2.34, 0.55], [3, 1], [14.3, 0.25], [15.05, 0.35], [15.6, 0.45], [15.95, 0.55], [16.4, 1], [21.5, 0.45], [29.85, 1], [30.3, 0.5],
]

export const HEURTS: Partition['HEURTS'] = [1.0, 1.65, 2.34, 3]
export const CASSE: Partition['CASSE'] = []
export const ALARME: Partition['ALARME'] = [0, 0]

export const RALENTIS: Partition['RALENTIS'] = [
  [2.99, 3.1, 0.2],
  [16.4, 16.75, 0.3],
]

export const IMAGES_DE_CHOC: Partition['IMAGES_DE_CHOC'] = [
  { de: 3, a: 3.03, ou: [0, 1.2, 0] },
  { de: 16.4, a: 16.45, ou: [-4, 1.2, 0] },
]

export const OMBRES: Partition['OMBRES'] = [[9.4, 0], [12, 0.45], [16, 0.75], [16.4, 0.35], [21, 0.45], [33, 0.45]]

export const FONDUS: Partition['FONDUS'] = [
  [0, 0.25, 1, 0],
  [33.7, 34.2, 0, 1],
  [34.2, FIN, 1, 1],
]
/** Sa barre se remplit sous les yeux : de quand à quand. */
export const BARRE = [22, 25.4] as const

export const CARTON = { de: 31.8, a: 33.7, titre: 'Plus de retenue' }

export const LAMPES: Partition['LAMPES'] = [
  { en: [-9, 3.2, -4], portee: 17, couleur: [0.45, 0.8, 1], force: 0.55 },
  { en: [8, 3.5, -4], portee: 17, couleur: [1, 0.5, 0.75], force: 0.7 },
  { en: [-4, 3.6, 3], portee: 9, couleur: [0.75, 0.7, 1], force: 0.45 },
]

export const PLANS: readonly Plan[] = [
  // Au corps à corps.
  { de: 0, champ: 46, oeil: [1.6, 1.15, 3.2], puis: [1.0, 1.2, 2.9], vise: [-0.1, 1.05, 0] },
  { de: 0.95, champ: 40, oeil: [-1.6, 1.35, 2.5], puis: [-1.2, 1.3, 2.3], vise: [-0.4, 1.2, 0] },
  { de: 1.95, champ: 44, oeil: [1.4, 0.7, 2.9], vise: [-0.2, 1.05, 0] },
  // L'explosion les sépare, vue de loin.
  { de: 2.95, champ: 48, oeil: [-0.4, 1.7, 8.6], puis: [-0.6, 1.5, 7.8], vise: [-0.6, 0.9, 0] },
  { de: 4.9, champ: 32, oeil: [-4.9, 1.75, -1.3], puis: [-4.7, 1.7, -1.1], vise: [2.9, 1.25, 0] },
  { de: 7.7, champ: 34, oeil: [-1.7, 0.85, 1.6], puis: [-2.0, 0.9, 1.35], vise: [-4, 0.95, 0] },
  // Il se replie.
  { de: 9.4, champ: 40, oeil: [-1.4, 0.55, 2.3], puis: [-1.9, 1.15, 3.1], vise: [-4, 0.85, 0] },
  { de: 12.5, champ: 36, oeil: [4.6, 1.7, 1.1], puis: [4.3, 1.65, 0.9], vise: [-4, 0.9, 0] },
  { de: 14.1, champ: 42, oeil: [-0.5, 0.55, 3.6], puis: [-1.4, 0.75, 3.1], vise: [-4, 1.0, 0] },
  // Il éclate.
  { de: 16.15, champ: 52, oeil: [-1.5, 1.5, 8.5], puis: [-1.8, 1.6, 9.4], vise: [-3.4, 1.2, 0] },
  // Ses tentacules ressortent, montent et s'abattent.
  { de: 16.8, champ: 44, oeil: [-0.7, 0.55, 3.4], puis: [-1.1, 0.65, 3.0], vise: [-4, 1.15, 0] },
  { de: 17.8, champ: 44, oeil: [4.2, 0.6, 3.4], puis: [3.6, 0.7, 2.8], vise: [-4, 0.8, 0] },
  // Sa dernière forme, de près.
  { de: 18.8, champ: 44, oeil: [-0.9, 0.55, 3.0], puis: [-1.5, 0.75, 2.6], vise: [-4, 1.2, 0] },
  { de: 20.6, champ: 46, oeil: [-0.7, 0.65, 2.5], puis: [-0.9, 0.7, 2.3], vise: [-4, 1.2, 0.2] },
  { de: 21.9, champ: 42, oeil: [-0.8, 0.55, 1.6], puis: [-1.3, 0.6, 1.3], vise: [-4, 1.15, 0] },
  { de: 23.2, champ: 30, oeil: [-2.2, 0.85, 0.6], puis: [-2.55, 0.9, 0.45], vise: [-4, 1.3, 0] },
  // Il se ramasse et pose sa pointe.
  { de: 25.6, champ: 42, oeil: [0.2, 0.9, 3.6], puis: [-0.4, 0.8, 3.4], vise: [-4, 0.75, 0] },
  // Le tour, de près : sa tête, ses épaules, puis la lame qui traîne.
  { de: 26.55, champ: 44, oeil: [-1.3, 1.5, 3.1], puis: [-0.7, 2.1, 3.9], vise: [-4, 0.65, 0] },
  // On monte : le trait se ferme autour d'eux.
  { de: 28.15, champ: 54, oeil: [2.5, 7, 12], puis: [4, 15, 18], vise: [-1.5, 0.2, 0.8] },
  // Un silence : elle, au milieu.
  { de: 29.2, champ: 36, oeil: [-1.6, 1.5, -1.3], puis: [-1.2, 1.5, -1.1], vise: [4.6, 1.0, 0] },
  // La vague noie le toit, vue d'en haut.
  { de: 29.85, champ: 58, oeil: [3, 12, 21], puis: [4, 19, 26], vise: [0, 0, 2.5] },
  // Lui, et plus rien de sec derrière eux.
  { de: 31.6, champ: 46, oeil: [-0.2, 0.5, 2.6], puis: [-1.3, 0.6, 1.9], vise: [-4, 1.3, 0] },
]

/**
 * Ce qu'on a retouché dans l'éditeur (`retouches.json`).
 * Il baisse la tête et le buste le temps qu'elle avance sur lui : sa jambe passait dedans.
 */
export const RETOUCHES = DONNEES.retouches as unknown as readonly Retouche[]
export const LISSAGES = DONNEES.lissages as unknown as readonly Lissage[]
export const RACCORDS = DONNEES.raccords as unknown as readonly Raccord[]
export const LIGNES = DONNEES.lignes as Partial<Record<Qui, number>>
export const PRISES = (DONNEES as { prises?: unknown }).prises as readonly Prise[] | undefined
