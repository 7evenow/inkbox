/**
 * Le final, sur le toit du parking, filmé d'une seule prise comme les scènes à touches de Spider-Man, que Théo a montrées en exemple :
 * ses tentacules arrachent trois voitures et les lancent ; elle glisse sous la première et la renvoie d'un coup de pied, il l'esquive ;
 * elle file à la rencontre de la deuxième et la frappe du poing, il la tranche en deux ; il l'attrape par la cheville et la fait
 * tournoyer, elle se libère, monte, et plonge à deux mains sur la dernière, qui l'écrase.
 *
 * Écrit comme le duel, et joué par le même lecteur (`../duel/duel.ts`). La caméra, elle, est dans `camera.ts`, et les voitures dans
 * `voitures.ts`. Lui est à l'ouest ; elle, à l'est.
 */

import type { Jeu, Partition, Pas, Place, Plan, Porte, Qui, Replique, Signal } from '../duel/partition'
import { ARENE as TOIT } from '../duel/partition'

/** La scène se joue quatre mètres à l'ouest du milieu du toit : la cage d'escalier reste derrière elle, et la caméra devant. */
export const DECALE = -4
export const ARENE = { ...TOIT, x: TOIT.x + DECALE }
export const FIN: number = 21.5

const EST = Math.PI / 2
const OUEST = -Math.PI / 2

/** Ses trois coups : quand le coup porte, d'où elle frappe, et le point qu'il atteint. */
export const COUPS = [
  { t: 6.2, poste: [1, 0, 0], contact: [1, 0.85, 0] },
  { t: 11, poste: [1.9, 4.3, 0], contact: [0.9, 5.4, 0] },
  { t: 16, poste: [0.3, 6.7, 0], contact: [-0.65, 7.8, 0] },
] as const

export const CONTACTS: readonly Place[] = COUPS.map(({ contact }) => contact)

/** Autour de lui, au bout de son tentacule : de quel angle, à quelle distance et à quelle hauteur. */
const RONDE = { de: 12.45, a: 13.9, rayon: 3.4 }
const ronde: Pas[] = Array.from({ length: 12 }, (_, i) => {
  const u = (i + 1) / 12
  const angle = (u ** 1.35) * Math.PI * 2.5
  // La tête vers le dehors, couchée : elle est tenue par la cheville.
  return { t: RONDE.de + (RONDE.a - RONDE.de) * u, a: -4 + Math.cos(angle) * RONDE.rayon, b: Math.sin(angle) * RONDE.rayon, h: 2.6 + 1.3 * u, cap: Math.atan2(Math.cos(angle), Math.sin(angle)), tangage: 1.35, courbe: 'lisse' as const }
})

export const CHEMINS: Readonly<Record<Qui, readonly Pas[]>> = {
  lui: [
    { t: 0, a: -4, cap: EST },
    // La première voiture arrive : il saute de côté.
    { t: 7.05, a: -4 },
    { t: 7.95, a: -4.4, b: 3, courbe: 'file', bosse: 1.6 },
    { t: 8.4, a: -4.4, b: 3 },
    { t: 9.5, a: -4, b: 0, courbe: 'doux' },
  ],
  elle: [
    { t: 0, a: 5.6, cap: OUEST },
    { t: 4.7, a: 5.6 },
    // Elle court à sa rencontre, puis glisse dessous.
    { t: 5.45, a: 3.3, courbe: 'droit' },
    { t: 6.15, a: 1, courbe: 'file' },
    { t: 6.3, a: 0.95 },
    { t: 7.1, a: 0.2, courbe: 'file' },
    { t: 9.2, a: 0.2 },
    // Une explosion la lance vers la deuxième ; elle tourne autour d'elle.
    { t: 9.75, a: 1.4, h: 2.9, b: -1.6, courbe: 'lisse' },
    { t: 10.3, a: 0.6, h: 5.6, b: -1.3, courbe: 'lisse', roulis: -1.6 },
    { t: 10.7, a: 1.2, h: 5.9, b: 0.5, courbe: 'lisse', roulis: -4.7 },
    { t: 11, a: 1.9, h: 4.3, b: 0, courbe: 'lisse', roulis: -6.283 },
    { t: 11.15, a: 1.85, h: 4.3, roulis: -6.283 },
    // Emportée par son coup, elle fond sur lui : un tentacule la cueille.
    { t: 11.75, a: 0, h: 3.6, courbe: 'lisse', roulis: -6.283 },
    { t: 12.2, a: -0.9, h: 2.7, courbe: 'file', roulis: -6.283 },
    { t: 12.45, a: -0.6, h: 2.6, cap: EST, tangage: 1.35, courbe: 'doux' },
    ...ronde,
    // L'explosion à sa cheville la libère : elle part tout droit au ciel.
    { t: 14.7, a: 0.4, h: 8.6, b: 1, cap: OUEST, courbe: 'file' },
    { t: 15.3, a: 1, h: 9.2, b: 0.4, courbe: 'lisse' },
    { t: 15.75, a: 0.6, h: 7.6, b: 0.05, courbe: 'lisse', tangage: 0.55 },
    { t: 16, a: 0.3, h: 6.7, b: 0, courbe: 'droit', tangage: 0.4 },
    { t: 16.2, a: 0.35, h: 6.7, tangage: 0.3 },
    { t: 16.9, a: 1.6, h: 6, courbe: 'file' },
    { t: 17.9, a: 2.2, h: 0, courbe: 'tombe' },
  ],
}

