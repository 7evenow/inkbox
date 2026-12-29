/** Lit un film à un instant : où ils sont, ce qu'ils font, d'où on les regarde. Tout vient du temps, sans rien retenir. */
import * as THREE from 'three'
import { angleCourt } from '../../commun/maths'
import { suivre as courbe } from '../duel/enchainement'
import type { Ancre, Cle, Courbe, Film, Place, Plan, Point, PoseEnPlus, Posture, Qui, Retouche, Sol } from './format'

export interface Etat {
  x: number
  y: number
  z: number
  cap: number
  posture: Posture
  /** Le chemin parcouru depuis qu'il marche, en mètres : ses pas en dépendent, ils ne glissent pas. */
  chemin: number
  /** L'animation imposée par sa place. */
  anim?: string
}

export interface Vue {
  oeil: Point
  vise: Point
  champ: number
}

export const borne = (t: number): number => Math.min(1, Math.max(0, t))
export const doux = (t: number): number => {
  const u = borne(t)
  return u * u * (3 - 2 * u)
}
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t

/** La longueur sur laquelle un chemin arrondit un coin : on change de cap en marchant, jamais sur place. */
const COIN = 0.6
/** La longueur sur laquelle il prend le cap de son chemin, quand il part de là où il se tenait. */
const DEMARRAGE = 0.8
/** Il se tient debout un rien avant d'être arrivé. En secondes. */
const ARRIVE = 0.15

/** La distance couverte à `vitesse` en `duree` secondes, en partant et en s'arrêtant en douceur sur `mise` secondes. */
export function parcours(t: number, duree: number, vitesse: number, mise: number): number {
  const u = Math.min(duree, Math.max(0, t))
  if (mise <= 0) return vitesse * u
  if (u < mise) return (vitesse * u * u) / (2 * mise)
  if (u <= duree - mise) return vitesse * (u - mise / 2)
  const reste = duree - u
  return vitesse * (duree - mise) - (vitesse * reste * reste) / (2 * mise)
}

export interface Chemin {
  readonly long: number
  /** La place et le cap après `s` mètres. */
  en(s: number): { x: number; z: number; cap: number }
}

/** Le chemin qui passe par ces points, les coins arrondis. */
export function cheminDe(points: readonly Sol[], capSeul = 0): Chemin {
  const pts = points.filter((p, i) => i === 0 || Math.hypot(p[0] - points[i - 1]![0], p[1] - points[i - 1]![1]) > 1e-3)
  const trace: { x: number; z: number; cap: number; s: number }[] = []
  const poser = (x: number, z: number, cap: number): void => {
    const avant = trace[trace.length - 1]
    trace.push({ x, z, cap, s: avant ? avant.s + Math.hypot(x - avant.x, z - avant.z) : 0 })
  }
  const vers = (a: Sol, b: Sol): [number, number, number] => {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1])
    return [(b[0] - a[0]) / long, (b[1] - a[1]) / long, long]
  }
  if (pts.length < 2) poser(pts[0]![0], pts[0]![1], capSeul)
  else {
    const [ix, iz] = vers(pts[0]!, pts[1]!)
    poser(pts[0]![0], pts[0]![1], Math.atan2(ix, iz))
    for (let i = 1; i < pts.length - 1; i++) {
      const p = pts[i]!
      const [ax, az, avant] = vers(pts[i - 1]!, p)
      const [bx, bz, apres] = vers(p, pts[i + 1]!)
      const d = Math.min(COIN, i === 1 ? avant : avant / 2, i === pts.length - 2 ? apres : apres / 2)
      const [e, s]: [Sol, Sol] = [[p[0] - ax * d, p[1] - az * d], [p[0] + bx * d, p[1] + bz * d]]
      for (let k = 0; k <= 16; k++) {
        const u = k / 16
        const tx = (p[0] - e[0]) * (1 - u) + (s[0] - p[0]) * u
        const tz = (p[1] - e[1]) * (1 - u) + (s[1] - p[1]) * u
        poser((1 - u) * (1 - u) * e[0] + 2 * u * (1 - u) * p[0] + u * u * s[0], (1 - u) * (1 - u) * e[1] + 2 * u * (1 - u) * p[1] + u * u * s[1], Math.atan2(tx, tz))
      }
    }
    const [fx, fz] = vers(pts[pts.length - 2]!, pts[pts.length - 1]!)
    poser(pts[pts.length - 1]![0], pts[pts.length - 1]![1], Math.atan2(fx, fz))
  }
  const long = trace[trace.length - 1]!.s
  return {
    long,
    en(s) {
      let i = 1
      while (i < trace.length - 1 && trace[i]!.s < s) i++
      const [a, b] = [trace[i - 1] ?? trace[0]!, trace[i] ?? trace[0]!]
      const u = b.s > a.s ? borne((s - a.s) / (b.s - a.s)) : 1
      return { x: lerp(a.x, b.x, u), z: lerp(a.z, b.z, u), cap: a.cap + angleCourt(b.cap - a.cap) * u }
    },
  }
}

