/**
 * La cinématique d'avant combat, sur le toit du parking, comme une partition : où chacun est, ce qu'il joue, ce qu'il dit,
 * les coups qui partent, et d'où on les regarde. `lui` a trahi la bande. `elle` vient le chercher.
 *
 * Tout se lit à partir du temps de l'action, en secondes. Au ralenti (`RALENTIS`), il avance moins vite que la montre.
 * Les places se comptent depuis le milieu du toit : `a` vers l'est, `h` au-dessus de la dalle, `b` vers le sud.
 */

import { TOIT } from '../../ville/grand-quartier/toit-du-parking'
import type { Lissage, Retouche } from '../film/format'
import { encaisser, enchainer } from './enchainement'

export type Qui = 'lui' | 'elle'
export type Place = readonly [a: number, h: number, b: number]

/** Le milieu de l'arène, dans la ville : le dessus du quatrième étage du parking. */
export const ARENE = TOIT
export const FIN: number = 57

/** Vers où l'on se tourne : la direction qu'on regarde. */
const EST = Math.PI / 2
const OUEST = -Math.PI / 2

/** Comment il arrive à cette place depuis la précédente : d'un pas égal, en douceur, en jaillissant puis freinant, en tombant de plus en plus vite. */
export type Courbe = 'droit' | 'doux' | 'file' | 'tombe' | 'lisse'

/** `bosse` : de combien sa course s'élève au milieu, en mètres. */
export interface Pas {
  t: number
  a: number
  h?: number
  b?: number
  cap?: number
  courbe?: Courbe
  bosse?: number
  /** Son corps penché en avant, et couché sur le côté, autour de ses hanches, en radians. 'lisse' passe par ses points sans à-coups. */
  tangage?: number
  roulis?: number
}

/** Elle au bout de ses tentacules : presque deux tours, de 34,4 à 35,25 s, de plus en plus vite. */
const RAYON_DU_TOURNOI = 2.7
const tournoi = (pas: (t: number, angle: number, u: number) => Pas): Pas[] => Array.from({ length: 16 }, (_, i) => {
  const u = (i + 1) / 16
  return pas(34.4 + 0.85 * u, u ** 1.6 * 3.5 * Math.PI, u)
})

export const CHEMINS: Readonly<Record<Qui, readonly Pas[]>> = {
  lui: [
    { t: 0.9, a: -7.5, h: 3.6, cap: EST },
    { t: 1.5, a: -2.8, courbe: 'tombe', bosse: 1 },
    { t: 28.55, a: -2.8 },
    { t: 29.7, a: -6.2, courbe: 'file' },
    { t: 29.9, a: -6.2 },
    { t: 30.25, a: -2.6, courbe: 'file', bosse: 0.5 },
    { t: 32.45, a: -2.6 },
    { t: 32.7, a: -3.5, courbe: 'file' },
    { t: 33.0, a: -3.5 },
    { t: 33.25, a: -4.6, courbe: 'file' },
    { t: 33.58, a: -4.6 },
    { t: 34.0, a: -6.2, courbe: 'file', bosse: 0.3 },
    { t: 34.4, a: -6.2 },
    ...tournoi((t, angle) => ({ t, a: -6.2, cap: Math.atan2(Math.cos(angle), Math.sin(angle)), courbe: 'droit' })),
    { t: 35.7, a: -6.2, cap: EST },
    { t: 36.9, a: -6.2 },
    { t: 39.4, a: -2.8, courbe: 'droit' },
    { t: 41.88, a: -2.8 },
    // Elle le cueille, puis le renvoie dans la camionnette.
    { t: 42.8, a: -4.6, h: 4.4, courbe: 'file' },
    { t: 43.18, a: -9.75, h: 0.35, courbe: 'tombe' },
    { t: 43.3, a: -9.6 },
    { t: 46.2, a: -9.6 },
    { t: 46.8, a: -8.9, courbe: 'doux' },
    { t: 49.5, a: -8.9 },
    { t: 50.0, a: -4.22, h: 0.25, courbe: 'tombe' },
    { t: 50.07, a: -4.22, h: 0.25 },
    { t: 50.14, a: -4.75, h: 0, courbe: 'droit' },
    { t: 51.75, a: -9.4, courbe: 'file' },
    { t: 55.4, a: -9.4 },
    { t: 56.3, a: -4.3, courbe: 'droit' },
  ],
  elle: [
    { t: 3.4, a: 12, h: 9, b: -1.5, cap: OUEST },
    // Elle se pose bien en face de lui.
    { t: 4.1, a: 2.8, b: 0, courbe: 'tombe' },
    { t: 28.2, a: 2.8 },
    { t: 28.52, a: -1.7, h: 0.25, courbe: 'tombe' },
    { t: 28.62, a: -1.7, h: 0.25 },
    { t: 29.15, a: -0.1, courbe: 'file', bosse: 0.9 },
    { t: 30.2, a: -0.1 },
    { t: 30.55, a: 0.2, b: 0.9, courbe: 'file' },
    { t: 30.85, a: 0.2, b: 0.9 },
    { t: 31.45, a: -0.3, b: 0, bosse: 0.2, courbe: 'droit' },
    { t: 31.62, a: -0.3, b: 0 },
    { t: 31.9, a: 0.4, b: 1.3, courbe: 'file', bosse: 0.6 },
    { t: 32.05, a: 0.4, b: 1.3 },
    { t: 32.3, a: -0.95, b: 0, courbe: 'file', bosse: 0.4 },
    { t: 32.45, a: -0.95 },
    { t: 32.7, a: -1.6, courbe: 'file' },
    { t: 32.95, a: -2.1, courbe: 'file' },
    { t: 33.3, a: -2.1 },
    { t: 33.55, a: -3.5, courbe: 'file' },
    { t: 34.3, a: -3.5 },
    // Attrapée à la taille, elle fait presque deux tours autour de lui, de plus en plus vite, puis part dans la cage d'escalier.
    { t: 34.4, a: -3.5, h: 0.5, courbe: 'doux' },
    ...tournoi((t, angle, u) => ({ t, a: -6.2 + RAYON_DU_TOURNOI * Math.cos(angle), b: RAYON_DU_TOURNOI * Math.sin(angle), h: 0.5 + 1.1 * u, cap: Math.atan2(-Math.cos(angle), -Math.sin(angle)), courbe: 'droit' })),
    { t: 35.72, a: 9.35, b: 0, h: 0.7, cap: OUEST, courbe: 'droit', bosse: 0.5 },
    { t: 36.05, a: 9.15, courbe: 'tombe' },
    { t: 41.45, a: 9.15 },
    { t: 41.9, a: -1.9, h: 0.3, courbe: 'tombe' },
    { t: 42.15, a: -2.2, h: 1.2 },
    { t: 42.62, a: -4.2, h: 5.6, courbe: 'file' },
    { t: 42.8, a: -4.2, h: 5.4, courbe: 'droit' },
    { t: 43.55, a: -2, h: 0, courbe: 'tombe', bosse: 0.6 },
    { t: 44.6, a: -1.5 },
    { t: 46, a: 0.8, courbe: 'doux' },
    { t: 49.5, a: 0.8 },
    { t: 50.0, a: -2.28, h: 0.3, courbe: 'tombe' },
    { t: 50.07, a: -2.28, h: 0.3 },
    { t: 50.14, a: -1.75, h: 0, courbe: 'droit' },
    { t: 51.75, a: 2.8, courbe: 'file' },
    { t: 55.4, a: 2.8 },
    { t: 56.3, a: -2.3, courbe: 'droit' },
  ],
}