export const ENTREES: Readonly<Record<Qui, number>> = { lui: 0, elle: 0 }

/** Ce geste-là, de `de` à `a`, entre `t` et `fin`. */
const geste = (t: number, fin: number, anim: string, de: number, a: number, plus: Partial<Jeu> = {}): Jeu => ({ t, anim, de, a, duree: (fin - t) / (a - de), ...plus })

export const JEUX: Readonly<Record<Qui, readonly Jeu[]>> = {
  lui: [
    { t: 0, anim: 'Garde tentacules', boucle: true, pieds: true },
    { t: 0.4, anim: 'Final appelle', duree: 3.2, pieds: true, fondu: 0.4 },
    { t: 3.6, anim: 'Garde tentacules', boucle: true, pieds: true, fondu: 0.5 },
    { t: 4.05, anim: 'Final lance D', duree: 1.5, pieds: true, fondu: 0.3 },
    { t: 5.55, anim: 'Garde tentacules', boucle: true, pieds: true, fondu: 0.4 },
    { t: 7.05, anim: 'Vrille', duree: 0.95, fondu: 0.12 },
    { t: 8, anim: 'Garde tentacules', boucle: true, pieds: true, fondu: 0.2 },
    { t: 8.3, anim: 'Final lance G', duree: 1.45, pieds: true, fondu: 0.25 },
    { t: 9.75, anim: 'Garde lame', boucle: true, pieds: true, fondu: 0.3 },
    { t: 11.05, anim: 'Lame fendoir', duree: 0.95, pieds: true, fondu: 0.15 },
    { t: 11.95, anim: 'Lasso', duree: 1.17, pieds: true, fondu: 0.15 },
    { t: 12.55, anim: 'Cyclone', duree: 1.35, pieds: true, fondu: 0.25 },
    { t: 13.9, anim: 'Encaisse', duree: 0.5, pieds: true, fondu: 0.1 },
    { t: 14.3, anim: 'Final lance deux', duree: 1.75, pieds: true, fondu: 0.25 },
    { t: 16.05, anim: 'Final ecrase', duree: 1.2, pieds: true, fondu: 0.2 },
    { t: 18.6, anim: 'Final releve', duree: 2.4, pieds: true, fondu: 0.2 },
  ],
  elle: [
    { t: 0, anim: 'Garde de rue', boucle: true, pieds: true },
    geste(4.1, 4.7, 'Se charge', 0, 0.9, { fondu: 0.2, pieds: true }),
    { t: 4.7, anim: 'Sprint', boucle: true, fondu: 0.12, pieds: true },
    geste(5.45, 6.15, 'Glisse dessous', 0, 0.38, { fondu: 0.12 }),
    geste(6.15, 6.25, 'Glisse dessous', 0.38, 0.42, { fondu: 0 }),
    geste(6.25, 6.75, 'Fusee pieds', 0.1, 0.55, { fondu: 0.08 }),
    geste(6.75, 7.5, 'Culbute', 0.15, 0.99, { fondu: 0.15 }),
    { t: 7.5, anim: 'Garde de rue', boucle: true, pieds: true, fondu: 0.25 },
    geste(9.1, 10.2, 'Fusee', 0, 0.8, { fondu: 0.12 }),
    geste(10.2, 10.7, 'Toupie', 0.1, 0.95, { fondu: 0.12 }),
    geste(10.7, 11, 'Final poing', 0.2, 0.5, { fondu: 0.12 }),
    geste(11, 11.55, 'Final poing', 0.5, 0.99, { fondu: 0 }),
    geste(11.55, 12.2, 'Torpille', 0.2, 0.8, { fondu: 0.15 }),
    geste(12.2, 13.9, 'Choc envol', 0.15, 0.6, { fondu: 0.2 }),
    geste(13.9, 15.3, 'Fusee', 0.05, 0.9, { fondu: 0.1 }),
    geste(15.3, 15.75, 'Final mains', 0.02, 0.3, { fondu: 0.25 }),
    geste(15.75, 16, 'Final mains', 0.3, 0.5, { fondu: 0 }),
    geste(16, 16.9, 'Final mains', 0.5, 0.99, { fondu: 0 }),
    geste(16.9, 17.9, 'Final retombee', 0, 0.34, { fondu: 0.25 }),
    geste(17.9, 19.6, 'Final retombee', 0.34, 0.99, { fondu: 0 }),
    { t: 19.6, anim: 'Garde de rue', boucle: true, pieds: true, fondu: 0.3 },
  ],
}

