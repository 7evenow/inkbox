/**
 * Le final, sur le toit du parking, filmé comme une cinématique où l'on appuie : ses tentacules arrachent trois voitures au sol et
 * les lancent l'une après l'autre, elle les lui renvoie du pied, du poing, puis des deux mains, et elles l'écrasent.
 *
 * Écrit comme le duel, et joué par le même lecteur (`../duel/duel.ts`). Lui est au milieu, à l'ouest ; elle, à l'est.
 */

import type { Jeu, Partition, Pas, Place, Plan, Porte, Qui, Replique, Signal } from '../duel/partition'
import { ARENE as TOIT } from '../duel/partition'

/** La scène se joue quatre mètres à l'ouest du milieu du toit : la cage d'escalier reste derrière elle, et la caméra devant. */
export const DECALE = -4
export const ARENE = { ...TOIT, x: TOIT.x + DECALE }
export const FIN: number = 17

const EST = Math.PI / 2
const OUEST = -Math.PI / 2

/** Ses trois coups : le geste, là où il touche, mesuré dessus (vers sa gauche, en hauteur depuis ses pieds, devant), et d'où elle frappe. */
export const COUPS = [
  { anim: 'Final pied', contact: [0.2, 0.65, 0.65], poste: [5.4, 2, -1.5], t: 6.5 },
  { anim: 'Final poing', contact: [-0.08, 1.15, 1.02], poste: [5.8, 2.8, 1.8], t: 9.3 },
  { anim: 'Final mains', contact: [0, 1.13, 0.95], poste: [5, 3.4, 0], t: 12.2 },
] as const

/** Le point que chaque coup atteint. Tournée vers l'ouest, sa gauche est au sud. */
export const CONTACTS: readonly Place[] = COUPS.map(({ contact: [g, h, d], poste: [a, ph, b] }) => [a - d, ph + h, b + g])

export const CHEMINS: Readonly<Record<Qui, readonly Pas[]>> = {
  lui: [{ t: 0, a: -4, cap: EST }],
  elle: [
    { t: 0, a: 7.6, cap: OUEST },
    { t: 5.5, a: 7.6 },
    // Elle bondit, frappe, et le recul la repousse.
    { t: 6.3, a: 5.4, h: 2, b: -1.5, courbe: 'file' },
    { t: 6.62, a: 5.4, h: 2.05 },
    { t: 7.5, a: 6.7, h: 1.9, b: -1.3, courbe: 'file' },
    { t: 8.2, a: 7, h: 1.2, b: -1, courbe: 'tombe' },
    // Son explosion la jette vers la deuxième.
    { t: 9.05, a: 5.8, h: 2.8, b: 1.8, courbe: 'file', bosse: 0.9 },
    { t: 9.42, a: 5.8, h: 2.85 },
    { t: 10.3, a: 7, h: 2.6, b: 1.6, courbe: 'file' },
    { t: 10.9, a: 7.2, h: 1.9, b: 1.4, courbe: 'tombe' },
    { t: 11.9, a: 5, h: 3.4, b: 0, courbe: 'file', bosse: 1.1 },
    { t: 12.4, a: 5, h: 3.45 },
    // La dernière partie, elle reste en l'air à la regarder faire, puis tombe.
    { t: 13.4, a: 6, h: 3.3, courbe: 'file' },
    { t: 14.2, a: 2.2, h: 0, courbe: 'tombe' },
  ],
}

export const ENTREES: Readonly<Record<Qui, number>> = { lui: 0, elle: 0 }

/** Ce geste-là, de `de` à `a`, entre `t` et `fin`. */
const geste = (t: number, fin: number, anim: string, de: number, a: number, plus: Partial<Jeu> = {}): Jeu => ({ t, anim, de, a, duree: (fin - t) / (a - de), ...plus })