/** Quand chacun entre dans l'image. */
export const ENTREES: Readonly<Record<Qui, number>> = { lui: 0.9, elle: 3.4 }

/**
 * Ce que chacun joue à partir de `t`. Sans `boucle`, il la joue une fois, en `duree` secondes, et la tient.
 * `de` et `a` : d'où à où dans l'animation, de 0 à 1. `pieds` : ils se posent sur la dalle.
 */
export interface Jeu {
  t: number
  anim: string
  duree?: number
  boucle?: boolean
  de?: number
  a?: number
  fondu?: number
  pieds?: boolean
  /** Ses semelles touchent la dalle : pour les gestes accroupis, qui le laisseraient flotter. */
  colle?: boolean
  /** Il suit le précédent dans un enchaînement : le corps garde son élan au lieu de se fondre d'une pose à l'autre. */
  enchaine?: boolean
  /** Où il en est dans l'animation, instant par instant : voir `enchainement.ts`. Passe devant `de`, `a` et `duree`. */
  cles?: readonly (readonly [number, number])[]
}

export const JEUX: Readonly<Record<Qui, readonly Jeu[]>> = {
  lui: [
    { t: 0, anim: 'Duel tombe', boucle: true },
    { t: 1.5, anim: 'Duel atterrit', duree: 2, fondu: 0.08 },
    { t: 3.5, anim: 'Repos', boucle: true, pieds: true, fondu: 0.6 },
    { t: 12.2, anim: 'Duel ricane', duree: 2.8, pieds: true, fondu: 0.35 },
    { t: 15, anim: 'Repos', boucle: true, pieds: true, fondu: 0.5 },
    { t: 22, anim: 'Duel sort', duree: 3, pieds: true, fondu: 0.35 },
    { t: 25, anim: 'Tentacules poussent', duree: 1.15, pieds: true },
    { t: 26.15, anim: 'Garde tentacules', boucle: true, pieds: true, fondu: 0.3 },
    { t: 28.15, anim: 'Garde haute tentacules', boucle: true, fondu: 0.12 },
    { t: 28.5, anim: 'Bloque tentacules', duree: 0.37, fondu: 0.03 },
    { t: 28.75, anim: 'Duel glisse', duree: 1.2, fondu: 0.15 },
    ...enchainer(29.95, 32.12, [
      { anim: 'Fouette', duree: 0.7, touche: 0.31, impact: 30.16 },
      { anim: 'Fouette revers', duree: 0.65, touche: 0.3, impact: 30.86 },
      { anim: 'Claque', duree: 0.8, touche: 0.38, impact: 31.66 },
    ]),
    { t: 32.12, anim: 'Garde tentacules', boucle: true, fondu: 0.15, enchaine: true },
    ...encaisser(34, [
      { anim: 'Encaisse visage', t: 32.42 },
      { anim: 'Encaisse tour', t: 33.0 },
      { anim: 'Encaisse ventre', t: 33.58 },
    ]),
    { t: 34.0, anim: 'Attrape', duree: 1.4, a: 0.62, fondu: 0.14, enchaine: true },
    // Il la lâche d'un coup de fouet.
    { t: 35.12, anim: 'Fouette revers', duree: 0.7, fondu: 0.1 },
    { t: 35.9, anim: 'Garde tentacules', boucle: true, pieds: true, fondu: 0.3 },
    { t: 36.9, anim: 'Marche', boucle: true, pieds: true, fondu: 0.3 },
    { t: 39.4, anim: 'Garde tentacules', boucle: true, pieds: true, fondu: 0.4 },
    { t: 41.88, anim: 'Air cambre', duree: 1, fondu: 0.04 },
    { t: 42.8, anim: 'Vole culbute', duree: 0.5, fondu: 0.05 },
    { t: 43.18, anim: 'Duel ecrase', duree: 1.5, fondu: 0.04 },
    { t: 44.6, anim: 'Duel debout', duree: 2, fondu: 0.3 },
    { t: 46.6, anim: 'Duel pret', boucle: true, pieds: true, fondu: 0.4 },
    { t: 47.5, anim: 'Lame pousse', duree: 0.9, pieds: true, fondu: 0.15 },
    { t: 48.4, anim: 'Garde lame', boucle: true, pieds: true, fondu: 0.3 },
    { t: 49.5, anim: 'Lame ruee', duree: 0.62, a: 0.6, fondu: 0.08 },
    { t: 50.07, anim: 'Duel glisse', duree: 1.75, fondu: 0.1 },
    { t: 51.75, anim: 'Garde lame', boucle: true, pieds: true, fondu: 0.4 },
    { t: 55.4, anim: 'Lame ruee', duree: 1.4, fondu: 0.12 },
  ],
  elle: [
    { t: 0, anim: 'Duel tombe', boucle: true },
    { t: 4.1, anim: 'Duel atterrit', duree: 2.1, fondu: 0.06 },
    { t: 6.2, anim: 'Son attente', boucle: true, pieds: true, fondu: 0.5 },
    { t: 9.5, anim: 'Duel accuse', duree: 2.6, pieds: true, fondu: 0.3 },
    { t: 12.1, anim: 'Son attente', boucle: true, pieds: true, fondu: 0.6 },
    { t: 15.1, anim: 'Duel poing', duree: 2.4, pieds: true, fondu: 0.3 },
    { t: 17.5, anim: 'Son attente', boucle: true, pieds: true, fondu: 0.6 },
    { t: 19.9, anim: 'Duel toise', boucle: true, pieds: true, fondu: 0.4 },
    { t: 26.1, anim: 'Se charge', duree: 0.6, pieds: true, fondu: 0.12 },
    { t: 26.75, anim: 'Garde de rue', boucle: true, pieds: true, fondu: 0.25 },
    { t: 28.2, anim: 'Torpille', duree: 0.7, a: 0.6, fondu: 0.08 },
    { t: 28.6, anim: 'Esquive recul', duree: 0.55, fondu: 0.08 },
    { t: 29.2, anim: 'Garde de rue', boucle: true, pieds: true, fondu: 0.2 },
    // Trois esquives et trois coups d'une traite : voir `enchainement.ts`.
    { t: 30.2, anim: 'Esquive tour', duree: 0.76, a: 0.82, fondu: 0.14, enchaine: true },
    { t: 30.82, anim: 'Parfaite par-dessus', duree: 0.95, a: 0.82, fondu: 0.14, enchaine: true },
    { t: 31.6, anim: 'Esquive cote', duree: 0.52, a: 0.74, fondu: 0.14, enchaine: true },
    ...enchainer(31.98, 33.9, [
      { anim: 'Casse nez', duree: 0.6, touche: 0.36, impact: 32.42 },
      { anim: 'Coude retourne', duree: 0.55, touche: 0.4, impact: 33.0, suite: 0.66 },
      { anim: 'Semelle', duree: 0.6, touche: 0.4, impact: 33.58 },
    ]),
    { t: 33.9, anim: 'Garde de rue', boucle: true, pieds: true, fondu: 0.2, enchaine: true },
    { t: 34.35, anim: 'Emporte', boucle: true, fondu: 0.1 },
    { t: 35.25, anim: 'Air cambre', duree: 0.47, fondu: 0.08 },
    { t: 35.72, anim: 'Duel ecrase', duree: 1.5, fondu: 0.04 },
    { t: 37.2, anim: 'Duel affale', boucle: true, fondu: 0.3 },
    { t: 38.4, anim: 'Duel debout', duree: 1.8, fondu: 0.3 },
    { t: 40.2, anim: 'Duel essuie', duree: 1.2, pieds: true, fondu: 0.3 },
    { t: 41.3, anim: 'Fusee poing', duree: 0.65, fondu: 0.08 },
    { t: 41.95, anim: 'Fusee pieds', duree: 0.6, fondu: 0.1 },
    { t: 42.42, anim: 'Pilon', duree: 0.8, fondu: 0.08 },
    { t: 43.2, anim: 'Duel atterrit', duree: 1.5, de: 0.12, fondu: 0.15 },
    { t: 44.7, anim: 'Marche', boucle: true, pieds: true, fondu: 0.3 },
    { t: 46, anim: 'Garde de rue', boucle: true, pieds: true, fondu: 0.4 },
    { t: 49.5, anim: 'Torpille', duree: 0.8, a: 0.55, fondu: 0.08 },
    { t: 50.07, anim: 'Duel glisse', duree: 1.75, fondu: 0.1 },
    { t: 51.75, anim: 'Garde de rue', boucle: true, pieds: true, fondu: 0.4 },
    { t: 55.4, anim: 'Torpille', duree: 1.4, fondu: 0.12 },
  ],
}