/** Une marche : son chemin, depuis là où il est quand elle commence. `parcouru` : ce qu'il avait déjà marché. */
export function marcheDe(place: Place, avant: Etat | null): Chemin {
  const depart: Sol = place.depart ?? (avant ? [avant.x, avant.z] : [place.par?.[0]?.[0] ?? 0, place.par?.[0]?.[1] ?? 0])
  return cheminDe([depart, ...(place.par ?? [])], place.cap ?? avant?.cap ?? 0)
}

/** Où `qui` est à cet instant. `vitesse` : celle de son pas, en m/s. `jusque` : n'aller que jusqu'à la place de ce rang. */
export function etatDe(film: Film, qui: Qui, t: number, vitesse: number, jusque = Infinity): Etat {
  const { places } = film.acteurs[qui]
  let etat: Etat | null = null
  /** Ce qu'il a marché depuis le dernier saut d'un endroit à un autre. */
  let parcouru = 0
  for (let i = 0; i < places.length && i <= jusque; i++) {
    const place = places[i]!
    if (i > 0 && t < place.de) break
    const suivante = places[i + 1]
    const la = i < jusque && suivante && t >= suivante.de ? suivante.de : t
    const avant = etat as Etat | null
    if (place.posture !== 'marche') {
      if (place.ou) parcouru = 0
      const [x, y, z]: Point = place.ou ?? (avant ? [avant.x, avant.y, avant.z] : [0, 0, 0])
      etat = { x, y, z, cap: place.cap ?? avant?.cap ?? 0, posture: place.posture, chemin: 0, anim: place.anim }
      continue
    }
    if (place.depart) parcouru = 0
    const chemin = marcheDe(place, avant)
    const mise = place.mise ?? 0.5
    const duree = chemin.long / vitesse + mise
    const fait = Math.min(chemin.long, parcours(la - place.de, duree, vitesse, mise))
    // Pas encore parti : il est toujours là où il se tenait.
    if (fait <= 0 && avant && !place.depart) {
      etat = { ...avant, posture: avant.posture === 'marche' ? 'debout' : avant.posture }
      continue
    }
    const { x, z, cap } = chemin.en(fait)
    const part = avant && !place.depart ? doux(fait / Math.min(DEMARRAGE, chemin.long || 1)) : 1
    const tourne = part >= 1 ? cap : avant!.cap + angleCourt(cap - avant!.cap) * part
    const arrive = la - place.de >= duree - ARRIVE
    etat = { x, y: place.y ?? avant?.y ?? 0, z, cap: tourne, posture: arrive ? 'debout' : 'marche', chemin: parcouru + fait + (place.phase ?? 0), anim: place.anim }
    parcouru += fait
  }
  return etat ?? { x: 0, y: 0, z: 0, cap: 0, posture: 'debout', chemin: 0 }
}