export const JEUX: Readonly<Record<Qui, readonly Jeu[]>> = {
  lui: [
    { t: 0, anim: 'Garde tentacules', boucle: true, pieds: true },
    { t: 0.5, anim: 'Final appelle', duree: 3.2, pieds: true, fondu: 0.4 },
    { t: 3.7, anim: 'Garde tentacules', boucle: true, pieds: true, fondu: 0.5 },
    { t: 4.3, anim: 'Final lance D', duree: 1.5, pieds: true, fondu: 0.3 },
    { t: 5.8, anim: 'Garde tentacules', boucle: true, pieds: true, fondu: 0.4 },
    { t: 6.9, anim: 'Final pare', duree: 1.1, pieds: true, fondu: 0.15 },
    { t: 7.8, anim: 'Final lance G', duree: 1.45, pieds: true, fondu: 0.25 },
    { t: 9.45, anim: 'Final pare', duree: 1, pieds: true, fondu: 0.15 },
    { t: 10.35, anim: 'Final lance deux', duree: 1.75, pieds: true, fondu: 0.25 },
    { t: 12.3, anim: 'Final ecrase', duree: 1.4, pieds: true, fondu: 0.3 },
    { t: 14.2, anim: 'Final releve', duree: 2.4, pieds: true, fondu: 0.2 },
  ],
  elle: [
    { t: 0, anim: 'Garde de rue', boucle: true, pieds: true },
    geste(5.1, 5.5, 'Final retombee', 0.28, 0.44, { fondu: 0.2, pieds: true }),
    geste(5.5, 6.2, 'Final pied', 0, 0.4, { fondu: 0.1 }),
    geste(6.2, 6.5, 'Final pied', 0.4, 0.5, { fondu: 0 }),
    geste(6.5, 7.9, 'Final pied', 0.5, 0.99, { fondu: 0 }),
    geste(7.9, 8.6, 'Final propulsion', 0, 0.75, { fondu: 0.2 }),
    geste(8.6, 9, 'Final poing', 0.1, 0.4, { fondu: 0.15 }),
    geste(9, 9.3, 'Final poing', 0.4, 0.5, { fondu: 0 }),
    geste(9.3, 10.7, 'Final poing', 0.5, 0.99, { fondu: 0 }),
    geste(10.7, 11.45, 'Final propulsion', 0, 0.75, { fondu: 0.2 }),
    geste(11.45, 11.9, 'Final mains', 0.05, 0.4, { fondu: 0.18 }),
    geste(11.9, 12.2, 'Final mains', 0.4, 0.5, { fondu: 0 }),
    geste(12.2, 13.5, 'Final mains', 0.5, 0.99, { fondu: 0 }),
    geste(13.45, 14.2, 'Final retombee', 0, 0.34, { fondu: 0.25 }),
    geste(14.2, 16, 'Final retombee', 0.34, 0.99, { fondu: 0 }),
  ],
}

export const POCHES: Partition['POCHES'] = [[0, 0]]
export const REGARDS: Partition['REGARDS'] = [[0, 0.5], [15, FIN]]
export const REPLIQUES: readonly Replique[] = []
export const GESTES: Partition['GESTES'] = []

const lui = (t: number, nom: string, plus: Partial<Signal> = {}): Signal => ({ t, qui: 'lui', nom, ...plus })
const elle = (t: number, nom: string, plus: Partial<Signal> = {}): Signal => ({ t, qui: 'elle', nom, ...plus })

/** Son coup porte : l'explosion au point touché, et sous la voiture. */
const frappe = (rang: number): Signal[] => {
  const [a, h, b] = CONTACTS[rang]!
  const t = COUPS[rang]!.t
  return [
    elle(t, 'explosion', { genre: 'grande', ou: [a - 0.2, h, b], vers: [-1, 0.15, 0], force: 0.8 + 0.12 * rang }),
    elle(t, 'choc', { ou: [a, h, b], vers: [-1, 0, 0], force: 1.5 }),
    elle(t + 0.06, 'explosion', { genre: 'petite', ou: [a - 0.7, h - 0.5, b + 0.4], vers: [-1, -0.3, 0.2], force: 0.7 }),
  ]
}
/** Son explosion dans son dos, qui la porte ailleurs. */
const propulse = (t: number, force: number): Signal => elle(t, 'explosion', { genre: 'petite', ou: { qui: 'elle', plus: [0.5, 0.5, 0] }, vers: [1, -0.4, 0], force })