/** Combien ses mains restent dans ses poches, de 1 à 0, d'un instant à l'autre. */
export const POCHES: readonly (readonly [t: number, part: number])[] = [[1.5, 0], [3.4, 0], [3.9, 1], [21.9, 1], [22.4, 0]]

/** Ce que chacun regarde : l'autre, tant qu'ils se parlent. De quand à quand. */
export const REGARDS: readonly (readonly [de: number, a: number])[] = [
  [4.4, 25],
  [26.6, 28.2],
  [36.9, 41.3],
  [46, 49.5],
  [51.6, 55.4],
]

export interface Replique {
  a: number
  duree: number
  qui: Qui
  texte: string
}

export const REPLIQUES: readonly Replique[] = [
  { a: 7, duree: 2, qui: 'elle', texte: 'Ils nous attendaient.' },
  { a: 9.5, duree: 2.7, qui: 'elle', texte: 'Il n’y avait que toi qui connaissais l’heure.' },
  { a: 12.9, duree: 1.8, qui: 'lui', texte: 'Oui. C’est moi.' },
  { a: 15.3, duree: 1.7, qui: 'elle', texte: 'On était ta bande.' },
  { a: 17.5, duree: 2.1, qui: 'lui', texte: 'Vous étiez un poids.' },
  { a: 20.1, duree: 2.5, qui: 'elle', texte: 'Alors je te ramène. Debout ou en morceaux.' },
  { a: 23.3, duree: 1.4, qui: 'lui', texte: 'Essaie.' },
  { a: 37.4, duree: 1.5, qui: 'lui', texte: 'C’est tout ?' },
  { a: 39.6, duree: 1.8, qui: 'elle', texte: 'J’ai même pas commencé.' },
  { a: 45.5, duree: 1.2, qui: 'lui', texte: 'D’accord.' },
  { a: 47, duree: 2, qui: 'lui', texte: 'Plus de retenue.' },
]