export const POCHES: Partition['POCHES'] = [[0, 0]]
export const REGARDS: Partition['REGARDS'] = [[0, 4.6], [19.5, FIN]]
export const REPLIQUES: readonly Replique[] = []
export const GESTES: Partition['GESTES'] = []

const lui = (t: number, nom: string, plus: Partial<Signal> = {}): Signal => ({ t, qui: 'lui', nom, ...plus })
const elle = (t: number, nom: string, plus: Partial<Signal> = {}): Signal => ({ t, qui: 'elle', nom, ...plus })

/** Son coup porte : l'explosion au point touché. */
const frappe = (rang: number, vers: Place): Signal[] => {
  const [a, h, b] = CONTACTS[rang]!
  const t = COUPS[rang]!.t
  return [
    elle(t, 'explosion', { genre: 'grande', ou: [a - 0.2, h, b], vers, force: 0.75 + 0.12 * rang }),
    elle(t, 'choc', { ou: [a, h, b], vers, force: 1.5 }),
    elle(t + 0.06, 'explosion', { genre: 'petite', ou: [a - 0.7, h - 0.2, b + 0.4], vers, force: 0.7 }),
  ]
}
/** Son explosion dans son dos, qui la porte ailleurs. */
const propulse = (t: number, force: number, vers: Place): Signal => elle(t, 'explosion', { genre: 'petite', ou: { qui: 'elle', plus: [-vers[0] * 0.5, 0.5 - vers[1] * 0.5, -vers[2] * 0.5] }, vers: [-vers[0], -vers[1], -vers[2]], force })

export const SIGNAUX: readonly Signal[] = [
  lui(0.001, 'deja', { genre: 'tentacules', force: 1.5 }),
  lui(0.002, 'forme', { genre: 'mixte' }),
  lui(0.003, 'territoire', { genre: 'oui' }),
  lui(0.55, 'bruit', { son: { nom: 'sol fendu' } }),
  lui(1.5, 'bruit', { son: { nom: 'sol écrasé' } }),
  lui(2.3, 'bruit', { son: { nom: 'coup', coup: 'Lame geyser' } }),
  elle(4.2, 'crepite', { force: 0.8 }),
  lui(4.95, 'bruit', { son: { nom: 'coup', coup: 'Claque' } }),
  elle(5.3, 'crepite', { force: 0 }),
  propulse(5.45, 0.55, [-1, 0.2, 0]),
  ...frappe(0, [-0.6, 1, 0]),
  propulse(6.75, 0.5, [0, 1, 0]),
  lui(7.05, 'gicle', { ou: [-4, 0.2, 0], vers: [0, 1, -0.3], force: 1.6 }),
  lui(7.9, 'gicle', { ou: [-5.4, 0.9, 0], vers: [-0.6, 1, 0], force: 2.2 }),
  lui(7.9, 'bruit', { son: { nom: 'sol écrasé' } }),
  elle(7.9, 'explosion', { genre: 'grande', ou: [-5.6, 0.7, 0], vers: [0, 1, 0], force: 0.8 }),
  lui(9.15, 'bruit', { son: { nom: 'coup', coup: 'Claque' } }),
  propulse(9.2, 1, [0.4, 1, -0.5]),
  propulse(10.25, 0.6, [-0.3, 0.6, 0.8]),
  ...frappe(1, [-1, -0.1, 0]),
  lui(11.5, 'bruit', { son: { nom: 'coup', coup: 'Lame geyser' } }),
  lui(11.5, 'eclair', { ou: [-2.9, 2.1, 0], vers: [0, 1, 0.2], force: 1.6 }),
  lui(12.2, 'bruit', { son: { nom: 'coup', coup: 'Claque' } }),
  elle(13.9, 'explosion', { genre: 'grande', ou: { qui: 'elle', os: 'piedD' }, vers: [0, -1, 0], force: 0.8 }),
  propulse(14.05, 1, [0.2, 1, 0]),
  propulse(14.6, 0.7, [0.3, 1, -0.2]),
  lui(15.35, 'bruit', { son: { nom: 'coup', coup: 'Lame geyser' } }),
  propulse(15.4, 0.8, [-0.6, -0.8, 0]),
  ...frappe(2, [-0.55, -0.85, 0]),
  // La voiture s'abat sur lui, et tout saute.
  lui(16.55, 'bruit', { son: { nom: 'sol écrasé' } }),
  elle(16.55, 'explosion', { genre: 'grande', ou: [-4, 1, 0], vers: [0, 1, 0], force: 1.6 }),
  ...[16.75, 16.9, 17.05].map((t, i) => elle(t, 'explosion', { genre: 'grande', ou: [-6 + i * 1.6, 0.9 + 0.3 * i, (i - 1) * 2.4] as Place, vers: [0, 1, 0] as Place, force: 1.2 })),
  lui(16.75, 'gicle', { ou: [-4, 1.4, 0], vers: [0.3, 1, 0], force: 3 }),
  lui(16.75, 'gouttes', { ou: [-4, 1.2, 0], vers: [0, 1, 0], force: 2.4, nombre: 90 }),
  elle(17.9, 'marque', { ou: { qui: 'elle', plus: [0, 0.2, 0] }, vers: [0, -1, 0], force: 0.6 }),
]