export function placer(film: Film, t: number, vitesse: number): Record<Qui, Etat> {
  return { lui: etatDe(film, 'lui', t, vitesse), elle: etatDe(film, 'elle', t, vitesse) }
}

export function ancre(en: Ancre, { lui, elle }: Record<Qui, Etat>): Point {
  if (en === 'lui') return [lui.x, lui.y, lui.z]
  if (en === 'elle') return [elle.x, elle.y, elle.z]
  if (en === 'deux') return [(lui.x + elle.x) / 2, (lui.y + elle.y) / 2, (lui.z + elle.z) / 2]
  return [0, 0, 0]
}

export function placeDeLaCle(cle: Cle, ou: Record<Qui, Etat>): Point {
  const [x, y, z] = ancre(cle.en, ou)
  return [x + cle.p[0], y + cle.p[1], z + cle.p[2]]
}

/** Le point que suivent ces clés, à `u` dans le plan. */
export function suivre(cles: readonly Cle[], u: number, ou: Record<Qui, Etat>): Point {
  let i = 0
  while (i < cles.length && cles[i]!.u <= u) i++
  if (i === 0) return placeDeLaCle(cles[0]!, ou)
  if (i === cles.length) return placeDeLaCle(cles[i - 1]!, ou)
  const [a, b] = [cles[i - 1]!, cles[i]!]
  const part = borne((u - a.u) / (b.u - a.u || 1))
  const [de, vers] = [placeDeLaCle(a, ou), placeDeLaCle(b, ou)]
  const courbe = (axe: number): Courbe => (Array.isArray(b.courbe) ? b.courbe[axe]! : (b.courbe ?? 'droite'))
  return [0, 1, 2].map((axe) => lerp(de[axe]!, vers[axe]!, courbe(axe) === 'douce' ? doux(part) : part)) as Point
}

export function rangDuPlan(film: Film, t: number): number {
  let rang = 0
  for (let i = 1; i < film.camera.length; i++) if (t >= film.camera[i]!.de) rang = i
  return rang
}

export function finDuPlan(film: Film, rang: number): number {
  return film.camera[rang + 1]?.de ?? film.duree
}

export function vueDe(film: Film, t: number, ou: Record<Qui, Etat>, rang = rangDuPlan(film, t)): Vue {
  const plan: Plan = film.camera[rang]!
  const u = (t - plan.de) / (finDuPlan(film, rang) - plan.de || 1)
  return { oeil: suivre(plan.oeil, u, ou), vise: suivre(plan.vise, u, ou), champ: plan.champ }
}

/** Le noir à cet instant, de 0 à 1. */
export function noirDe(film: Film, t: number): number {
  let noir = 0
  for (const { de, a, noirDe: depuis, noirA } of film.fondus) if (t >= de && t <= a) noir = depuis + ((noirA - depuis) * (t - de)) / (a - de || 1)
  return borne(noir)
}

/** Le rang du décor où l'on est. */
export function decorDe(film: Film, t: number): number {
  return film.decors.filter((de) => t >= de).length
}

/** La part d'une retouche à cet instant, de 0 à 1. */
export function partDe({ de, a, fondu }: Retouche, t: number): number {
  if (t < de || t > a) return 0
  return fondu <= 0 ? 1 : doux(Math.min((t - de) / fondu, (a - t) / fondu))
}

/** Les poses d'une retouche, la première à son début, dans l'ordre du temps. */
export const posesDe = (r: Retouche): PoseEnPlus[] => [{ apres: 0, os: r.os }, ...(r.poses ?? [])]

/** Les trois angles d'un os retouché, en degrés, écrits en rotation dans le repère du corps. */
export function tourDe([x, y, z]: Point): THREE.Quaternion {
  return new THREE.Quaternion().setFromEuler(new THREE.Euler(x * THREE.MathUtils.DEG2RAD, y * THREE.MathUtils.DEG2RAD, z * THREE.MathUtils.DEG2RAD, 'YXZ'))
}