/** Les gestes de la parole qui ne prennent que ses bras et sa tête. */
export const GESTES: readonly { a: number; qui: Qui; nom: string; duree: number }[] = [{ a: 17.4, qui: 'lui', nom: 'Cine hausse', duree: 1.9 }]

/** La main ou le point où un effet part : une place, ou quelqu'un (ses pieds, plus `plus`), ou un de ses os. */
export type Lieu = Place | { qui: Qui; os?: string; plus?: Place }

export interface Signal {
  t: number
  /** Qui le fait : ses pouvoirs à lui. */
  qui: Qui
  nom: string
  genre?: string
  force?: number
  nombre?: number
  ou?: Lieu
  vers?: Place
  son?: { nom: string } & Record<string, unknown>
}

/** Une scène écrite comme celle-ci : le même lecteur la joue (`duel.ts`). Elle se compte depuis le même milieu du toit. */
export type Partition = Omit<typeof import('./partition'), 'RETOUCHES' | 'LISSAGES'> & {
  /** Les moments où il faut appuyer pour que la scène continue. */
  readonly PORTES?: readonly Porte[]
  /** La suite d'un appui manqué : lequel, de 0 à 2. */
  readonly MANQUE?: number
  /** Les poses retouchées dans l'éditeur, par-dessus ce que la partition fait jouer. */
  readonly RETOUCHES?: readonly Retouche[]
  /** Et les passages d'un geste à l'autre qu'on y a réglés. */
  readonly LISSAGES?: readonly Lissage[]
}

/**
 * Un appui attendu : à l'approche de `t`, la scène se fige presque, `duree` secondes au plus. Pressé, elle reprend.
 * Sinon, c'est `echec` qui se joue à la place de la suite. `ou` : là où la touche se montre.
 */
export interface Porte {
  readonly t: number
  readonly duree: number
  readonly ou: Place
  readonly echec: Partition
}

const lui = (t: number, nom: string, plus: Partial<Signal> = {}): Signal => ({ t, qui: 'lui', nom, ...plus })
const elle = (t: number, nom: string, plus: Partial<Signal> = {}): Signal => ({ t, qui: 'elle', nom, ...plus })
const encaisse = (t: number, force: number): Signal[] => [
  elle(t, 'choc', { ou: { qui: 'lui', plus: [0.3, 1.35, 0] }, vers: [-1, 0, 0], force }),
  elle(t, 'explosion', { genre: 'petite', ou: { qui: 'lui', plus: [0.35, 1.3, 0.05] }, vers: [-1, 0.2, 0.3], force: 0.45 * force }),
  lui(t, 'gouttes', { ou: { qui: 'lui', plus: [0, 1.35, 0] }, vers: [-1, 0.5, 0], force: 0.8, nombre: 14 }),
]

