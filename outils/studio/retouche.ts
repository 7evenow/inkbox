import * as THREE from 'three'
import type { Perso } from '../../src/affichage/perso'
import { borner, enRadians } from '../../src/commun/maths'
import { Bras } from './bras'
import { ecrite, type GesteEcrit, type NomDeValeur, POSES, type Pose, type Valeurs } from './poses'

/** Les retouches d'un geste : le rang de chaque pose touchée, et ses nouvelles valeurs. */
export type Retouches = ReadonlyMap<number, Valeurs>

export type Lieu = 'g' | 'd' | 'cg' | 'cd'

const TRONC = ['bassin', 'dos', 'torse'] as const
const PARTAGE = [0.42, 0.22, 0.36]
const COTES = ['G', 'D'] as const
const DEGRE = 180 / Math.PI
/** Ce qui fait bouger ses bras : tout, sauf ses pieds et sa tête. */
const PAS_LES_BRAS: readonly string[] = ['pasG', 'pasD', 'menton', 'regarde']

/** Comment son buste et sa tête tournent pour ces valeurs-là : le même calcul que `P(...)`, dans `bagarre.py`. */
function buste(pose: Pose, valeurs: Valeurs): { tronc: number[][]; tete: number[] } {
  const lire = (nom: NomDeValeur) => (valeurs[nom] ?? ecrite(pose, nom)) as number
  const [avant, gauche, tour, vire] = [lire('avant'), lire('gauche'), lire('tour'), pose.vire ?? 0]
  let angle = vire
  const [partage, hanches] = [pose.partage ?? PARTAGE, pose.hanches]
  const tours = hanches === undefined ? partage.map((part) => part * tour) : [hanches, 0.38 * (tour - hanches), 0.62 * (tour - hanches)]
  const tronc = partage.map((part, i) => {
    angle += tours[i]!
    const [s, c] = [Math.sin(enRadians(angle)), Math.cos(enRadians(angle))]
    return [part * (gauche * s + avant * c), part * (gauche * c - avant * s), tours[i]!]
  })
  tronc[0]![2]! += vire
  return { tronc, tete: [lire('menton') - 0.85 * avant, -0.8 * gauche, borner(lire('regarde') - 0.95 * tour, -88, 88)] }
}

const rampe = (x: number) => borner(x, 0, 1) ** 2 * (3 - 2 * borner(x, 0, 1))
const somme = (total: number[], valeur: readonly number[], part: number) => valeur.forEach((v, i) => (total[i]! += v * part))
const ecart = (a: readonly number[], b: readonly number[]) => a.map((v, i) => v - b[i]!)

/** Ce que les retouches changent à cet instant du geste. */
interface Change {
  readonly ou: number[]
  readonly tronc: number[][]
  readonly tete: number[]
  readonly points: Record<'g' | 'd' | 'cg' | 'cd' | 'pasG' | 'pasD', number[]>
  /** À quel point chaque coude compte, de 0 à 1. */
  readonly surs: Record<'cg' | 'cd', number>
}

/**
 * Entre deux poses, une retouche arrive et repart en douceur : elle est entière sur sa pose, et nulle sur ses voisines.
 * `position` : où ce poing ou ce coude est vraiment, sur cette pose, avant toute retouche. `libres` : les coudes qui n'ont qu'à suivre, en bougeant le moins possible.
 */