/**
 * Ce qui, dans une pose, n'est pas un os : le perso entier, tourné d'un bloc autour de ses hanches (bascule, vrille, roulade,
 * en degrés, et les tours comptent) et déplacé (de côté, en haut, vers l'avant, en mètres).
 */
export const CORPS = 'corps'
export const DEPLACEMENT = 'deplacement'
const ENTIER: readonly string[] = [CORPS, DEPLACEMENT]

/** Le perso entier à cet instant, avant le fondu : d'une pose à l'autre sans à-coups. Null si la retouche n'y touche pas. */
export function corpsA(r: Retouche, t: number): { tour: Point; place: Point } | null {
  const poses = posesDe(r)
  if (!poses.some(({ os }) => ENTIER.some((nom) => os[nom]))) return null
  const un = (nom: string): Point => [0, 1, 2].map((axe) => courbe(poses.map((p) => [p.apres, p.os[nom]?.[axe] ?? 0] as const), t - r.de)) as Point
  return { tour: un(CORPS), place: un(DEPLACEMENT) }
}

/** De combien cette retouche tourne chaque os à cet instant, d'une pose à la suivante en douceur, avant son fondu. */
export function poseA(r: Retouche, t: number): Map<string, THREE.Quaternion> {
  const poses = posesDe(r)
  const depuis = t - r.de
  let i = 0
  while (i + 1 < poses.length && poses[i + 1]!.apres <= depuis) i++
  const [avant, apres] = [poses[i]!, poses[i + 1] ?? poses[i]!]
  const u = apres === avant ? 0 : doux(borne((depuis - avant.apres) / (apres.apres - avant.apres || 1)))
  const sortie = new Map<string, THREE.Quaternion>()
  for (const { os } of poses) {
    for (const nom of Object.keys(os)) if (!sortie.has(nom) && !ENTIER.includes(nom)) sortie.set(nom, tourDe(avant.os[nom] ?? [0, 0, 0]).slerp(tourDe(apres.os[nom] ?? [0, 0, 0]), u))
  }
  return sortie
}

/** Les poses retouchées à cet instant, os par os : ce qu'on donne à un acteur. */
export function retouchesA(retouches: readonly Retouche[], qui: Qui, t: number): Map<string, { tour: THREE.Quaternion; part: number; place?: THREE.Vector3 }> | undefined {
  let tout: Map<string, { tour: THREE.Quaternion; part: number; place?: THREE.Vector3 }> | undefined
  const entier: { tour: Point; place: Point; part: number } = { tour: [0, 0, 0], place: [0, 0, 0], part: 0 }
  for (const retouche of retouches) {
    if (retouche.qui !== qui) continue
    const part = partDe(retouche, t)
    if (part <= 0) continue
    tout ??= new Map()
    for (const [os, tour] of poseA(retouche, t)) {
      const avant = tout.get(os)
      const dose = new THREE.Quaternion().slerp(tour, part)
      tout.set(os, { tour: avant ? avant.tour.premultiply(dose) : dose, part: Math.max(part, avant?.part ?? 0) })
    }
    const corps = corpsA(retouche, t)
    if (!corps) continue
    entier.part = Math.max(entier.part, part)
    for (let axe = 0; axe < 3; axe++) {
      // Un tour fini reste fini quand la retouche s'en va : elle revient au tour le plus proche, pas à zéro.
      const tours = Math.round(corps.tour[axe]! / 360) * 360
      entier.tour[axe]! += tours + (corps.tour[axe]! - tours) * part
      entier.place[axe]! += corps.place[axe]! * part
    }
  }
  if (tout && entier.part > 0) tout.set(CORPS, { tour: tourDe(entier.tour), part: entier.part, place: new THREE.Vector3(...entier.place) })
  return tout
}