export const SIGNAUX: readonly Signal[] = [
  // La face de la camionnette : son encre s'y écrase au lieu de la traverser.
  lui(0.1, 'paroi', { ou: [-10.03, 0, 0], vers: [1, 0, 0], force: 2.4 }),
  // Il arrive dans une giclée d'encre.
  lui(0.9, 'gicle', { ou: [-7.5, 4.6, 0], vers: [1, -0.5, 0], force: 2.2 }),
  lui(1.5, 'mare', { ou: [-2.8, 0, 0], force: 1.05, nombre: 7 }),
  lui(1.5, 'gouttes', { ou: [-2.8, 0.25, 0], vers: [0, 1, 0], force: 1.2, nombre: 36 }),
  lui(1.5, 'gicle', { ou: [-2.8, 0.3, 0], vers: [0, 1, 0], force: 1.8 }),
  lui(1.5, 'bruit', { son: { nom: 'sol écrasé' } }),
  // Elle, sur ses explosions.
  elle(3.4, 'trainee', { genre: 'oui' }),
  elle(3.45, 'explosion', { genre: 'grande', ou: { qui: 'elle', plus: [1, 0.6, 0] }, vers: [1, 0.6, -0.2], force: 1 }),
  elle(3.75, 'explosion', { genre: 'grande', ou: { qui: 'elle', plus: [0.8, 0.5, 0] }, vers: [1, 0.3, 0], force: 0.8 }),
  elle(4.1, 'explosion', { genre: 'cratere', ou: [2.8, 0.1, 0], vers: [0, 1, 0], force: 0.85 }),
  elle(4.1, 'explosion', { genre: 'ras', ou: [2.8, 0.1, 0], vers: [0, 1, 0], force: 1 }),
  elle(4.1, 'marque', { ou: [2.8, 0.3, 0], vers: [0, -1, 0], force: 1.4 }),
  elle(4.2, 'trainee', { genre: 'non' }),
  // La colère monte dans ses paumes.
  elle(21.6, 'crepite', { force: 0.25 }),
  lui(22.9, 'coule', { genre: 'D', force: 2.2 }),
  lui(23.6, 'coule', { genre: 'G', force: 1.6 }),
  lui(25, 'forme', { genre: 'tentacules' }),
  lui(25.3, 'mare', { ou: [-2.8, 0, 0], force: 0.95, nombre: 6 }),
  // Elles claquent vers lui, devant elle : ni le souffle ni la fumée ne lui montent au visage.
  elle(26.2, 'explosion', { genre: 'main', ou: { qui: 'elle', os: 'mainD' }, vers: [-1, -0.25, 0.35], force: 0.3 }),
  elle(26.3, 'explosion', { genre: 'main', ou: { qui: 'elle', os: 'mainG' }, vers: [-1, -0.25, -0.35], force: 0.3 }),
  elle(26.45, 'crepite', { force: 0.45 }),
  // Premier assaut : elle fonce, il encaisse sur ses bras d'encre.
  elle(28.18, 'crepite', { force: 0 }),
  elle(28.2, 'explosion', { genre: 'grande', ou: { qui: 'elle', plus: [0.7, 0.7, 0] }, vers: [1, 0.15, 0], force: 1 }),
  elle(28.2, 'marque', { ou: [2.8, 0.3, 0], vers: [0, -1, 0], force: 0.9 }),
  elle(28.2, 'trainee', { genre: 'oui' }),
  elle(28.52, 'explosion', { genre: 'portant', ou: [-2.2, 1.25, 0.1], vers: [-1, 0.15, 0], force: 0.85 }),
  elle(28.52, 'choc', { ou: [-2.3, 1.25, 0], vers: [-1, 0, 0], force: 1 }),
  lui(28.52, 'gicle', { ou: [-2.4, 1.3, 0.15], vers: [1, 0.3, 0.3], force: 1.7 }),
  lui(28.52, 'gouttes', { ou: [-2.4, 1.3, 0], vers: [-0.6, 0.6, 0], force: 1.4, nombre: 40 }),
  lui(28.56, 'glisse', { force: 1.2 }),
  elle(29.2, 'trainee', { genre: 'non' }),
  // Deuxième : ses fouets claquent, elle passe entre.
  lui(30.14, 'bruit', { son: { nom: 'coup', coup: 'Fouette' } }),
  lui(30.86, 'bruit', { son: { nom: 'coup', coup: 'Fouette revers' } }),
  lui(31.66, 'mare', { ou: [-0.3, 0, 0], force: 1.3, nombre: 5 }),
  lui(31.66, 'gicle', { ou: [-0.3, 0.2, 0], vers: [0, 1, 0], force: 2 }),
  lui(31.66, 'gouttes', { ou: [-0.3, 0.2, 0], vers: [0.3, 1, 0], force: 1.4, nombre: 40 }),
  lui(31.66, 'bruit', { son: { nom: 'sol fendu' } }),
  elle(31.9, 'explosion', { genre: 'ras', ou: { qui: 'elle', plus: [0.2, 0.15, 0] }, vers: [1, 0.5, 0], force: 1 }),
  // Troisième : elle est sur lui. Poing, coude, semelle.
  ...encaisse(32.42, 0.8),
  ...encaisse(33.0, 0.9),
  elle(33.58, 'choc', { ou: { qui: 'lui', plus: [0.3, 1.05, 0] }, vers: [-1, 0, 0], force: 1.2 }),
  elle(33.58, 'explosion', { genre: 'grande', ou: { qui: 'lui', plus: [0.45, 1.05, 0] }, vers: [-1, 0.1, 0], force: 0.7 }),
  lui(33.58, 'gouttes', { ou: { qui: 'lui', plus: [0, 1.1, 0] }, vers: [-1, 0.6, 0], force: 1.2, nombre: 30 }),
  // Quatrième : il la cueille et la jette dans la cage d'escalier.
  lui(34.1, 'bruit', { son: { nom: 'coup', coup: 'Attrape' } }),
  lui(34.5, 'bruit', { son: { nom: 'coup', coup: 'Toupie' } }),
  lui(34.95, 'bruit', { son: { nom: 'coup', coup: 'Toupie' } }),
  lui(35.2, 'bruit', { son: { nom: 'coup', coup: 'Fronde' } }),
  elle(35.72, 'choc', { ou: [9.7, 1.2, 0], vers: [1, 0, 0], force: 1.4 }),
  elle(37.0, 'crepite', { force: 0.15 }),
  elle(39.8, 'crepite', { force: 0.9 }),
  // Cinquième : elle revient, le cueille, et l'envoie dans la camionnette.
  elle(41.42, 'crepite', { force: 0 }),
  elle(41.45, 'explosion', { genre: 'grande', ou: [9.9, 1, 0], vers: [1, 0.2, 0], force: 1.2 }),
  elle(41.45, 'trainee', { genre: 'oui' }),
  elle(41.9, 'choc', { ou: [-2.55, 1.2, 0], vers: [-1, 0, 0], force: 1.4 }),
  elle(41.9, 'explosion', { genre: 'portant', ou: [-2.5, 1.2, 0], vers: [-0.6, 1, 0], force: 0.6 }),
  lui(41.9, 'gouttes', { ou: [-2.8, 1.4, 0], vers: [-0.4, 1, 0], force: 1.3, nombre: 30 }),
  lui(42.05, 'forme', { genre: 'normale' }),
  elle(42.15, 'explosion', { genre: 'grande', ou: { qui: 'elle', plus: [0.2, -0.2, 0] }, vers: [0.4, -1, 0], force: 0.8 }),
  elle(42.8, 'explosion', { genre: 'portant', ou: { qui: 'lui', plus: [0.2, 1, 0] }, vers: [-0.8, -0.6, 0], force: 0.8 }),
  elle(42.8, 'choc', { ou: { qui: 'lui', plus: [0.2, 1, 0] }, vers: [-1, 0, 0], force: 1.5 }),
  elle(43.18, 'explosion', { genre: 'cratere', ou: [-9.8, 0.6, 0], vers: [0.4, 1, 0], force: 0.8 }),
  elle(43.18, 'marque', { ou: [-9.6, 0.3, 0], vers: [0, -1, 0], force: 1.6 }),
  lui(43.18, 'gouttes', { ou: [-9.8, 1.2, 0], vers: [1, 0.6, 0], force: 1.4, nombre: 40 }),
  elle(43.4, 'trainee', { genre: 'non' }),
  // Il se relève, et il n'est plus le même.
  elle(46.4, 'crepite', { force: 0.4 }),
  lui(46.85, 'tenue', { genre: 'noir' }),
  lui(46.86, 'coule', { genre: 'G', force: 0.9 }),
  lui(46.86, 'coule', { genre: 'D', force: 0.9 }),
  lui(46.85, 'gouttes', { ou: { qui: 'lui', plus: [0, 1.1, 0] }, vers: [0, 1, 0], force: 1.4, nombre: 54 }),
  lui(46.9, 'mare', { ou: [-8.9, 0, 0], force: 1.9, nombre: 12 }),
  // La camionnette est à 1,15 m de lui, à l'ouest.
  lui(47, 'pieux', { genre: 'couronne', ou: [-8.9, 0, 0], vers: [-1, 0, 0], force: 1.15 }),
  lui(47, 'bruit', { son: { nom: 'sol fendu' } }),
  lui(47.55, 'forme', { genre: 'lame' }),
  elle(48.4, 'crepite', { force: 1 }),
  // La charge : lame contre explosion.
  elle(49.48, 'crepite', { force: 0 }),
  elle(49.5, 'explosion', { genre: 'grande', ou: { qui: 'elle', plus: [0.7, 0.7, 0] }, vers: [1, 0.1, 0], force: 1.1 }),
  elle(49.5, 'trainee', { genre: 'oui' }),
  lui(49.5, 'gicle', { ou: { qui: 'lui', plus: [-0.5, 0.4, 0] }, vers: [-1, 0.3, 0], force: 1.6 }),
  lui(50.0, 'eclair', { ou: [-3.3, 1.3, 0.3], vers: [1, 0, 0], force: 3 }),
  elle(50.0, 'explosion', { genre: 'portant', ou: [-3.3, 1.3, 0], vers: [0, 1, 0], force: 1.1 }),
  elle(50.0, 'explosion', { genre: 'ciel', ou: [-3.3, 1.6, -0.4], vers: [0, 1, 0], force: 0.7 }),
  elle(50.0, 'choc', { ou: [-3.3, 1.3, 0], vers: [-1, 0, 0], force: 1.5 }),
  lui(50.02, 'gicle', { ou: [-3.4, 1.3, 0.2], vers: [-1, 0.4, 0.4], force: 2.6 }),
  lui(50.02, 'gouttes', { ou: [-3.3, 1.3, 0], vers: [0, 1, 0.4], force: 2, nombre: 60 }),
  elle(50.05, 'marque', { ou: [-3.3, 0.5, 0], vers: [0, -1, 0], force: 2 }),
  lui(50.05, 'mare', { ou: [-3.3, 0, 0], force: 1.5, nombre: 7 }),
  // Le choc les repousse, et ils glissent : lui dans sa traînée d'encre, elle en brûlant le sol.
  lui(50.08, 'glisse', { force: 1.7 }),
  elle(50.12, 'explosion', { genre: 'ras', ou: { qui: 'elle', plus: [0, 0.1, 0] }, vers: [-1, 0.3, 0], force: 0.45 }),
  ...[50.2, 50.4, 50.65, 50.95].map((t, i) => elle(t, 'marque', { ou: { qui: 'elle', plus: [0, 0.3, 0] }, vers: [0, -1, 0], force: 0.75 - 0.1 * i })),
  elle(50.3, 'trainee', { genre: 'non' }),
  elle(52.2, 'crepite', { force: 0.8 }),
  // Derrière lui, au bout de la camionnette.
  lui(52.6, 'pieux', { genre: 'bouquet', ou: [-8.6, 0, -3.3] }),
  elle(55.4, 'trainee', { genre: 'oui' }),
  elle(55.4, 'explosion', { genre: 'grande', ou: { qui: 'elle', plus: [0.7, 0.7, 0] }, vers: [1, 0.1, 0], force: 1.2 }),
  lui(55.4, 'gicle', { ou: { qui: 'lui', plus: [-0.5, 0.4, 0] }, vers: [-1, 0.3, 0], force: 2 }),
]

