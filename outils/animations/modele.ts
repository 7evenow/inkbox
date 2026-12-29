/**
 * Ce qu'on corrige, sans image : la pose d'une animation à un instant, avec sa correction, et comment un geste de la
 * souris s'y écrit.
 */
import * as THREE from 'three'
import { type Correction, correctionA, type PointCorrige, pointsA, type PoseCorrigee } from '../../src/affichage/corrections'

/** Deux points plus proches que ça dans le temps n'en font qu'un. En secondes. */
export const MEME_POINT = 0.045

/** En deçà de cet écart, un os n'a pas été touché : on ne l'écrit pas. En radians. */
const RIEN = 0.002

export const arrondi = (v: number): number => Math.round(v * 1e4) / 1e4

const ecrire = (q: THREE.Quaternion): number[] => (q.w < 0 ? [-q.x, -q.y, -q.z, -q.w] : [q.x, q.y, q.z, q.w]).map((v) => Math.round(v * 1e5) / 1e5)

/** Le temps qu'un point neuf met à arriver et à repartir. */
export const portee = (duree: number): number => arrondi(Math.max(0.08, Math.min(0.25, duree * 0.25)))

export function pointIci(correction: Correction, t: number): PointCorrige | null {
  let mieux: PointCorrige | null = null
  for (const p of correction.points ?? []) if (Math.abs(p.t - t) < MEME_POINT && (!mieux || Math.abs(p.t - t) < Math.abs(mieux.t - t))) mieux = p
  return mieux
}

/** Le point à cet instant, créé s'il n'y en a pas. Il part de ce qu'on voyait déjà là : rien ne saute. */
export function nouveauPoint(correction: Correction, t: number, duree: number, boucle: boolean): PointCorrige {
  const deja = pointIci(correction, t)
  if (deja) return deja
  const { os, place } = pointsA(correction, t, duree, boucle)
  const point: PointCorrige = { t: arrondi(Math.min(duree, Math.max(0, t))), avant: portee(duree), apres: portee(duree), os: Object.fromEntries([...os].map(([nom, q]) => [nom, ecrire(q)])) }
  if (place.lengthSq() > 1e-8) point.place = place.toArray().map(arrondi)
  ;(correction.points ??= []).push(point)
  correction.points.sort((a, b) => a.t - b.t)
  return point
}

/**
 * On a amené un os à la rotation locale `vue` alors que l'animation d'origine le met à `origine`. Écrit la correction qui
 * le montre ainsi à l'instant `t` : dans le point qui est là, ou dans celle de toute l'animation.
 */
export function corrigerOs(correction: Correction, t: number, duree: number, boucle: boolean, partout: boolean, os: string, origine: THREE.Quaternion, vue: THREE.Quaternion): void {
  const total = vue.clone().multiply(origine.clone().invert()).normalize()
  if (partout) {
    const points = pointsA(correction, t, duree, boucle).os.get(os) ?? new THREE.Quaternion()
    poser(((correction.toute ??= { os: {} }) as PoseCorrigee).os, os, points.clone().invert().multiply(total))
  } else {
    const toute = new THREE.Quaternion().fromArray(correction.toute?.os[os] ?? [0, 0, 0, 1])
    const point = nouveauPoint(correction, t, duree, boucle)
    poser(point.os, os, total.multiply(toute.invert()))
  }
}

function poser(table: Record<string, number[]>, os: string, q: THREE.Quaternion): void {
  if (2 * Math.acos(Math.min(1, Math.abs(q.w))) < RIEN) delete table[os]
  else table[os] = ecrire(q)
}

/** Pareil pour le bassin qu'on a déplacé : `ecart`, de sa place d'origine à celle qu'on voit, dans le repère du dessus. */
export function deplacerBassin(correction: Correction, t: number, duree: number, boucle: boolean, partout: boolean, ecart: THREE.Vector3): void {
  if (partout) {
    const points = pointsA(correction, t, duree, boucle).place
    ;(correction.toute ??= { os: {} }).place = ecart.clone().sub(points).toArray().map(arrondi)
  } else {
    const toute = new THREE.Vector3().fromArray(correction.toute?.place ?? [0, 0, 0])
    nouveauPoint(correction, t, duree, boucle).place = ecart.clone().sub(toute).toArray().map(arrondi)
  }
}

export function vide(correction: Correction): boolean {
  const rien = (p: PoseCorrigee | undefined) => !p || (Object.keys(p.os).length === 0 && !p.place?.some((v) => v !== 0))
  return !correction.points?.length && rien(correction.toute)
}

/** La correction, appliquée à un squelette déjà dans la pose d'origine. */
export function poserCorrection(correction: Correction, t: number, duree: number, boucle: boolean, os: (nom: string) => THREE.Object3D | null): void {
  const { os: tours, place } = correctionA(correction, t, duree, boucle)
  for (const [nom, q] of tours) os(nom)?.quaternion.premultiply(q)
  os('bassin')?.position.add(place)
}
