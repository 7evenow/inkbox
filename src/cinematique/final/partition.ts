/**
 * Le final, sur le toit du parking, filmé d'une seule prise comme les scènes à touches de Spider-Man, que Théo a montrées en exemple :
 * ses tentacules arrachent trois voitures et les lancent ; elle glisse sous la première et la renvoie d'un coup de pied, il l'esquive ;
 * elle file à la rencontre de la deuxième et la frappe du poing, il la tranche en deux ; il l'attrape par la cheville, la fait
 * tournoyer et la projette, puis lui jette la dernière dessus : elle freine en plein vol et la lui renvoie à deux mains.
 *
 * Elle ne se déplace en l'air que par ses explosions : chaque changement de route a son geste, son explosion et le début de son élan
 * au même instant (`jet`).
 *
 * Écrit comme le duel, et joué par le même lecteur (`../duel/duel.ts`). La caméra, elle, est dans `camera.ts`, et les voitures dans
 * `voitures.ts`. Lui est à l'ouest ; elle, à l'est.
 */

import type { Lissage, Raccord, Retouche, Prise } from '../film/format'
import DONNEES from './retouches.json'
import type { Jeu, Partition, Pas, Place, Plan, Porte, Qui, Replique, Signal } from '../duel/partition'
import { ARENE as TOIT } from '../duel/partition'

/** La scène se joue quatre mètres à l'ouest du milieu du toit : la cage d'escalier reste derrière elle, et la caméra devant. */
export const DECALE = -4
export const ARENE = { ...TOIT, x: TOIT.x + DECALE }
export const FIN: number = 20.5

const EST = Math.PI / 2
const OUEST = -Math.PI / 2

/** Ses trois coups : quand le coup porte, d'où elle frappe, et le point qu'il atteint. */
export const COUPS = [
  { t: 6.2, poste: [1, 0, 0], contact: [1, 0.85, 0] },
  { t: 11, poste: [1.9, 4.3, 0], contact: [0.9, 5.4, 0] },
  { t: 15, poste: [4.9, 5.5, -0.2], contact: [3.95, 6.6, -0.2] },
] as const

export const CONTACTS: readonly Place[] = COUPS.map(({ contact }) => contact)

/** Où il reste après avoir esquivé la première : il ne revient pas. */
export const ESQUIVE = 2.8
/** Lui, une fois de côté. */
const [LUI_A, LUI_B] = [-4.4, ESQUIVE]
/** Debout, après la culbute qu'il lui fait faire : un tour entier, qu'elle garde pour ne pas le défaire. */
const DEBOUT = Math.PI * 2

/** Autour de lui, au bout de son tentacule : quand, à quelle distance, et d'où à où, de plus en plus vite. Lâchée, elle part droit vers l'est. */
const RONDE = { de: 12.2, a: 12.95, rayon: 3, depart: Math.atan2(-1, 2.83), fin: Math.PI * 1.5 }
const surLaRonde = (angle: number): { a: number; b: number; cap: number } => ({ a: LUI_A + Math.cos(angle) * RONDE.rayon, b: LUI_B + Math.sin(angle) * RONDE.rayon, cap: Math.atan2(Math.cos(angle), Math.sin(angle)) })
const ronde: Pas[] = Array.from({ length: 8 }, (_, i) => {
  const u = (i + 1) / 8
  // La tête vers le dehors, couchée : elle est tenue par la cheville.
  return { t: RONDE.de + (RONDE.a - RONDE.de) * u, ...surLaRonde(RONDE.depart + (RONDE.fin - RONDE.depart) * u ** 1.6), h: 2.6 + 0.8 * u, tangage: 1.35, courbe: 'lisse' as const }
})