/** Ce que font ses tentacules quand ce n'est pas ce que dit son corps : ils tiennent sa cheville. De `de` à `a` dans le geste, en `duree` secondes. */
export const BRAS: readonly { t: number; fin: number; anim: string; de: number; a: number; duree: number }[] = [
  { t: 34, fin: 34.4, anim: 'Attrape', de: 0, a: 0.45, duree: 0.4 },
  { t: 34.4, fin: 35.25, anim: 'Attrape', de: 0.45, a: 0.55, duree: 0.85 },
  { t: 35.25, fin: 35.9, anim: 'Attrape', de: 0.68, a: 1, duree: 0.65 },
]
/** Ce que visent ses tentacules, de quand à quand : un point du toit, ou un os de quelqu'un. */
export const VISEES: readonly { de: number; a: number; ou: Place | { qui: Qui; os: string } }[] = [
  { de: 29.95, a: 30.66, ou: [-0.1, 1.05, 0] },
  { de: 30.66, a: 31.32, ou: [0.2, 1.1, 0.7] },
  { de: 31.32, a: 32.1, ou: [-0.3, 0.1, 0] },
  { de: 34, a: 35.25, ou: { qui: 'elle', os: 'bassin' } },
]

/** Les secousses de l'image, de 0 à 1. */
export const SECOUSSES: readonly (readonly [t: number, force: number])[] = [
  [1.5, 0.55], [4.1, 0.8], [28.2, 0.35], [28.52, 1], [31.66, 0.7], [32.42, 0.4], [33.0, 0.45], [33.58, 0.7], [35.72, 1], [41.45, 0.6], [41.9, 0.7], [42.8, 0.6], [43.18, 1], [47, 0.5], [50.0, 1], [55.4, 0.6],
]

/** Les coups qui s'entendent contre un corps. */
export const HEURTS: readonly number[] = [28.52, 32.42, 33.0, 33.58, 35.72, 41.9, 42.8, 43.18, 50.0]

/**
 * Les retouches de la scène, qu'on peut reprendre dans l'éditeur. La première finit son salto par-dessus lui (Théo,
 * 29 décembre) : l'animation du jeu monte la tête en bas puis revient en arrière, parce qu'en combat c'est le jeu qui la
 * retourne en l'air. Ici on la fait basculer en entier, de ce qu'il faut pour qu'elle boucle son tour dans le
 * même sens.
 */