export const SIGNAUX: readonly Signal[] = [
  lui(0.001, 'deja', { genre: 'tentacules', force: 1.5 }),
  lui(0.002, 'forme', { genre: 'mixte' }),
  lui(0.003, 'territoire', { genre: 'oui' }),
  lui(0.6, 'bruit', { son: { nom: 'sol fendu' } }),
  lui(1.1, 'bruit', { son: { nom: 'sol écrasé' } }),
  lui(2.1, 'bruit', { son: { nom: 'coup', coup: 'Lame geyser' } }),
  elle(3.4, 'crepite', { force: 0.5 }),
  elle(5.0, 'crepite', { force: 1 }),
  lui(5.2, 'bruit', { son: { nom: 'coup', coup: 'Claque' } }),
  elle(5.5, 'crepite', { force: 0 }),
  elle(5.5, 'explosion', { genre: 'ras', ou: { qui: 'elle', plus: [0, 0.1, 0] }, vers: [0, 1, 0], force: 1 }),
  ...frappe(0),
  lui(7.4, 'gicle', { ou: [-3.2, 1.6, -0.8], vers: [-0.4, 0.5, -1], force: 2 }),
  lui(7.4, 'bruit', { son: { nom: 'sol écrasé' } }),
  propulse(8.15, 0.9),
  lui(8.55, 'bruit', { son: { nom: 'coup', coup: 'Claque' } }),
  ...frappe(1),
  lui(9.95, 'gicle', { ou: [-3.2, 1.7, 0.8], vers: [-0.4, 0.5, 1], force: 2.2 }),
  lui(9.95, 'bruit', { son: { nom: 'sol écrasé' } }),
  propulse(10.9, 1),
  lui(11.4, 'bruit', { son: { nom: 'coup', coup: 'Lame geyser' } }),
  ...frappe(2),
  // Tout saute.
  ...[13.45, 13.55, 13.68].flatMap((t, i): Signal[] => [
    elle(t, 'explosion', { genre: 'grande', ou: [-4 + (i - 1) * 1.4, 1 + 0.5 * i, (i - 1) * 0.9], vers: [0, 1, 0], force: 1.4 }),
  ]),
  lui(13.45, 'gicle', { ou: [-4, 1.4, 0], vers: [0.3, 1, 0], force: 3 }),
  lui(13.45, 'gouttes', { ou: [-4, 1.2, 0], vers: [0, 1, 0], force: 2.4, nombre: 90 }),
  lui(13.45, 'bruit', { son: { nom: 'sol écrasé' } }),
  elle(14.2, 'marque', { ou: { qui: 'elle', plus: [0, 0.2, 0] }, vers: [0, -1, 0], force: 0.6 }),
]

export const BRAS: Partition['BRAS'] = []
export const VISEES: Partition['VISEES'] = []
export const SECOUSSES: Partition['SECOUSSES'] = [
  [1.3, 0.35], [2.1, 0.45], [5.2, 0.35], [6.5, 0.9], [7.45, 0.7], [9.3, 1], [9.95, 0.8], [12.2, 1], [13.45, 1], [13.68, 0.8], [14.2, 0.45],
]
export const HEURTS: Partition['HEURTS'] = [6.5, 7.45, 9.3, 9.95, 12.2]
export const CASSE: Partition['CASSE'] = []
export const ALARME: Partition['ALARME'] = [0, 0]
export const RALENTIS: Partition['RALENTIS'] = [
  [6.5, 6.62, 0.18],
  [9.3, 9.42, 0.18],
  [12.2, 12.5, 0.18],
  [12.9, 13.4, 0.6],
]
export const IMAGES_DE_CHOC: Partition['IMAGES_DE_CHOC'] = COUPS.map(({ t }, i) => ({ de: t, a: t + 0.03, ou: CONTACTS[i]! }))
export const OMBRES: Partition['OMBRES'] = [[0, 0.45], [FIN, 0.45]]
export const FONDUS: Partition['FONDUS'] = [[0, 0.35, 1, 0]]
export const BARRE = [0, 0] as const
export const CARTON = { de: 99, a: 99, titre: '' }
export const LAMPES: Partition['LAMPES'] = [
  { en: [-9, 3.5, -4], portee: 18, couleur: [0.45, 0.8, 1], force: 0.55 },
  { en: [8, 4, -4], portee: 18, couleur: [1, 0.5, 0.75], force: 0.65 },
  { en: [-3, 4, 3], portee: 11, couleur: [0.75, 0.7, 1], force: 0.5 },
]