export function changements(geste: GesteEcrit, retouches: Retouches, u: number, position: (nom: Lieu, pose: Pose) => readonly number[], libres: readonly Lieu[] = []): Change | null {
  const zero = () => [0, 0, 0]
  const change: Change = { ou: zero(), tronc: TRONC.map(zero), tete: zero(), points: { g: zero(), d: zero(), cg: zero(), cd: zero(), pasG: zero(), pasD: zero() }, surs: { cg: 1, cd: 1 } }
  // Son corps part avant son poing, sauf au tout début et à la fin.
  const avance = geste.boucle || geste.releve ? 0 : (rampe(u / 0.09) * (1 - rampe((u - 0.8) / 0.2))) / geste.duree
  const part = (rang: number, moments: readonly number[], os: string): number => {
    const ici = u + (POSES.avance[os] ?? 0) * avance
    const moi = geste.poses[rang]!.u
    const avant = moments.filter((m) => m < moi).at(-1) ?? moi - 1
    const apres = moments.find((m) => m > moi) ?? moi + 1
    return ici <= moi ? rampe((ici - avant) / (moi - avant)) : 1 - rampe((ici - moi) / (apres - moi))
  }
  const toutes = geste.poses.map((pose) => pose.u)
  let rien = true
  for (const [rang, valeurs] of retouches) {
    const pose = geste.poses[rang]
    if (!pose?.valeurs) continue
    rien = false
    const [avant, apres] = [buste(pose, {}), buste(pose, valeurs)]
    TRONC.forEach((os, i) => somme(change.tronc[i]!, ecart(apres.tronc[i]!, avant.tronc[i]!), part(rang, toutes, os)))
    somme(change.tete, ecart(apres.tete, avant.tete), part(rang, toutes, 'tete'))
    if (valeurs.ou) somme(change.ou, ecart(valeurs.ou as number[], ecrite(pose, 'ou') as number[]), part(rang, toutes, 'depl'))
    for (const nom of ['pasG', 'pasD'] as const) {
      if (valeurs[nom]) somme(change.points[nom], ecart(valeurs[nom] as number[], ecrite(pose, nom) as number[]), part(rang, toutes, nom))
    }
    if (Object.keys(valeurs).every((nom) => PAS_LES_BRAS.includes(nom))) continue
    for (const nom of ['g', 'd', 'cg', 'cd'] as const) {
      const moments = geste.poses.filter((autre, i) => autre.lieux[nom] || i === rang).map((autre) => autre.u)
      const voisins = [...moments, ...(geste.passages[nom] ?? [])].sort((a, b) => a - b)
      const combien = part(rang, voisins, 'poing')
      const voulu = (valeurs[nom] as number[] | undefined) ?? pose.lieux[nom]
      if (nom.length === 2) change.surs[nom as 'cg' | 'cd'] *= 1 - combien * (!voulu ? 1 : libres.includes(nom) ? 0.85 : 0)
      if (voulu) somme(change.points[nom], ecart(voulu, position(nom, pose)), combien)
    }
  }
  return rien ? null : change
}

/**
 * Pose les retouches par-dessus une animation déjà calculée. Ce n'est qu'un aperçu, très proche : le vrai geste est recalculé depuis les sources.
 * Repère du dessin : (côté, devant, haut), en unités ; à l'image, (x, z, y), en mètres.
 */
export class Retoucheur {
  private readonly repos = new Map<string, { ici: THREE.Quaternion; monde: THREE.Quaternion }>()

  readonly bras: Readonly<Record<'G' | 'D', Bras>>

  /** À créer tant que le corps est au repos. */
  constructor(private readonly corps: Perso) {
    corps.place.updateMatrixWorld(true)
    this.bras = { G: new Bras(corps, 'G'), D: new Bras(corps, 'D') }
    for (const nom of [...TRONC, 'tete']) {
      const os = corps.os(nom)
      this.repos.set(nom, { ici: os.quaternion.clone(), monde: os.getWorldQuaternion(new THREE.Quaternion()) })
    }
  }

  ou(nom: string): THREE.Vector3 {
    return new THREE.Vector3().setFromMatrixPosition(this.corps.os(nom).matrixWorld)
  }