export const RETOUCHES: readonly Retouche[] = [
  // Théo, dans l’éditeur : son bras droit pendant qu’elle parle.
  {
    de: 15.15,
    a: 17.35,
    fondu: 0.35,
    qui: 'elle',
    os: { brasD: [-13.2, 46.6, -8.7], avantbrasD: [-38.8, -25.6, -7.5], mainD: [-5.5, 24.6, 2.4] },
  },
  {
    de: 31.1,
    a: 31.95,
    fondu: 0,
    qui: 'elle',
    os: { corps: [0, 0, 0] },
    // Mesuré image par image : ce qu'il faut ajouter à l'animation pour que le tour avance toujours, jusqu'à 360.
    poses: ([[0.03, 0], [0.1, 52], [0.17, 126], [0.23, 209], [0.3, 273], [0.37, 320], [0.43, 360]] as const).map(([apres, bascule]) => ({ apres, os: { corps: [bascule, 0, 0] as [number, number, number] } })),
  },
  // Théo, dans l’éditeur : ses jambes et tout son corps, un peu plus bas.
  {
    de: 36.25,
    a: 38.75,
    fondu: 0.35,
    qui: 'elle',
    os: { corps: [0, 0, 0], deplacement: [0, -0.2, 0], bassin: [5.5, 0, 0], cuisseD: [-8.4, -4.5, -4.8], molletD: [-46.9, 2.8, -11.1], piedD: [53.2, 20.7, 23.9], cuisseG: [-1.5, 6.2, -21.9], molletG: [23.1, -23.8, -22.1], piedG: [-28.9, -2.3, 38.1] },
  },
  // Théo, dans l’éditeur : ses jambes à lui, un peu plus bas.
  {
    de: 43.65,
    a: 44.95,
    fondu: 0.29,
    qui: 'lui',
    os: { corps: [0, 0, 0], deplacement: [0, -0.2, 0], cuisseD: [-6.2, 2.2, -3.1], molletD: [-20.8, -1.3, -1.1], piedD: [46.1, 3.7, 8.6], cuisseG: [8.7, 3.7, 0.2], molletG: [26, -8.3, -16], piedG: [14.7, 8.8, 11.6] },
  },
]

/** Les fondus entre deux gestes réglés à la main dans l'éditeur. */
export const LISSAGES: readonly Lissage[] = [{ qui: 'elle', t: 31.98, fondu: 0.6 }]

/** La casse : ce qui vole, et la tôle qui plie. */
export const CASSE: readonly { t: number; nom: 'cage' | 'tole'; ou: Place; vers: Place; force: number }[] = [
  { t: 35.72, nom: 'cage', ou: [9.9, 1.2, 0], vers: [1, 0.25, 0], force: 1 },
  { t: 41.45, nom: 'cage', ou: [10.2, 0.8, 0], vers: [1, 0.5, 0], force: 1.3 },
  { t: 43.18, nom: 'tole', ou: [-10.05, 1.25, 0], vers: [-1, -0.2, 0], force: 1 },
]
/** L'alarme de la camionnette, de quand à quand. */
export const ALARME: readonly [number, number] = [43.4, 47]

/** Au ralenti : de quand à quand, et à quelle vitesse. */
export const RALENTIS: readonly (readonly [de: number, a: number, vitesse: number])[] = [
  [28.52, 28.64, 0.16],
  [35.72, 35.9, 0.22],
  [43.18, 43.42, 0.25],
  [50.0, 50.07, 0.055],
]

/** L'image d'encre et de papier d'un grand choc : de quand à quand, et d'où partent ses traits. */
export const IMAGES_DE_CHOC: readonly { de: number; a: number; ou: Place }[] = [
  { de: 28.52, a: 28.545, ou: [-2.3, 1.3, 0] },
  { de: 50.0, a: 50.028, ou: [-3.3, 1.3, 0] },
]
/** La nuit tombe autour d'eux quand il se transforme : sa force, de 0 à 1. */
export const OMBRES: readonly (readonly [t: number, part: number])[] = [[46.6, 0], [47.4, 0.45], [49.8, 0.45], [50.6, 0]]

/** Les fondus au noir : de quand, à quand, et de quel noir à quel noir. */
export const FONDUS: readonly (readonly [de: number, a: number, noirDe: number, noirA: number])[] = [
  [0, 0.8, 1, 0],
  [55.9, 56.5, 0, 1],
  [56.5, FIN, 1, 1],
]
/** Le carton de fin, comme avant un boss. */
export const CARTON = { de: 53, a: 55.5, titre: 'Le traître' }

/** Les lampes de la scène : le toit n'en a pas. */
export const LAMPES: readonly { en: Place; portee: number; couleur: readonly [number, number, number]; force: number }[] = [
  { en: [-9, 3.2, -4], portee: 17, couleur: [0.45, 0.8, 1], force: 0.5 },
  { en: [8, 3.5, -4], portee: 17, couleur: [1, 0.5, 0.75], force: 0.7 },
]

/** Où ils sont en ce moment, pour les plans qui les suivent : dans le repère du toit. */
export type Ou = Readonly<Record<Qui, Place>>
type Vise = Place | ((ou: Ou) => Place)

/** Un plan, jusqu'au suivant. La caméra va de `oeil` à `puis` en douceur, et regarde `vise`. `champ` : sa focale, en degrés. */
export interface Plan {
  de: number
  champ: number
  oeil: Vise
  puis?: Vise
  vise: Vise
}

const sur = (qui: Qui, h: number, a = 0): Vise => (ou) => [ou[qui][0] + a, ou[qui][1] + h, ou[qui][2]]
const entre = (h: number): Vise => (ou) => [(ou.lui[0] + ou.elle[0]) / 2, (ou.lui[1] + ou.elle[1]) / 2 + h, (ou.lui[2] + ou.elle[2]) / 2]