export const CHEMINS: Readonly<Record<Qui, readonly Pas[]>> = {
  lui: [
    { t: 0, a: -4, cap: EST },
    // La première voiture arrive : il saute de côté, et reste là.
    { t: 7.05, a: -4 },
    { t: 7.95, a: LUI_A, b: LUI_B, courbe: 'file', bosse: 1.6 },
  ],
  elle: [
    { t: 0, a: 5.6, cap: OUEST },
    { t: 4.7, a: 5.6 },
    // Elle court à sa rencontre, puis glisse dessous.
    { t: 5.45, a: 3.3, courbe: 'droit' },
    { t: 6.15, a: 1, courbe: 'file' },
    { t: 6.3, a: 0.95 },
    { t: 7.1, a: 0.2, courbe: 'file' },
    { t: 9.22, a: 0.2 },
    // Décollage, deux poussées de côté pour contourner la deuxième, puis une ruée dans son flanc.
    { t: 9.85, a: 1.2, h: 3.6, b: -1.3, courbe: 'file' },
    { t: 10.33, a: 1, h: 5.2, b: 0.9, courbe: 'file', roulis: -0.3 },
    { t: 10.65, a: 3.2, h: 5.6, b: -0.3, courbe: 'file', roulis: 0.3 },
    { t: 11, a: 1.9, h: 4.3, b: 0, courbe: 'droit' },
    { t: 11.15, a: 1.85, h: 4.3 },
    { t: 11.7, a: 2.4, h: 4.4, courbe: 'file' },
    // Elle fond sur lui : un tentacule la cueille.
    { t: 12.2, ...surLaRonde(RONDE.depart), h: 2.6, tangage: 1.35, courbe: 'file' },
    ...ronde,
    // Projetée : elle part en culbute, sans rien pouvoir faire.
    { t: 13.2, a: 0.6, h: 4.8, b: -0.3, cap: OUEST, tangage: 3.6, courbe: 'droit' },
    { t: 13.55, a: 5.8, h: 6.7, b: -0.2, tangage: DEBOUT, courbe: 'droit' },
    // Ses deux paumes derrière elle l'arrêtent net.
    { t: 14.15, a: 6.8, h: 6.9, tangage: DEBOUT, courbe: 'file' },
    { t: 14.45, a: 6.7, h: 6.7, tangage: DEBOUT },
    // La dernière arrive : elle se jette dessus.
    { t: 15, a: 4.9, h: 5.5, b: -0.2, tangage: DEBOUT, courbe: 'droit' },
    { t: 15.12, a: 4.95, h: 5.5, tangage: DEBOUT },
    // Le recul la rejette, un jet de côté la remet face à lui, un dernier sous elle amortit la chute.
    { t: 15.9, a: 6, h: 4.8, tangage: DEBOUT, courbe: 'file' },
    { t: 16.4, a: 3.8, h: 3.2, b: 1.7, tangage: DEBOUT, courbe: 'file' },
    { t: 17.2, a: 2.2, h: 0, b: LUI_B, tangage: DEBOUT, courbe: 'file' },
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
    { t: 11.9, anim: 'Lasso', duree: 0.6, pieds: true, fondu: 0.12 },
    { t: 12.35, anim: 'Cyclone', duree: 0.75, pieds: true, fondu: 0.15 },
    // Lâchée, il enchaîne : la dernière part de ses deux bras.
    { t: 13, anim: 'Final lance deux', duree: 1.6, pieds: true, fondu: 0.18 },
    { t: 15.1, anim: 'Final ecrase', duree: 1.2, pieds: true, fondu: 0.2 },
    { t: 17.9, anim: 'Final releve', duree: 2.4, pieds: true, fondu: 0.2 },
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
    geste(9, 9.22, 'Final envol', 0.02, 0.2, { fondu: 0.15 }),
    geste(9.22, 9.75, 'Final envol', 0.2, 0.8, { fondu: 0 }),
    geste(9.75, 9.85, 'Final jet D', 0.12, 0.26, { fondu: 0.08 }),
    geste(9.85, 10.23, 'Final jet D', 0.26, 0.72, { fondu: 0 }),
    geste(10.23, 10.33, 'Final jet G', 0.12, 0.26, { fondu: 0.08 }),
    geste(10.33, 10.6, 'Final jet G', 0.26, 0.66, { fondu: 0 }),
    geste(10.6, 11, 'Final poing', 0.16, 0.5, { fondu: 0.1 }),
    geste(11, 11.55, 'Final poing', 0.5, 0.95, { fondu: 0 }),
    geste(11.55, 11.7, 'Final dash', 0.1, 0.27, { fondu: 0.1 }),
    geste(11.7, 12.2, 'Final dash', 0.27, 0.7, { fondu: 0 }),
    // Tenue, puis lancée : le corps cambré, les bras qui traînent, et il part en culbute.
    geste(12.2, 13.45, 'Choc envol', 0.12, 0.62, { fondu: 0.15 }),
    geste(13.45, 13.55, 'Final frein', 0.18, 0.34, { fondu: 0.1 }),
    geste(13.55, 14.3, 'Final frein', 0.34, 0.75, { fondu: 0 }),
    geste(14.3, 14.75, 'Final mains', 0.05, 0.36, { fondu: 0.2 }),
    geste(14.75, 15, 'Final mains', 0.36, 0.5, { fondu: 0 }),
    geste(15, 15.8, 'Final mains', 0.5, 0.95, { fondu: 0 }),
    geste(15.8, 15.9, 'Final jet D', 0.12, 0.26, { fondu: 0.1 }),
    geste(15.9, 16.3, 'Final jet D', 0.26, 0.7, { fondu: 0 }),
    geste(16.3, 16.42, 'Final envol', 0.1, 0.28, { fondu: 0.08 }),
    geste(16.42, 16.8, 'Final envol', 0.28, 0.6, { fondu: 0 }),
    geste(16.8, 17.2, 'Final retombee', 0.05, 0.34, { fondu: 0.15 }),
    geste(17.2, 18.9, 'Final retombee', 0.34, 0.99, { fondu: 0 }),
    { t: 18.9, anim: 'Garde de rue', boucle: true, pieds: true, fondu: 0.3 },
  ],
}

