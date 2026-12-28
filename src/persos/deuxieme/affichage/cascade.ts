import { Euler, Quaternion, Vector3 } from 'three'
import { Souplesse } from './souplesse'
import type { Perso } from '../../../affichage/perso'
import { enRadians, melanger } from '../../../commun/maths'

// Coordonnées en mètres dans le repère du bassin, face à +Z.
// Les chevilles sont au contraire mesurées depuis le sol sous le personnage.
type Point = readonly [number, number, number]
type Pose = readonly [hauteur: number, inclinaison: number, torsion: number, gauche: Point, droite: Point, piedG: Point, piedD: Point]
const g: Point = [0.19, 0.13, 0.24]
const d: Point = [-0.19, 0.13, -0.22]
const poingG: Point = [0.12, 0.62, 0.36]
const poingD: Point = [-0.14, 0.61, 0.29]

const poses = {
  garde: [0.66, 12, -24, poingG, poingD, g, d],
  inspire: [0.71, 5, -12, [0.23, 0.42, 0.31], [-0.19, 0.47, 0.18], g, d],
  arme: [0.55, 24, -57, [0.1, 0.52, 0.61], [-0.38, 0.34, -0.24], g, [-0.2, 0.17, -0.34]],
  direct: [0.63, 24, 53, [0.28, 0.35, 0.06], [0, 0.54, 0.92], g, [-0.14, 0.25, -0.34]],
  revers: [0.65, 16, -45, [-0.13, 0.6, 0.77], poingD, g, d],
  bloque: [0.55, 22, -9, [-0.05, 0.72, 0.44], [0.06, 0.72, 0.42], [0.22, 0.13, 0.35], d],
  evite: [0.39, 49, 32, [0.28, 0.17, 0.29], [-0.12, 0.45, 0.52], g, [-0.26, 0.14, -0.43]],
  plie: [0.53, 49, -10, [0.09, 0.09, 0.32], [-0.13, 0.14, 0.38], g, d],
  recul: [0.66, -22, 38, [0.42, 0.28, 0.21], [-0.51, 0.43, 0.05], g, d],
  pret: [0.42, 42, -40, [0.16, 0.31, 0.56], [-0.3, -0.22, 0.15], [0.19, 0.13, 0.34], [-0.18, 0.14, -0.47]],
  monte: [0.76, -6, 32, [0.26, 0.24, -0.19], [-0.06, 0.92, 0.35], [0.13, 0.29, 0.22], [-0.11, 0.22, -0.27]],
  fusee: [0.7, 53, 0, [0.39, 0.02, -0.27], [-0.39, 0.02, -0.27], [0.16, 0.6, 0.19], [-0.16, 0.4, -0.54]],
  ailes: [0.7, 13, 5, [0.71, 0.46, 0.07], [-0.71, 0.46, 0.07], [0.23, 0.13, 0.05], [-0.16, 0.45, -0.34]],
  groupe: [0.68, 34, 3, [0.25, 0.06, 0.29], [-0.23, 0.04, 0.31], [0.18, 0.62, 0.18], [-0.2, 0.58, 0.18]],
  talon: [0.73, -22, 36, poingG, [-0.42, 0.27, -0.3], [0.21, 0.23, -0.2], [0, 0.96, 0.62]],
  charge: [0.55, 9, -18, [0.38, 0.36, -0.19], [-0.4, 0.39, -0.22], g, [-0.18, 0.14, -0.4]],
  canon: [0.6, 31, 0, [0.12, 0.53, 0.8], [-0.12, 0.53, 0.8], [0.2, 0.14, 0.34], [-0.21, 0.19, -0.36]],
  marteau: [0.71, -15, 0, [0.09, 0.97, -0.06], [-0.09, 0.97, -0.06], g, d],
  frappe: [0.44, 68, 0, [0.11, -0.31, 0.59], [-0.11, -0.31, 0.59], [0.25, 0.14, 0.26], [-0.21, 0.14, -0.42]],
  tombe: [0.72, -4, 3, [0.48, 0.13, 0.04], [-0.43, 0.19, 0.04], [0.18, 0.12, 0.02], [-0.16, 0.1, 0.08]],
} satisfies Record<string, Pose>

