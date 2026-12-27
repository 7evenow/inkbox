import * as THREE from 'three'
import type { Perso } from '../../src/affichage/perso'
import { borner, enRadians } from '../../src/commun/maths'
import { POSES } from './poses'

/** Un bras : comment il tourne à l'épaule (devant, écart, vers l'intérieur), et combien son coude plie, en degrés. */
type Bras4 = readonly [number, number, number, number]
/** Où son poing et son coude doivent aller, et à quel point ce coude compte, de 0 à 1. */
export interface But {
  readonly poing: THREE.Vector3
  readonly coude: THREE.Vector3
  readonly sur: number
}

const OS = ['torse', 'epaule', 'bras', 'avantbras', 'main'] as const
type Os = (typeof OS)[number]
/** Ce qu'un bras peut faire : de quoi rester près de `sources-perso/articulations.py`, qui a les vraies limites. */
const BORNES = [
  [-200, 90],
  [-60, 115],
  [-80, 110],
  [0, 148],
] as const
const BAS = new THREE.Vector3(0, -1, 0)
const DEGRE = 180 / Math.PI

/**
 * Cherche comment tourner un bras pour que son poing et son coude soient là : comme `tendre.py`, à partir du bras qu'on voit.
 * Le repère du dessin y est (côté, arrière, haut) ; ici, (côté, haut, devant).
 */
export class Bras {
  private readonly signe: number
  private readonly repos = {} as Record<Os, { tour: THREE.Quaternion; place: THREE.Vector3 }>
  private readonly a: THREE.Quaternion
  private readonly b: THREE.Quaternion
  /** Du poignet au poing, au repos. */
  private readonly bout: THREE.Vector3

  /** À créer tant que le corps est au repos. */
  constructor(
    private readonly corps: Perso,
    private readonly cote: 'G' | 'D',
  ) {
    this.signe = cote === 'G' ? 1 : -1
    for (const nom of OS) this.repos[nom] = { tour: this.os(nom).getWorldQuaternion(new THREE.Quaternion()), place: this.ou(nom) }
    const vers = (de: Os, a: Os) => new THREE.Quaternion().setFromUnitVectors(this.long(de, a).normalize(), BAS)
    this.a = vers('bras', 'avantbras')
    this.b = vers('avantbras', 'main')
    const [cotes = 0, devant = 0, haut = 0] = POSES.poing[cote] ?? []
    this.bout = new THREE.Vector3(cotes, haut, devant).multiplyScalar(POSES.echelle)
  }

  /** Où est son poing, à cet instant. */
  poing(): THREE.Vector3 {
    return this.bout.clone().applyQuaternion(this.tour('main')).add(this.ou('main'))
  }

  coude(): THREE.Vector3 {
    return this.ou('avantbras')
  }

  viser({ poing, coude, sur }: But): void {
    const depart = this.lire()
    const cadre = this.cadre(depart)
    const ici = (r: Bras4) => this.calculer(r, cadre)
    const unite = 30 * POSES.echelle
    const ecart = (r: Bras4): number[] => {
      const la = ici(r)
      const [p, c] = [la.poing.sub(poing).divideScalar(unite), la.coude.sub(coude).multiplyScalar((0.4 * sur) / unite)]
      return [p.x, p.y, p.z, c.x, c.y, c.z, ...r.map((v, i) => (v - depart[i]!) / 260)]
    }
    const { epauleT, brasT, avantT } = ici(chercher(ecart, depart))
    this.orienter('epaule', epauleT)
    this.orienter('bras', brasT)
    this.orienter('avantbras', avantT)
  }

  private os = (nom: Os) => this.corps.os(nom === 'torse' ? nom : `${nom}${this.cote}`)
  private ou = (nom: Os) => new THREE.Vector3().setFromMatrixPosition(this.os(nom).matrixWorld)
  private long = (de: Os, a: Os) => this.repos[a].place.clone().sub(this.repos[de].place)
  /** De combien cet os a tourné depuis le repos. */
  private tour = (nom: Os) => this.os(nom).getWorldQuaternion(new THREE.Quaternion()).multiply(this.repos[nom].tour.clone().invert())

  private orienter(nom: Os, tour: THREE.Quaternion): void {
    const os = this.os(nom)
    os.quaternion.copy(os.parent!.getWorldQuaternion(new THREE.Quaternion()).invert()).multiply(tour).multiply(this.repos[nom].tour)
    os.updateMatrixWorld(true)
  }

  /** Les quatre angles de son bras tel qu'il est. */
  private lire(): Bras4 {
    const { signe: s } = this
    const voulu = this.tour('torse').invert().multiply(this.tour('bras')).multiply(this.a.clone().invert())
    const coudePlie = this.tour('torse').multiply(voulu).invert().multiply(this.tour('avantbras')).multiply(this.b.clone().invert())
    const { x, y, z } = new THREE.Euler().setFromQuaternion(voulu, 'YXZ')
    const coude = -2 * Math.atan2(coudePlie.x, coudePlie.w) * DEGRE
    const autour = (angle: number) => angle - 360 * Math.round(angle / 360)
    // La même rotation s'écrit de deux façons : la bonne est celle qu'un bras peut faire.
    const facons = [
      [x * DEGRE, z * DEGRE, y * DEGRE],
      [180 - x * DEGRE, z * DEGRE + 180, y * DEGRE + 180],
      [-180 - x * DEGRE, z * DEGRE + 180, y * DEGRE + 180],
    ].map(([p, e, t]): Bras4 => [p!, autour(s * e!), autour(s * t!), autour(coude)])
    const dehors = (r: Bras4) => r.reduce((total, v, i) => total + Math.max(0, BORNES[i]![0] - v, v - BORNES[i]![1]), 0)
    return facons.reduce((mieux, r) => (dehors(r) < dehors(mieux) - 1e-3 ? r : mieux))
  }