export const POCHES: Partition['POCHES'] = [[0, 0]]
export const REGARDS: Partition['REGARDS'] = [[0, 4.6], [18.8, FIN]]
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
/**
 * Une poussée : l'explosion claque au bout de chacune de ces mains, une puis une plus petite, et souffle vers `vers`. Elle, part à l'opposé.
 * `ecart` : à quelle distance de la paume, pour que l'éclat ne la cache pas.
 */
const jet = (t: number, mains: readonly ('mainG' | 'mainD')[], vers: Place, force: number, ecart = 0.5, genre = 'main'): Signal[] => {
  const au = (os: string, loin: number) => ({ qui: 'elle' as const, os, plus: [vers[0] * loin, vers[1] * loin, vers[2] * loin] as const })
  return mains.flatMap((os) => [elle(t, 'explosion', { genre, ou: au(os, ecart), vers, force }), elle(t + 0.07, 'explosion', { genre: 'petite', ou: au(os, ecart + 0.4), vers, force: force * 0.7 })])
}
/** Le ruban derrière ses mains tant qu'elle file. */
const file = (de: number, a: number): Signal[] => [elle(de, 'trainee', { genre: 'oui' }), elle(a, 'trainee', { genre: 'non' })]
const DEUX = ['mainG', 'mainD'] as const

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
  lui(7.9, 'gicle', { ou: [-4.8, 0.9, -3.8], vers: [-0.4, 1, -0.4], force: 2.2 }),
  lui(7.9, 'bruit', { son: { nom: 'sol écrasé' } }),
  elle(7.9, 'explosion', { genre: 'grande', ou: [-5, 0.7, -3.9], vers: [0, 1, 0], force: 0.8 }),
  // Décollage.
  elle(8.8, 'crepite', { force: 0.9 }),
  elle(9.2, 'crepite', { force: 0 }),
  lui(9.15, 'bruit', { son: { nom: 'coup', coup: 'Claque' } }),
  ...jet(9.22, DEUX, [0, -1, 0.1], 0.75, 0.4, 'grande'),
  ...file(9.22, 11),
  // Deux poussées de côté, puis la ruée.
  ...jet(9.85, ['mainD'], [0.1, -0.2, -1], 0.55),
  ...jet(10.33, ['mainG'], [0.3, -0.2, 1], 0.55),
  // Petite et loin : la scène se fige juste après, l'éclat ne doit pas la cacher.
  ...jet(10.65, ['mainG'], [1, 0.45, 0], 0.4, 0.9),
  ...frappe(1, [-1, -0.1, 0]),
  lui(11.5, 'bruit', { son: { nom: 'coup', coup: 'Lame geyser' } }),
  lui(11.5, 'eclair', { ou: [-2.9, 2.1, ESQUIVE], vers: [0, 1, 0.2], force: 1.6 }),
  ...jet(11.7, DEUX, [0.9, 0.45, -0.4], 0.55),
  ...file(11.7, 12.2),
  lui(12.2, 'bruit', { son: { nom: 'coup', coup: 'Claque' } }),
  lui(12.95, 'bruit', { son: { nom: 'coup', coup: 'Claque' } }),
  // Le ruban la suit aussi quand il la jette : on lit sa vitesse.
  ...file(12.97, 13.55),
  // Le frein, en plein vol.
  ...jet(13.55, DEUX, [1, 0.1, 0], 0.6, 1.1, 'grande'),
  ...jet(13.75, DEUX, [1, -0.1, 0], 0.4, 0.8),
  lui(14, 'bruit', { son: { nom: 'coup', coup: 'Lame geyser' } }),
  ...jet(14.45, DEUX, [0.9, 0.45, 0], 0.3, 1),
  ...file(14.45, 15),
  ...frappe(2, [-0.85, -0.5, 0.2]),
  // La voiture s'abat sur lui, et tout saute.
  lui(15.55, 'bruit', { son: { nom: 'sol écrasé' } }),
  elle(15.55, 'explosion', { genre: 'grande', ou: [-4, 1, ESQUIVE], vers: [0, 1, 0], force: 1.6 }),
  ...[15.75, 15.9, 16.05].map((t, i) => elle(t, 'explosion', { genre: 'grande', ou: [-5.2 + i * 1.2, 0.9 + 0.3 * i, ESQUIVE + (i - 1) * 2.4] as Place, vers: [0, 1, 0] as Place, force: 1.2 })),
  lui(15.75, 'gicle', { ou: [-4, 1.4, ESQUIVE], vers: [0.3, 1, 0], force: 3 }),
  lui(15.75, 'gouttes', { ou: [-4, 1.2, ESQUIVE], vers: [0, 1, 0], force: 2.4, nombre: 90 }),
  ...jet(15.9, ['mainD'], [0.3, 0, -1], 0.45),
  ...jet(16.42, DEUX, [0, -1, 0], 0.4, 0.75, 'grande'),
  ...file(15.9, 17),
  elle(17.2, 'marque', { ou: { qui: 'elle', plus: [0, 0.2, 0] }, vers: [0, -1, 0], force: 0.6 }),
]

