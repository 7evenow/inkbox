/**
 * Les enchaînements : dans un combo, un geste part d'où finit le précédent, sans repasser par la garde (Théo,
 * 29 décembre). Une animation de combat part de la garde et y revient : jouées bout à bout, chacune marque un arrêt. Ici,
 * on entre dans chaque coup après sa garde, on le quitte avant qu'il y retourne, et le corps garde son élan de l'un à
 * l'autre (`Jeu.enchaine`). Le moment où chaque coup touche, lui, ne bouge pas.
 */
import { sansPreteur } from '../emprunts'
import type { Raccord } from '../film/format'
import type { Jeu } from './partition'

/** Le temps que met l'élan d'un geste à se fondre dans le suivant, en secondes, tant qu'on ne l'a pas réglé. */
export const LISSAGE = 0.14

/** La part d'une animation où l'on entre : passé la garde, l'élan commence. */
const ENTREE = 0.1
/** Et celle où l'on sort : le coup a porté et suivi, le retour en garde n'a pas commencé. */
const SUITE = 0.52
/** La fin du coup se joue à sa vraie vitesse, en secondes : c'est ce qui le fait claquer. Avant, il s'arme. */
const FRAPPE = 0.08
/** Le plus long temps où le geste suit, après avoir touché. */
const SUIVI = 0.2

export interface Coup {
  anim: string
  /** La durée de l'animation entière, et la part où elle touche. */
  duree: number
  touche: number
  /** L'instant de la scène où il doit toucher, en secondes. */
  impact: number
  /** La part où on le quitte, s'il n'est pas déjà en train de revenir à `SUITE` : un tour entier se finit plus loin. */
  suite?: number
}

/** Une suite de coups. `debut` : quand le premier commence à s'armer. `fin` : quand le geste d'après prend le relais. */
export function enchainer(debut: number, fin: number, coups: readonly Coup[]): Jeu[] {
  let t = debut
  return coups.map(({ anim, duree, touche, impact, suite = SUITE }, i) => {
    const arme = impact - t
    const frappe = Math.min(FRAPPE, arme / 2)
    const suivant = coups[i + 1]
    const suivi = suivant ? Math.min(SUIVI, 0.35 * (suivant.impact - impact)) : SUIVI
    // Le dernier continue de suivre son coup jusqu'au geste d'après : tenu là, il se figerait.
    const traine: [number, number][] = !suivant && fin - t > arme + suivi + 0.02 ? [[fin - t, suite + 0.08]] : []
    const jeu: Jeu = {
      t,
      anim,
      duree,
      enchaine: true,
      fondu: LISSAGE,
      cles: [
        [0, ENTREE],
        [arme - frappe, touche - frappe / duree],
        [arme, touche],
        [arme + suivi, suite],
        ...traine,
      ],
    }
    t = impact + suivi
    return jeu
  })
}

/** Des coups encaissés l'un après l'autre : il n'a pas le temps de se redresser. `fin` : quand il passe à autre chose. */
export function encaisser(fin: number, coups: readonly { anim: string; t: number }[]): Jeu[] {
  return coups.map(({ anim, t }, i) => {
    const long = (coups[i + 1]?.t ?? fin) - t
    return { t, anim, enchaine: true, fondu: LISSAGE, cles: [[0, 0], [Math.min(0.25, long * 0.45), 0.34], [long, 0.56]] }
  })
}

/**
 * Entre des clés `[secondes depuis le début, part de l'animation]`, sans cassure de vitesse ni retour en arrière
 * (courbe de Fritsch et Carlson). Avant la première et après la dernière, on tient.
 */
export function suivre(cles: readonly (readonly [number, number])[], t: number): number {
  const n = cles.length
  if (t <= cles[0]![0]) return cles[0]![1]
  if (t >= cles[n - 1]![0]) return cles[n - 1]![1]
  const pente = (i: number): number => (cles[i + 1]![1] - cles[i]![1]) / (cles[i + 1]![0] - cles[i]![0])
  const vitesse = (i: number): number => {
    if (i === 0) return pente(0)
    if (i === n - 1) return pente(n - 2)
    const [a, b] = [pente(i - 1), pente(i)]
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b)
  }
  let i = 0
  while (t > cles[i + 1]![0]) i++
  const [[t0, y0], [t1, y1]] = [cles[i]!, cles[i + 1]!]
  const h = t1 - t0
  const u = (t - t0) / h
  const [u2, u3] = [u * u, u * u * u]
  return (2 * u3 - 3 * u2 + 1) * y0 + (u3 - 2 * u2 + u) * h * vitesse(i) + (-2 * u3 + 3 * u2) * y1 + (u3 - u2) * h * vitesse(i + 1)
}

/** Où en est l'animation d'un `Jeu`, `depuis` secondes après son début. `duree` : la sienne, si le jeu n'en donne pas. */
export function placeDe(jeu: Jeu, depuis: number, duree: number): number {
  if (jeu.cles) return suivre(jeu.cles, depuis)
  const place = (jeu.de ?? 0) + depuis / (jeu.duree ?? duree)
  return jeu.boucle ? ((place % 1) + 1) % 1 : Math.min(jeu.a ?? 0.999, place)
}

/** Ce qu'il joue, avec les raccords posés dans l'éditeur : chacun coupe ce qui jouait et dure jusqu'au geste d'après. */
export function raccorder(jeux: readonly Jeu[], raccords: readonly Raccord[]): Jeu[] {
  const tout = [...jeux]
  for (const { t, anim, de, duree, fondu, tenue } of [...raccords].sort((a, b) => a.t - b.t)) {
    let rang = tout.findIndex((j) => j.t > t)
    if (rang < 0) rang = tout.length
    const coupe = tout[rang - 1]
    const boucle = !tenue && /^(Garde|Repos|Marche|Sprint|Son attente|Duel pret|Duel affale)/.test(sansPreteur(anim))
    tout.splice(rang, 0, { t, anim, de, duree, fondu, enchaine: true, ...(tenue ? { a: de } : {}), ...(boucle ? { boucle } : {}), ...(coupe?.pieds ? { pieds: true } : {}) })
  }
  return tout
}