export const PLANS: readonly Plan[] = [
  // Bas, dans son dos : lui, et les voitures que l'encre soulève.
  { de: 0, champ: 38, oeil: [10.6, 0.75, 1.9], puis: [9.1, 1.05, 1.5], vise: [-4, 1.7, 0] },
  // Lui, qui les arrache.
  { de: 2.1, champ: 46, oeil: [-0.6, 0.45, 2.9], puis: [-1.2, 0.7, 2.4], vise: [-4, 2.1, -0.2] },
  // Large : les trois en l'air au bout de ses tentacules.
  { de: 3.15, champ: 54, oeil: [3.4, 0.9, 9], puis: [2.2, 1.6, 10], vise: [-3.6, 2.8, 0] },
  // Il arme la première.
  { de: 4.3, champ: 44, oeil: [-0.9, 1.1, 2.3], puis: [-1.4, 1.2, 1.9], vise: [-4.2, 1.7, -0.5] },
  // Par-dessus son épaule : la voiture part, elle se ramasse.
  { de: 5.12, champ: 50, oeil: [10, 1.5, 0.1], puis: [9.6, 1.9, -0.1], vise: [-1, 2.6, -1.8] },
  // Elle monte à sa rencontre.
  { de: 5.75, champ: 46, oeil: [3.6, 2, 4.4], puis: [4, 2.5, 3.8], vise: ({ elle: [a, h, b] }) => [a - 1.4, h + 0.9, b] },
  // Le contact, de profil.
  { de: 6.45, champ: 40, oeil: [4.4, 2.7, 2.8], puis: [4.6, 2.7, 3.3], vise: [4.4, 2.6, -1.4] },
  // La voiture repart sur lui, il pare.
  { de: 6.9, champ: 46, oeil: [-0.2, 1.3, 2.9], puis: [-0.8, 1.2, 2.5], vise: [-3.6, 1.8, -0.8] },
  // Il lance la deuxième.
  { de: 7.75, champ: 46, oeil: [-0.8, 0.5, -2.6], puis: [-1.3, 0.7, -2.2], vise: [-4, 1.9, 0.8] },
  // De côté : elle file d'une voiture à l'autre.
  { de: 8.3, champ: 52, oeil: [5.6, 2.4, -4.6], puis: [5.2, 3, -4.2], vise: ({ elle: [a, h, b] }) => [a - 1.2, h + 0.9, b] },
  { de: 9.25, champ: 40, oeil: [4.4, 3.9, -1.4], puis: [4.2, 3.9, -1.9], vise: [4.7, 3.95, 1.9] },
  // Elle s'écrase sur lui.
  { de: 9.7, champ: 46, oeil: [-0.4, 0.6, -2.8], puis: [-0.9, 0.8, -2.4], vise: [-3.6, 1.8, 0.8] },
  // Il arme la dernière des deux bras, vu d'en bas.
  { de: 10.35, champ: 58, oeil: [0.8, 0.35, 1.7], puis: [0.1, 0.4, 1.3], vise: [-4.6, 2.3, 0] },
  // Elle s'élève encore.
  { de: 11.3, champ: 50, oeil: [2.2, 2.6, 5.8], puis: [2.6, 3.4, 5.2], vise: ({ elle: [a, h, b] }) => [a - 1.4, h + 0.9, b] },
  // Les deux paumes, d'en dessous.
  { de: 12.15, champ: 44, oeil: [3.4, 3.2, 3.4], puis: [3.1, 3, 4], vise: [3.6, 4.5, 0] },
  // Au ralenti, large : la dernière fond sur lui, les autres suivent.
  { de: 12.55, champ: 50, oeil: [-0.2, 1.4, 9.5], puis: [-1.8, 1.1, 8], vise: [-3, 2.4, 0] },
  // Elle retombe devant le tas qui saute, et se relève face à lui.
  { de: 13.9, champ: 44, oeil: [6.4, 0.7, 3.2], puis: [5, 0.85, 2.6], vise: [-1.2, 1.1, 0] },
  // Lui, à un genou, relève la tête.
  { de: 15, champ: 40, oeil: [-2, 0.75, 1.7], puis: [-2.4, 0.8, 1.35], vise: [-4, 0.6, 0] },
  { de: 16.1, champ: 36, oeil: [-0.4, 0.9, 1.9], puis: [-0.1, 1, 1.6], vise: [2.2, 1.15, 0] },
]