export const PLANS: readonly Plan[] = [
  // Le toit, sous la pluie, et son enseigne.
  { de: 0, champ: 50, oeil: [-4, 6.5, -17], puis: [-3, 4.6, -13], vise: [-3, 1.9, 2] },
  { de: 1.5, champ: 40, oeil: [-0.2, 0.5, 2.6], puis: [-0.7, 0.9, 2.2], vise: sur('lui', 1.15) },
  { de: 3.4, champ: 48, oeil: [-6.8, 1.7, 3.2], vise: sur('elle', 1.1) },
  { de: 4.7, champ: 40, oeil: [0.7, 0.55, 2.7], puis: [1.0, 0.95, 2.3], vise: sur('elle', 1.15) },
  { de: 6.8, champ: 36, oeil: [0.3, 1.55, 8], puis: [-0.1, 1.5, 7], vise: [0, 1.15, 0] },
  { de: 9.4, champ: 30, oeil: [-4.7, 1.85, 1.25], puis: [-4.3, 1.8, 1.05], vise: [2.8, 1.35, 0] },
  { de: 12.3, champ: 32, oeil: [-1.05, 1.12, 1.05], puis: [-1.4, 1.18, 0.85], vise: sur('lui', 1.46) },
  { de: 15.05, champ: 34, oeil: [1.25, 1.1, 1.2], puis: [1.45, 1.15, 1.0], vise: sur('elle', 1.42) },
  { de: 17.35, champ: 30, oeil: [4.7, 1.8, -1.2], puis: [4.35, 1.75, -1.0], vise: [-2.8, 1.35, 0] },
  { de: 19.9, champ: 34, oeil: [1.0, 1.15, 2.1], puis: [1.65, 1.3, 1.35], vise: sur('elle', 1.32) },
  { de: 22.7, champ: 40, oeil: [-0.9, 0.55, 1.9], puis: [-1.25, 0.5, 1.45], vise: sur('lui', 1.2) },
  { de: 25, champ: 44, oeil: [0.2, 1.25, 3.4], puis: [-0.3, 1.1, 3.9], vise: sur('lui', 1.1) },
  { de: 26.15, champ: 40, oeil: [0.9, 1.2, 2.3], puis: [1.2, 1.3, 1.9], vise: sur('elle', 1.15) },
  { de: 27.35, champ: 40, oeil: [0, 0.55, 9.5], puis: [0, 0.7, 8.4], vise: [0, 1.25, 0] },
  { de: 28.2, champ: 46, oeil: [-0.6, 1.3, 5.2], vise: sur('elle', 1) },
  { de: 28.5, champ: 46, oeil: [-0.7, 0.95, 3.2], puis: [-2.6, 1.3, 5.6], vise: sur('lui', 1.15) },
  { de: 29.9, champ: 50, oeil: [-1.2, 1.9, 7.8], puis: [-0.8, 1.7, 7.2], vise: entre(1.55) },
  { de: 31.35, champ: 52, oeil: [2.4, 0.45, 3.4], vise: [-0.9, 0.9, 0] },
  { de: 32.1, champ: 40, oeil: [-0.6, 1.5, 4.4], puis: [-4, 1.25, 3.6], vise: entre(1.15) },
  { de: 34, champ: 55, oeil: [-4.4, 2.6, 8], puis: [-3.4, 2.3, 8.4], vise: [-5.9, 1.1, 0] },
  { de: 35.25, champ: 46, oeil: [4.6, 1.5, 5.6], puis: [6, 1.3, 4.8], vise: sur('elle', 0.8) },
  { de: 36.9, champ: 31, oeil: (ou) => [ou.lui[0] - 2.4, ou.lui[1] + 1.75, ou.lui[2] + 0.95], vise: [8.6, 0.8, 0] },
  { de: 38.45, champ: 38, oeil: [6.2, 0.85, 2.3], puis: [6.8, 1.1, 1.9], vise: sur('elle', 1.15) },
  { de: 41.42, champ: 46, oeil: [-0.8, 1.6, 9.5], vise: [-0.8, 1.9, 0] },
  { de: 42.15, champ: 54, oeil: [-2.2, 0.7, 7], vise: sur('lui', 0.9) },
  { de: 43.1, champ: 42, oeil: [-6.2, 1.7, 4.4], puis: [-6.8, 1.5, 3.8], vise: [-10, 1.15, 0] },
  { de: 44.6, champ: 38, oeil: [-7.3, 1.15, 2.3], puis: [-7.8, 1.3, 1.8], vise: sur('lui', 1.15) },
  { de: 46.6, champ: 44, oeil: [-4.9, 1.1, 3.4], puis: [-5.8, 0.75, 2.7], vise: sur('lui', 1.15) },
  { de: 48.3, champ: 36, oeil: [-7.0, 1.2, 1.25], puis: [-7.35, 1.35, 1.0], vise: sur('lui', 1.4) },
  { de: 49.45, champ: 46, oeil: [-3.3, 1.35, 8.2], vise: [-3.3, 1.2, 0] },
  { de: 50.0, champ: 42, oeil: [-2.2, 0.8, 4.6], puis: [-4.2, 1.6, 4.2], vise: [-3.3, 1.25, 0] },
  { de: 50.07, champ: 46, oeil: [-3, 2.2, 10], puis: [-3, 1.7, 9.2], vise: [-3.3, 0.5, 0] },
  { de: 51.7, champ: 28, oeil: [5.4, 1.85, 1.3], puis: [4.9, 1.8, 1.1], vise: sur('lui', 1.2) },
  { de: 53, champ: 46, oeil: [-3.3, 0.9, 11.5], puis: [-3.3, 1.0, 10], vise: [-3.3, 2.1, 0] },
  { de: 55.4, champ: 48, oeil: [-3.3, 1.0, 11], puis: [-3.3, 1.1, 5.5], vise: [-3.3, 1.2, 0] },
]