export const BRAS: Partition['BRAS'] = []
export const VISEES: Partition['VISEES'] = []
export const SECOUSSES: Partition['SECOUSSES'] = [
  [1.6, 0.45], [2.35, 0.5], [2.55, 0.5], [4.95, 0.3], [6.2, 0.9], [7.9, 0.8], [9.15, 0.4], [11, 1], [11.5, 0.6], [12.2, 0.5], [13.9, 0.8], [16, 1], [16.55, 1], [16.9, 0.8], [17.9, 0.45],
]
export const HEURTS: Partition['HEURTS'] = [6.2, 7.9, 11, 16, 16.55]
export const CASSE: Partition['CASSE'] = []
export const ALARME: Partition['ALARME'] = [0, 0]
export const RALENTIS: Partition['RALENTIS'] = [
  [6.2, 6.34, 0.22],
  [11, 11.1, 0.22],
  [11.45, 11.75, 0.4],
  [16, 16.16, 0.22],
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

/** La prise d'une seule traite est dans `camera.ts` : ce plan ne sert qu'à qui ne la demande pas. */
export const PLANS: readonly Plan[] = [{ de: 0, champ: 45, oeil: [8, 1.6, 4], vise: [-2, 1.5, 0] }]

/** Ce qui se joue quand l'appui est manqué : la voiture la frappe, elle la fait sauter, et se relève à peine. */
function manquee(rang: number): Partition {
  const [a, h, b] = COUPS[rang]!.poste
  return {
    ...SUITE,
    FIN: 3.4,
    PORTES: [],
    MANQUE: rang,
    CHEMINS: {
      lui: [{ t: 0, a: -4, cap: EST }],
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
      { de: 0, champ: 46, oeil: [a - 1, h + 1.4, b + 5.5], puis: [a + 0.4, 1.1, b + 5], vise: [a + 0.6, h * 0.5 + 1, b] },
      { de: 1.9, champ: 40, oeil: [a - 0.6, 0.6, b + 2.6], puis: [a - 0.2, 0.8, b + 2.3], vise: [a + 2.4, 0.8, b] },
    ],
  }
}

/** Tout sauf les portes, qui ont besoin d'elle. */
const SUITE: Partition = { ARENE, FIN, CHEMINS, ENTREES, JEUX, POCHES, REGARDS, REPLIQUES, GESTES, SIGNAUX, BRAS, VISEES, SECOUSSES, HEURTS, CASSE, ALARME, RALENTIS, IMAGES_DE_CHOC, OMBRES, FONDUS, BARRE, CARTON, LAMPES, PLANS } as Partition

/** Les trois appuis : l'image se fige juste avant que le coup porte. */
export const PORTES: readonly Porte[] = COUPS.map(({ t }, i) => ({ t: t - 0.05, duree: 1.5, ou: CONTACTS[i]!, echec: manquee(i) }))