  appliquer({ ou, tronc, tete, points, surs }: Change): void {
    const { corps } = this
    const vers = ([cote, devant, haut]: readonly number[], signe = 1) => new THREE.Vector3(cote! * signe, haut!, devant!).multiplyScalar(POSES.echelle)
    corps.place.updateMatrixWorld(true)
    const avant = COTES.map((cote) => {
      const pied = corps.os(`pied${cote}`)
      const [poing, coude, pas] = cote === 'G' ? [points.g, points.cg, points.pasG] : [points.d, points.cd, points.pasD]
      return {
        cote,
        but: { poing: this.bras[cote].poing().add(vers(poing)), coude: this.bras[cote].coude().add(vers(coude)), sur: cote === 'G' ? surs.cg : surs.cd },
        // L'écart d'un pied se compte vers l'extérieur.
        cheville: this.ou(`pied${cote}`).add(vers(pas, cote === 'G' ? 1 : -1)),
        genou: this.ou(`mollet${cote}`),
        semelle: pied.getWorldQuaternion(new THREE.Quaternion()),
      }
    })
    corps.os('racine').position.add(vers(ou))
    TRONC.forEach((os, i) => this.tourner(os, tronc[i]!))
    this.tourner('tete', tete)
    corps.place.updateMatrixWorld(true)
    for (const { cote, but, cheville, genou, semelle } of avant) {
      this.bras[cote].viser(but)
      this.plier(`cuisse${cote}`, `mollet${cote}`, `pied${cote}`, cheville, genou)
      this.orienter(corps.os(`pied${cote}`), semelle)
    }
  }

  /** Ajoute ces trois angles à ceux d'un os, dans l'ordre où `animations.py` les compose. */
  private tourner(nom: string, [x, y, z]: readonly number[]): void {
    if (!x && !y && !z) return
    const os = this.corps.os(nom)
    const { ici, monde } = this.repos.get(nom)!
    const retour = monde.clone().invert()
    const tour = monde.clone().multiply(ici.clone().invert()).multiply(os.quaternion).multiply(retour)
    const angles = new THREE.Euler().setFromQuaternion(tour, 'YZX')
    angles.set(angles.x + enRadians(x!), angles.y + enRadians(z!), angles.z - enRadians(y!), 'YZX')
    os.quaternion.copy(ici).multiply(retour).multiply(new THREE.Quaternion().setFromEuler(angles)).multiply(monde)
  }

  /** Plie une jambe pour que son pied arrive là, le genou de ce côté-là. */
  private plier(haut: string, bas: string, bout: string, but: THREE.Vector3, genou: THREE.Vector3): void {
    const { corps } = this
    const [a, b, c] = [this.ou(haut), this.ou(bas), this.ou(bout)]
    const [l1, l2] = [a.distanceTo(b), b.distanceTo(c)]
    const droit = but.clone().sub(a)
    const loin = borner(droit.length(), Math.abs(l1 - l2) + 1e-3, (l1 + l2) * 0.9985)
    droit.normalize()
    const cote = genou.clone().sub(a).addScaledVector(droit, -genou.clone().sub(a).dot(droit))
    if (cote.lengthSq() < 1e-8) return
    cote.normalize()
    const cos = borner((l1 * l1 + loin * loin - l2 * l2) / (2 * l1 * loin), -1, 1)
    const plie = a.clone().addScaledVector(droit, l1 * cos).addScaledVector(cote, l1 * Math.sqrt(1 - cos * cos))
    this.amener(corps.os(haut), b.sub(a), plie.clone().sub(a))
    const fin = a.clone().addScaledVector(droit, loin)
    this.amener(corps.os(bas), this.ou(bout).sub(this.ou(bas)), fin.sub(plie))
  }

  /** La plus petite rotation qui amène cette direction sur l'autre. */
  private amener(os: THREE.Object3D, de: THREE.Vector3, a: THREE.Vector3): void {
    const tour = new THREE.Quaternion().setFromUnitVectors(de.normalize(), a.normalize())
    this.orienter(os, tour.multiply(os.getWorldQuaternion(new THREE.Quaternion())))
  }

  private orienter(os: THREE.Object3D, monde: THREE.Quaternion): void {
    os.quaternion.copy(os.parent!.getWorldQuaternion(new THREE.Quaternion()).invert()).multiply(monde)
    os.updateMatrixWorld(true)
  }

  /** La place d'un point de l'image, dans le repère du dessin. */
  enDessin({ x, y, z }: THREE.Vector3): number[] {
    return [x, z, y].map((v) => v / POSES.echelle)
  }
}

export const enDegres = (radians: number): number => radians * DEGRE