/** Ce qui se joue quand l'appui est manqué : la voiture la frappe en plein vol, elle la fait sauter, et se relève à peine. */
function manquee(rang: number): Partition {
  const [a, h, b] = COUPS[rang]!.poste
  return {
    ...SUITE,
    FIN: 3.4,
    PORTES: [],
    MANQUE: rang,
    CHEMINS: {
      lui: CHEMINS.lui,
      elle: [
        { t: 0, a, h, b, cap: OUEST },
        { t: 0.25, a, h },
        { t: 0.75, a: a + 2.4, h: 0, courbe: 'tombe' },
      ],
    },
    JEUX: {
      lui: [{ t: 0, anim: 'Garde tentacules', boucle: true, pieds: true }],
      elle: [geste(0, 0.75, 'Final retombee', 0, 0.34, { fondu: 0.15 }), geste(0.75, 1.3, 'Final retombee', 0.34, 0.5, { fondu: 0 }), geste(1.9, 3.3, 'Final retombee', 0.5, 0.99, { fondu: 0 })],
    },
    SIGNAUX: [
      lui(0.001, 'deja', { genre: 'tentacules', force: 1.5 }),
      lui(0.002, 'forme', { genre: 'mixte' }),
      lui(0.003, 'territoire', { genre: 'oui' }),
      elle(0.25, 'choc', { ou: [a - 0.3, h + 0.9, b], vers: [1, -0.3, 0], force: 1.6 }),
      lui(0.25, 'bruit', { son: { nom: 'sol écrasé' } }),
      elle(1.45, 'explosion', { genre: 'grande', ou: [a + 2.4, 0.8, b], vers: [0, 1, 0.3], force: 1.2 }),
    ],
    SECOUSSES: [[0.25, 1], [0.75, 0.8], [1.45, 1]],
    HEURTS: [0.25],
    RALENTIS: [[0.25, 0.4, 0.2]],
    IMAGES_DE_CHOC: [{ de: 0.25, a: 0.28, ou: [a - 0.3, h + 0.9, b] }],
    FONDUS: [],
    REGARDS: [],
    PLANS: [
      { de: 0, champ: 46, oeil: [a - 1, 1.4, b + 5.5], puis: [a + 0.4, 1.1, b + 5], vise: [a + 0.6, 1.6, b] },
      { de: 1.9, champ: 40, oeil: [a - 0.6, 0.6, b + 2.6], puis: [a - 0.2, 0.8, b + 2.3], vise: [a + 2.4, 0.8, b] },
    ],
  }
}

/** Tout sauf les portes, qui ont besoin d'elle. */
const SUITE: Partition = { ARENE, FIN, CHEMINS, ENTREES, JEUX, POCHES, REGARDS, REPLIQUES, GESTES, SIGNAUX, BRAS, VISEES, SECOUSSES, HEURTS, CASSE, ALARME, RALENTIS, IMAGES_DE_CHOC, OMBRES, FONDUS, BARRE, CARTON, LAMPES, PLANS } as Partition

/** Les trois appuis : l'image se fige juste avant que le coup porte. */
export const PORTES: readonly Porte[] = COUPS.map(({ t }, i) => ({ t: t - 0.05, duree: 1.5, ou: CONTACTS[i]!, echec: manquee(i) }))