export const BRAS: Partition['BRAS'] = []
export const VISEES: Partition['VISEES'] = []
export const SECOUSSES: Partition['SECOUSSES'] = [
  [1.6, 0.45], [2.35, 0.5], [2.55, 0.5], [4.95, 0.3], [6.2, 0.9], [7.9, 0.8], [9.22, 0.5], [11, 1], [11.5, 0.6], [12.2, 0.6], [12.95, 0.6], [13.55, 0.8], [15, 1], [15.55, 1], [15.9, 0.8], [17.2, 0.45],
]
export const HEURTS: Partition['HEURTS'] = [6.2, 7.9, 11, 15, 15.55]
export const CASSE: Partition['CASSE'] = []
export const ALARME: Partition['ALARME'] = [0, 0]
export const RALENTIS: Partition['RALENTIS'] = [
  [6.2, 6.34, 0.22],
  [11, 11.1, 0.22],
  [11.45, 11.75, 0.4],
  // Le frein se savoure, puis le dernier coup.
  [13.55, 13.8, 0.45],
  [15, 15.16, 0.22],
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
  const ou: Pas = rang === 0 ? { t: 0, a: -4, cap: EST } : { t: 0, a: LUI_A, b: LUI_B, cap: EST }
  return {
    ...SUITE,
    FIN: 3.4,
    PORTES: [],
    MANQUE: rang,
    CHEMINS: {
      lui: [ou],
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
      // Elle peut être touchée haut dans le ciel : on la suit des yeux jusqu'au sol.
      { de: 0, champ: 52, oeil: [a - 1, 1.5, b + 5.5 + h * 0.4], puis: [a + 0.6, 1.4, b + 5 + h * 0.3], vise: (ou) => [ou.elle[0] + 0.2, ou.elle[1] + 0.8, ou.elle[2]] },
      { de: 1.9, champ: 40, oeil: [a - 0.6, 0.6, b + 2.6], puis: [a - 0.2, 0.8, b + 2.3], vise: [a + 2.4, 0.8, b] },
    ],
  }
}

/** Tout sauf les portes, qui ont besoin d'elle. */
const SUITE: Partition = { ARENE, FIN, CHEMINS, ENTREES, JEUX, POCHES, REGARDS, REPLIQUES, GESTES, SIGNAUX, BRAS, VISEES, SECOUSSES, HEURTS, CASSE, ALARME, RALENTIS, IMAGES_DE_CHOC, OMBRES, FONDUS, BARRE, CARTON, LAMPES, PLANS } as Partition

/** Les trois appuis : l'image se fige juste avant que le coup porte. */
export const PORTES: readonly Porte[] = COUPS.map(({ t }, i) => ({ t: t - 0.05, duree: 1.5, ou: CONTACTS[i]!, echec: manquee(i) }))

/** Ce qu'on a retouché dans l'éditeur (`retouches.json`). */
export const RETOUCHES = DONNEES.retouches as unknown as readonly Retouche[]
export const LISSAGES = DONNEES.lissages as unknown as readonly Lissage[]
export const RACCORDS = DONNEES.raccords as unknown as readonly Raccord[]
export const LIGNES = DONNEES.lignes as Partial<Record<Qui, number>>
export const PRISES = (DONNEES as { prises?: unknown }).prises as readonly Prise[] | undefined
