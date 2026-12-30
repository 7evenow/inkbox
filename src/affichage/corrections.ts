/**
 * Les corrections d'animation faites dans l'éditeur (`outils/animations/`). Elles se posent par-dessus l'animation
 * d'origine, qui ne change pas : à la lecture d'un modèle, on les écrit dans ses pistes, et tout le jeu les joue,
 * combats comme cinématiques. Elles sont rangées dans un `corrections.json` à côté des modèles qu'elles corrigent.
 */
import * as THREE from 'three'

/** De combien on tourne des os, dans le repère de l'os du dessus : des quaternions [x, y, z, w]. */
export interface PoseCorrigee {
  /**
   * `undefined` est permis exprès : les éditeurs écrivent ces fichiers, et TypeScript les lit tels quels. Deux points qui
   * ne touchent pas les mêmes os y donnent des clés absentes, qui feraient sinon échouer la vérification des types.
   */
  os: Record<string, number[] | undefined>
  /** De combien on déplace son bassin, dans le même repère, en mètres. */
  place?: number[]
}

/** Une correction à un instant : elle arrive pendant `avant` secondes et repart pendant `apres`. */
export interface PointCorrige extends PoseCorrigee {
  t: number
  avant: number
  apres: number
}

export interface Correction {
  /** Ce qui vaut sur toute l'animation. */
  toute?: PoseCorrigee
  points?: PointCorrige[]
}

/** Les corrections d'un groupe de modèles, rangées par nom d'animation. */
export type Corrections = Readonly<Record<string, Correction>>

/** Le pas auquel une piste corrigée est réécrite, en secondes. */
const PAS = 1 / 60

const doux = (u: number): number => {
  const v = Math.min(1, Math.max(0, u))
  return v * v * (3 - 2 * v)
}

/** Les points autour de `t`, avec la part de chacun. Une boucle se suit de la fin au début. */
function voisins(points: readonly PointCorrige[], t: number, duree: number, boucle: boolean): [PointCorrige, number][] {
  if (!points.length) return []
  const tous = points.flatMap((p) => (boucle ? [-duree, 0, duree].map((d) => ({ p, t: p.t + d })) : [{ p, t: p.t }])).sort((a, b) => a.t - b.t)
  let rang = -1
  while (rang + 1 < tous.length && tous[rang + 1]!.t <= t + 1e-6) rang++
  const [ici, suite] = [tous[rang], tous[rang + 1]]
  if (ici && suite && suite.t - ici.t <= ici.p.apres + suite.p.avant) {
    // Assez proches : on passe de l'une à l'autre sans revenir à l'origine entre les deux.
    const u = doux((t - ici.t) / Math.max(1e-6, suite.t - ici.t))
    return [[ici.p, 1 - u], [suite.p, u]]
  }
  const parts: [PointCorrige, number][] = []
  if (ici) parts.push([ici.p, ici.p.apres > 0 ? doux(1 - (t - ici.t) / ici.p.apres) : Number(t - ici.t < 1e-6)])
  if (suite) parts.push([suite.p, suite.p.avant > 0 ? doux(1 - (suite.t - t) / suite.p.avant) : 0])
  return parts.filter(([, part]) => part > 0)
}

const lireTour = (valeurs: readonly number[] | undefined): THREE.Quaternion => (valeurs ? new THREE.Quaternion().fromArray(valeurs as number[]).normalize() : new THREE.Quaternion())

/** Ce que les seuls points ajoutent à cet instant, sans la correction de toute l'animation. */
export function pointsA({ points = [] }: Correction, t: number, duree: number, boucle: boolean): { os: Map<string, THREE.Quaternion>; place: THREE.Vector3 } {
  const autour = voisins(points, t, duree, boucle)
  const os = new Map<string, THREE.Quaternion>()
  const place = new THREE.Vector3()
  const noms = new Set(autour.flatMap(([p]) => Object.keys(p.os)))
  for (const [p, part] of autour) if (p.place) place.addScaledVector(new THREE.Vector3().fromArray(p.place), part)
  for (const nom of noms) {
    const [premier, second] = autour
    // Deux voisins dont les parts font 1 : on va droit de l'un à l'autre. Sinon, un seul est là et il arrive depuis rien.
    const tour =
      second && Math.abs(premier![1] + second[1] - 1) < 1e-6
        ? lireTour(premier![0].os[nom]).slerp(lireTour(second[0].os[nom]), second[1])
        : autour.reduce((total, [p, part]) => total.premultiply(new THREE.Quaternion().slerp(lireTour(p.os[nom]), part)), new THREE.Quaternion())
    os.set(nom, tour)
  }
  return { os, place }
}