// Temps, pose, avance, altitude, lacet, salto et déport latéral.
type Cle = readonly [number, keyof typeof poses, number, number?, number?, number?, number?]
const elle: Cle[] = [
  [0, 'inspire', -2.7],
  [0.85, 'garde', -2.6],
  [1.32, 'bloque', -2.6],
  [1.51, 'bloque', -2.85],
  [1.76, 'evite', -2.66],
  [2.03, 'arme', -2.46],
  [2.18, 'direct', -2.28],
  [2.34, 'garde', -2.18],
  [2.49, 'revers', -2],
  [2.74, 'pret', -1.92],
  [3.03, 'monte', -1.64, 0.23],
  [3.32, 'pret', -1.54],
  [3.55, 'fusee', -1.42, 0.2],
  [3.96, 'ailes', 0, 2.77, 85, 0, -1.34],
  [4.23, 'groupe', 1.5, 3.54, 177, 20, -0.2],
  [4.43, 'talon', 1.18, 3.04, 180, 4],
  [4.66, 'groupe', 1.3, 3.52, 230, 102],
  [4.94, 'groupe', 0.62, 3.18, 316, 262, 0.65],
  [5.26, 'marteau', -0.8, 2.31, 360, 360],
  [5.53, 'frappe', -0.92, 0, 360, 360],
  [5.91, 'frappe', -0.99, 0, 360, 360],
  [6.45, 'garde', -1.06, 0, 360, 360],
  [6.92, 'evite', -1.23],
  [7.28, 'recul', -1.5, 0.14],
  [7.68, 'groupe', -3.68, 0.64, 0, -160],
  [8.04, 'frappe', -4.25, 0, 0, -360],
  [8.45, 'pret', -4.28],
  [8.66, 'fusee', -4.09, 0.22],
  [8.98, 'arme', -1.7, 0.13],
  [9.13, 'direct', -1.25, 0.11],
  [9.37, 'talon', -0.76, 0.38, 22],
  [9.7, 'charge', -0.45],
  [10.26, 'charge', -0.68],
  [10.48, 'canon', -0.19],
  [10.86, 'recul', -1.29],
  [11.4, 'garde', -1.45],
  [12.4, 'inspire', -1.45],
]
const lui: Cle[] = [
  [0, 'garde', 0],
  [0.93, 'arme', -0.3],
  [1.32, 'direct', -1.63],
  [1.62, 'garde', -1.69],
  [1.76, 'revers', -1.74],
  [2.06, 'garde', -1.5],
  [2.18, 'plie', -1.37],
  [2.49, 'recul', -1.14],
  [2.88, 'garde', -0.87],
  [3.03, 'recul', -0.95],
  [3.48, 'ailes', -0.35, 2.25, 0, -39],
  [3.94, 'groupe', 0.06, 3.33, 30, -121],
  [4.19, 'groupe', 0.2, 3.28, 94, -230],
  [4.43, 'plie', 0.27, 3.07, 156, -340],
  [4.95, 'ailes', -0.06, 1.3, 80, -393],
  [5.21, 'tombe', -0.16, 0.1, 0, -450],
  [5.53, 'tombe', -0.19, 0.1, 0, -450],
  [5.76, 'plie', 0.35, 0.58, 0, -412],
  [6.14, 'groupe', 0.84, 0.05, 0, -360],
  [6.48, 'arme', 0.84],
  [6.92, 'direct', -0.31],
  [7.11, 'pret', -0.41],
  [7.28, 'monte', -0.71, 0.12],
  [7.96, 'garde', -0.69],
  [8.68, 'arme', -0.54],
  [9.13, 'plie', -0.33],
  [9.37, 'recul', 0.12, 0.22],
  [9.84, 'groupe', 0.72],
  [10.4, 'bloque', 0.78],
  [10.48, 'recul', 0.74],
  [10.94, 'ailes', 2.2, 3.1, 150, -150],
  [11.37, 'groupe', 4, 5.9, 310, -347],
  [11.85, 'ailes', 4.8, 3.9, 380, -428],
  [12.32, 'tombe', 5.38, 0.1, 360, -450],
  [12.4, 'tombe', 5.38, 0.1, 360, -450],
]

const axe = new Vector3(0, 1, 0)
const rotation = (x: number, y: number) => new Quaternion().setFromEuler(new Euler(enRadians(x), enRadians(y), 0, 'YXZ'))

/** Cinématique inverse à deux segments. Le coude ou le genou se plie dans le plan donné par le pôle. */
function membre(corps: Perso, noms: string[], cible: Vector3, pole: Vector3) {
  const a = corps.os(noms[0]!),
    b = corps.os(noms[1]!),
    c = corps.os(noms[2]!)
  const origine = a.getWorldPosition(new Vector3())
  const u = b.position.length(),
    v = c.position.length()
  const direction = cible.sub(origine)
  const distance = Math.max(Math.abs(u - v) + 0.001, Math.min(u + v - 0.001, direction.length()))
  direction.normalize()
  const long = (distance * distance + u * u - v * v) / (2 * distance)
  const vers = pole
    .addScaledVector(direction, -pole.dot(direction))
    .normalize()
    .multiplyScalar(Math.sqrt(Math.max(0, u * u - long * long)))
  vers.addScaledVector(direction, long)
  for (const [os, but] of [
    [a, vers],
    [b, direction.multiplyScalar(distance).sub(vers)],
  ] as const) {
    const local = os.parent!.getWorldQuaternion(new Quaternion()).invert()
    const avant = axe.clone().applyQuaternion(os.quaternion)
    os.quaternion.premultiply(new Quaternion().setFromUnitVectors(avant, but.applyQuaternion(local).normalize()))
  }
}

export class Cascade {
  private readonly repos
  private readonly os
  private readonly origine
  private readonly souplesse