  private voulu([devant, ecart, dedans]: Bras4): THREE.Quaternion {
    const s = this.signe
    return new THREE.Quaternion().setFromEuler(new THREE.Euler(enRadians(devant), enRadians(s * dedans), enRadians(s * ecart), 'YXZ'))
  }

  /** L'épaule accompagne le bras levé. */
  private suit(voulu: THREE.Quaternion): THREE.Quaternion {
    const s = this.signe
    const vers = BAS.clone().applyQuaternion(voulu)
    const haut = borner((Math.acos(borner(-vers.y, -1, 1)) * DEGRE - 30) / 150, 0, 1)
    vers.x += s * 0.3
    const tout = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(s * 0.55, -0.83, 0).normalize(), vers.normalize())
    return new THREE.Quaternion().slerp(tout, 0.34 * haut)
  }

  /** Ce qui ne dépend pas de son bras : son torse, et ce que le geste ajoute à son épaule, à son avant-bras et à son poignet. */
  private cadre(r: Bras4) {
    const torse = this.tour('torse')
    const epaule = torse.clone().invert().multiply(this.tour('epaule')).multiply(this.suit(this.voulu(r)).invert())
    const poignet = this.tour('avantbras').invert().multiply(this.tour('main'))
    const droit = torse.clone().multiply(this.voulu(r)).multiply(plie(r[3]))
    const vrille = droit.invert().multiply(this.tour('avantbras')).multiply(this.b.clone().invert())
    return { torse, base: this.ou('epaule'), epaule, poignet, vrille }
  }

  private calculer(r: Bras4, { torse, base, epaule, poignet, vrille }: ReturnType<Bras['cadre']>) {
    const voulu = this.voulu(r)
    const epauleT = torse.clone().multiply(epaule).multiply(this.suit(voulu))
    const sens = torse.clone().multiply(voulu)
    const brasT = sens.clone().multiply(this.a)
    const avantT = sens.multiply(plie(r[3])).multiply(vrille).multiply(this.b)
    const coude = this.long('epaule', 'bras').applyQuaternion(epauleT).add(base).add(this.long('bras', 'avantbras').applyQuaternion(brasT))
    const main = avantT.clone().multiply(poignet)
    const poing = this.long('avantbras', 'main').applyQuaternion(avantT).add(coude).add(this.bout.clone().applyQuaternion(main))
    return { epauleT, brasT, avantT, coude, poing }
  }
}

/** La charnière du coude. */
const plie = (degres: number) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -enRadians(degres))

const cout = (e: readonly number[]) => e.reduce((total, v) => total + v * v, 0)

/** Les moindres carrés, à petits pas : on part du bras d'avant, et on s'en éloigne le moins possible. */
function chercher(ecart: (r: Bras4) => number[], depart: Bras4): Bras4 {
  const tenir = (r: readonly number[]) => r.map((v, i) => borner(v, BORNES[i]![0], BORNES[i]![1])) as unknown as Bras4
  let r = tenir(depart)
  let e = ecart(r)
  let frein = 1e-3
  for (let essai = 0; essai < 30; essai++) {
    const pentes = r.map((_, i) => ecart(r.map((v, j) => (i === j ? v + 0.05 : v)) as unknown as Bras4).map((v, k) => (v - e[k]!) / 0.05))
    const pousse = pentes.map((pente) => -pente.reduce((total, v, k) => total + v * e[k]!, 0))
    // Un angle déjà à sa limite, et qu'on pousse encore dehors, ne bouge plus.
    const libres = r.flatMap((v, i) => ((v <= BORNES[i]![0] && pousse[i]! < 0) || (v >= BORNES[i]![1] && pousse[i]! > 0) ? [] : [i]))
    const carre = libres.map((i) => libres.map((j) => pentes[i]!.reduce((total, v, k) => total + v * pentes[j]![k]!, 0) * (i === j ? 1 + frein : 1)))
    const pas = resoudre(carre, libres.map((i) => pousse[i]!))
    const suivant = tenir(r.map((v, i) => v + (pas[libres.indexOf(i)] ?? 0)))
    const la = ecart(suivant)
    if (cout(la) >= cout(e)) {
      frein *= 6
      if (frein > 1e5) break
      continue
    }
    const gagne = cout(e) - cout(la)
    r = suivant
    e = la
    frein = Math.max(1e-6, frein / 6)
    if (gagne < 1e-7) break
  }
  return r
}

/** Quatre équations au plus. */
function resoudre(m: number[][], v: number[]): number[] {
  const n = v.length
  const a = m.map((ligne, i) => [...ligne, v[i]!])
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const fois = a[j]![i]! / (a[i]![i]! || 1e-12)
      for (let k = i; k <= n; k++) a[j]![k]! -= fois * a[i]![k]!
    }
  }
  const x = Array<number>(n).fill(0)
  for (let i = n - 1; i >= 0; i--) x[i] = (a[i]![n]! - x.reduce((total, w, k) => (k > i ? total + w * a[i]![k]! : total), 0)) / (a[i]![i]! || 1e-12)
  return x
}