/** La correction entière à cet instant : celle de toute l'animation, puis celle des points par-dessus. */
export function correctionA(correction: Correction, t: number, duree: number, boucle: boolean): { os: Map<string, THREE.Quaternion>; place: THREE.Vector3 } {
  const { os, place } = pointsA(correction, t, duree, boucle)
  const { toute } = correction
  for (const [nom, valeurs] of Object.entries(toute?.os ?? {})) {
    const tour = lireTour(valeurs)
    os.set(nom, os.get(nom)?.multiply(tour) ?? tour)
  }
  if (toute?.place) place.add(new THREE.Vector3().fromArray(toute.place))
  return { os, place }
}

/** Les os que cette correction touche. */
export function osTouches({ toute, points = [] }: Correction): Set<string> {
  return new Set([toute, ...points].flatMap((p) => Object.keys(p?.os ?? {})))
}

const deplace = ({ toute, points = [] }: Correction): boolean => [toute, ...points].some((p) => p?.place?.some((v) => v !== 0))

export interface Repos {
  quaternion: THREE.Quaternion
  position: THREE.Vector3
}

type Lecture = { evaluate(temps: number): ArrayLike<number> }
const lecteur = (piste: THREE.KeyframeTrack): Lecture => (piste as unknown as { createInterpolant(): Lecture }).createInterpolant()

/**
 * L'animation corrigée : une copie, où seules les pistes touchées sont réécrites. Un os que l'animation ne bouge pas
 * part de son repos. `repos` rend `null` pour un os que le modèle n'a pas.
 */
export function corriger(clip: THREE.AnimationClip, correction: Correction, boucle: boolean, repos: (os: string) => Repos | null): THREE.AnimationClip {
  const touches = [...osTouches(correction)].map((os) => `${os}.quaternion`)
  if (deplace(correction)) touches.push('bassin.position')
  if (!touches.length) return clip
  const { duration } = clip
  const instants = new Set<number>([0, duration])
  for (let t = PAS; t < duration; t += PAS) instants.add(t)
  for (const p of correction.points ?? []) if (p.t >= 0 && p.t <= duration) instants.add(p.t)
  for (const piste of clip.tracks) if (touches.includes(piste.name)) for (const t of piste.times) instants.add(t)
  const temps = [...instants].sort((a, b) => a - b).filter((t, i, tous) => i === 0 || t - tous[i - 1]! > 1e-4)
  const corrections = temps.map((t) => correctionA(correction, t, duration, boucle))
  const neuves = touches.flatMap((nom) => {
    const [os = '', quoi] = nom.split('.')
    const auRepos = repos(os)
    const piste = clip.tracks.find((p) => p.name === nom)
    if (!piste && !auRepos) return []
    const origine = piste ? lecteur(piste) : null
    const valeurs: number[] = []
    temps.forEach((t, i) => {
      if (quoi === 'quaternion') {
        const ici = origine ? new THREE.Quaternion().fromArray(origine.evaluate(t) as number[]) : auRepos!.quaternion.clone()
        const tour = corrections[i]!.os.get(os)
        if (tour) ici.premultiply(tour)
        valeurs.push(...ici.normalize().toArray())
      } else {
        const ici = origine ? new THREE.Vector3().fromArray(origine.evaluate(t) as number[]) : auRepos!.position.clone()
        valeurs.push(...ici.add(corrections[i]!.place).toArray())
      }
    })
    return [quoi === 'quaternion' ? new THREE.QuaternionKeyframeTrack(nom, temps, valeurs) : new THREE.VectorKeyframeTrack(nom, temps, valeurs)]
  })
  const remplacees = new Set(neuves.map((p) => p.name))
  return new THREE.AnimationClip(clip.name, duration, [...clip.tracks.filter((p) => !remplacees.has(p.name)), ...neuves])
}

/** Corrige celles des animations d'un fichier qui ont une correction. `squelette` : ce fichier, au repos. */
export function appliquer(animations: Map<string, THREE.AnimationClip>, boucles: (nom: string) => boolean, squelette: THREE.Object3D, corrections: Corrections): void {
  const repos = (os: string): Repos | null => squelette.getObjectByName(os) ?? null
  for (const [nom, correction] of Object.entries(corrections)) {
    const clip = animations.get(nom)
    if (clip) animations.set(nom, corriger(clip, correction, boucles(nom), repos))
  }
}