  constructor(
    private readonly corps: Perso,
    private readonly adverse: boolean,
  ) {
    this.repos = corps.moule.tirer().modele
    this.origine = corps.place.clone(false)
    this.os = corps.modele.getObjectsByProperty('isBone', true).map((os) => ({
      os,
      repos: this.repos.getObjectByName(os.name)!,
      avant: os.clone(false),
    }))
    this.reprendre('repos')
    corps.place.updateMatrixWorld(true)
    this.souplesse = adverse ? null : new Souplesse(corps)
  }

  private reprendre(etat: 'repos' | 'avant'): void {
    for (const piece of this.os) {
      const base = piece[etat]
      piece.os.quaternion.copy(base.quaternion)
      piece.os.position.copy(base.position)
      piece.os.scale.copy(base.scale)
    }
  }

  liberer(): void {
    this.reprendre('avant')
    this.corps.place.position.copy(this.origine.position)
    this.corps.place.quaternion.copy(this.origine.quaternion)
    this.corps.place.updateMatrixWorld(true)
  }

  poser(t: number, x: number, z: number, dt: number) {
    const { corps, adverse } = this
    const suite = adverse ? lui : elle
    const i = suite.findIndex((c) => c[0] > t)
    const b = suite[i < 0 ? suite.length - 1 : i]!
    const a = suite[i < 0 ? suite.length - 2 : Math.max(0, i - 1)]!
    const u = Math.min(1, (t - a[0]) / (b[0] - a[0] || 1))
    const part = u * u * (3 - 2 * u)
    const m = (a: number, b: number) => melanger(a, b, part)
    const A: Pose = poses[a[1]],
      B: Pose = poses[b[1]]
    const h = m(A[0], B[0])
    const tourner = (j: 4 | 5) => {
      const debut = a[j] ?? 0
      const delta = (b[j] ?? 0) - debut
      return debut + (delta - 360 * Math.round(delta / 360)) * part
    }
    const cap = tourner(4) + (adverse ? 180 : 0)
    // Dérouler les tours complets sans faire tourner le corps en sens inverse au plan suivant.
    const angle = tourner(5)
    // En vol, conserver la vitesse entre les clés successives, sauf au sommet et sur les impacts.
    const trajet = (j: 2 | 3 | 6) => {
      const pente = (a: Cle, b: Cle) => ((b[j] ?? 0) - (a[j] ?? 0)) / (b[0] - a[0])
      const raccord = (v: number, w: number) => (v * w > 0 ? (2 * v * w) / (v + w) : 0)
      const vitesse = pente(a, b)
      const entree = i > 1 ? raccord(pente(suite[i - 2]!, a), vitesse) : 0
      const sortie = i > 0 && suite[i + 1] ? raccord(vitesse, pente(b, suite[i + 1]!)) : 0
      return m(a[j] ?? 0, b[j] ?? 0) + u * (1 - u) * (b[0] - a[0]) * ((1 - u) * entree - u * sortie)
    }
    const sol = new Vector3(x + trajet(6), trajet(3), z + trajet(2))
    const centre = sol.clone().add(new Vector3(0, h, 0))
    this.reprendre('repos')
    const base = rotation(angle, cap)
    corps.place.quaternion.copy(base)
    corps.place.position.copy(centre).add(new Vector3(0, -h, 0).applyQuaternion(base))
    const bassin = corps.os('bassin')
    bassin.position.y = h
    const torsion = m(A[2], B[2]),
      penche = m(A[1], B[1])
    bassin.quaternion.premultiply(rotation(penche * 0.22, torsion * 0.35))
    corps.os('dos').quaternion.premultiply(rotation(penche * 0.44, torsion * 0.36))
    corps.os('torse').quaternion.premultiply(rotation(penche * 0.34, torsion * 0.29))
    corps.os('tete').quaternion.premultiply(rotation(-penche * 0.58, -torsion * 0.63))
    for (const [c, s] of [
      ['G', 1],
      ['D', -1],
    ] as const) {
      const point = (i: 3 | 4 | 5 | 6) => new Vector3(...A[i]).lerp(new Vector3(...B[i]), part).applyQuaternion(base)
      membre(corps, ['bras' + c, 'avantbras' + c, 'main' + c], point(s === 1 ? 3 : 4).add(centre), new Vector3(s * 0.6, -1, -0.55).applyQuaternion(base))
      const pied = corps.os('pied' + c)
      const plat = this.repos.getObjectByName('pied' + c)!.getWorldQuaternion(new Quaternion())
      membre(
        corps,
        ['cuisse' + c, 'mollet' + c, 'pied' + c],
        point(s === 1 ? 5 : 6).add(corps.place.position),
        new Vector3(s * 0.3, 0, 1).applyQuaternion(base),
      )
      pied.quaternion.copy(pied.parent!.getWorldQuaternion(new Quaternion()).invert()).multiply(base).multiply(plat)
    }
    corps.place.updateMatrixWorld(true)
    this.souplesse?.avancer(dt)
    return { x: sol.x, y: sol.y, z: sol.z, cap: enRadians(cap) }
  }
}
