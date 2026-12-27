import * as THREE from 'three'
import type { Perso } from '../perso'
import type { Repos } from '../repos'
import type { Cote } from '../mains'

/** Les os qui font la surface de son buste : ni ses bras, ni sa tête, ni ses étoffes qui volent. */
const AILLEURS = /^(bras|avantbras|main|doigts|bouts|pouce|tete|cou|cuisse|mollet|pied|bout|aile|meche|crin|arriere|cote|deltoide)/
/** Le creux de sa main, depuis le poignet : vers le bout des doigts, et vers l'intérieur. En mètres. */
const [LONG, DEDANS] = [0.1, 0.03]
/** Autour de ce qu'on mesure, les sommets plus loin que ça ne comptent pas. En mètres. */
const [TRANCHE, BANDE] = [0.07, 0.035]
/** La sangle passe sur sa poitrine de son épaule droite à sa hanche gauche : ces deux points, à sa gauche et en haut. En mètres. */
const [EPAULE, HANCHE] = [[-0.125, 1.41], [0.2, 0.94]] as const
/** Elle flotte à cette distance de ses vêtements, en mètres. */
const HORS = 0.014
/** De tout ce qui est devant, cette part est sous le sac. */
const DEPASSE = 0.8

/** Ce qui tient à un os : sa place au repos, ramenée à lui. */
export interface Attache {
  readonly os: THREE.Object3D
  readonly la: THREE.Matrix4
}

/** Un point de la sangle, au repos : ce qui le porte. */
type Point = readonly { readonly os: THREE.Object3D; readonly la: THREE.Vector3; readonly part: number }[]

const [ICI, MATRICE, ECHELLE] = [new THREE.Vector3(), new THREE.Matrix4(), new THREE.Vector3()]

/** Là où quelqu'un porte les choses : le creux de ses mains, et la surface de son buste. Mesuré une fois sur son corps au repos, avec ses vêtements. */
export class Tenue {
  private readonly repos: Repos
  /** Les sommets de son buste qui se voient, au repos. */
  private readonly buste: readonly THREE.Vector3[]
  private readonly creux: Readonly<Record<Cote, { os: THREE.Object3D; la: THREE.Vector3 }>>
  private readonly inverses = new Map<string, THREE.Matrix4>()
  /** Le tour de la sangle : du bas de sa poitrine à son épaule, puis jusqu'en bas de son dos. */
  readonly tour: { readonly devant: number; readonly points: readonly { readonly la: THREE.Vector3; readonly porte: Point }[] }

  constructor(private readonly perso: Perso) {
    this.repos = perso.moule.repos()
    this.buste = this.trouverLeBuste()
    const creuxDe = (cote: Cote) => {
      const poignet = this.repos.os(`main${cote}`)
      const la = poignet.clone().addScaledVector(ICI.copy(poignet).sub(this.repos.os(`avantbras${cote}`)).normalize(), LONG)
      la.x -= Math.sign(la.x) * DEDANS
      return { os: perso.os(`main${cote}`), la: la.applyMatrix4(this.inverse(`main${cote}`)) }
    }
    this.creux = { G: creuxDe('G'), D: creuxDe('D') }
    this.tour = this.faireLeTour()
  }

  /** Le creux de sa main, dans la ville. */
  main(cote: Cote, sortie: THREE.Vector3): THREE.Vector3 {
    const { os, la } = this.creux[cote]
    return sortie.copy(la).applyMatrix4(os.matrixWorld)
  }

  /** Jusqu'où va son corps dans cette direction, à cette hauteur : un pli ou un bout de manche qui dépasse ne compte pas. En mètres. */
  epais(haut: number, x: number, z: number): number {
    const devant = this.buste.flatMap((p) => {
      const loin = p.x * x + p.z * z
      return Math.abs(p.y - haut) < TRANCHE && Math.abs(p.x * z - p.z * x) < TRANCHE && loin > 0.05 ? [loin] : []
    }).sort((a, b) => a - b)
    return devant[Math.floor(devant.length * DEPASSE)] ?? 0.12
  }

  /** Contre son corps au repos : à cette hauteur, dans cette direction, et à cette distance de ses vêtements. L'objet regarde dehors, penché de `roulis`. */
  contre(os: string, haut: number, vers: number, hors: number, roulis = 0): Attache {
    const [x, z] = [Math.sin(vers), Math.cos(vers)]
    const loin = this.epais(haut, x, z) + hors
    return this.attacher(os, new THREE.Vector3(x * loin, haut, z * loin), vers, roulis)
  }

  attacher(os: string, ou: THREE.Vector3, cap: number, roulis = 0): Attache {
    const tourne = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, cap, roulis, 'YXZ'))
    return { os: this.perso.os(os), la: new THREE.Matrix4().compose(ou, tourne, new THREE.Vector3(1, 1, 1)).premultiply(this.inverse(os)) }
  }

  /** Où est la sangle sur lui, point par point. */
  suivreLeTour(sortie: THREE.Vector3[]): void {
    this.tour.points.forEach(({ porte }, n) => {
      const la = (sortie[n] ??= new THREE.Vector3()).set(0, 0, 0)
      for (const { os, la: point, part } of porte) la.addScaledVector(ICI.copy(point).applyMatrix4(os.matrixWorld), part)
    })
  }

  private inverse(nom: string): THREE.Matrix4 {
    let inverse = this.inverses.get(nom)
    if (!inverse) this.inverses.set(nom, (inverse = this.repos.place(nom).invert()))
    return inverse
  }

  private trouverLeBuste(): THREE.Vector3[] {
    const { pleins, moule } = this.perso
    const ailleurs = this.repos.numerosDe((nom) => AILLEURS.test(nom))
    const index = pleins.getIndex()!
    const { start, count } = pleins.drawRange
    const vus = new Set<number>()
    const fin = Math.min(index.count, start + count)
    for (let i = start; i < fin; i++) vus.add(index.getX(i))
    const total = moule.sommets.getAttribute('position').count
    return [...vus].filter((n) => n < total && this.repos.portePar(n, ailleurs) < 0.4).map((n) => this.repos.sommet(n, new THREE.Vector3()))
  }

  /** Une sangle tendue va au plus court : c'est l'enveloppe de son corps, dans le plan qui passe par son épaule et sa hanche. */
  private faireLeTour(): Tenue['tour'] {
    const [[ex, ey], [hx, hy]] = [EPAULE, HANCHE]
    const long = Math.hypot(ex - hx, ey - hy)
    const [ux, uy] = [(ex - hx) / long, (ey - hy) / long]
    const coupe = this.buste
      .filter(({ x, y }) => Math.abs((x - hx) * -uy + (y - hy) * ux) < BANDE)
      .map(({ x, y, z }): readonly [number, number] => [(x - hx) * ux + (y - hy) * uy, z])
      .filter(([u]) => u > -0.12 && u < long + 0.015)
    const bord = envelopper(coupe)
    // Elle commence en bas devant, monte sur l'épaule, et redescend dans le dos.
    const milieu = bord.reduce((somme, [, z]) => somme + z, 0) / Math.max(1, bord.length)
    const bas = bord.reduce((choix, [u], n) => (u < bord[choix]![0] ? n : choix), 0)
    const suite = [...bord.slice(bas), ...bord.slice(0, bas + 1)]
    const sens = (suite[Math.min(2, suite.length - 1)]?.[1] ?? 0) >= milieu ? suite : [...suite].reverse()
    const reguliers = repartir(sens, 26)
    const haut = reguliers.reduce((choix, [u], n) => (u > reguliers[choix]![0] ? n : choix), 0)
    return {
      devant: haut,
      points: reguliers.map(([u, z], n) => {
        const [[au, az], [bu, bz]] = [reguliers[Math.max(0, n - 1)]!, reguliers[Math.min(reguliers.length - 1, n + 1)]!]
        const pente = Math.hypot(bu - au, bz - az) || 1
        // Vers le dehors, dans le plan de la sangle.
        const [nu, nz] = [((bz - az) / pente) * -1, (bu - au) / pente]
        const [pu, pz] = [u + nu * HORS, z + nz * HORS]
        const la = new THREE.Vector3(hx + ux * pu, hy + uy * pu, pz)
        return { la, porte: this.porter(la) }
      }),
    }
  }

  /** Selon sa hauteur, un point suit son bassin, son dos, son torse, et un peu son épaule. */
  private porter(la: THREE.Vector3): Point {
    const [dos, torse, epaule] = [this.repos.os('dos').y, this.repos.os('torse').y, this.repos.os('brasD').y]
    const entre = (a: number, b: number) => THREE.MathUtils.smoothstep(la.y, a, b)
    const [versLeDos, versLeTorse] = [entre(dos - 0.06, dos + 0.06), entre(torse - 0.06, torse + 0.06)]
    const surLEpaule = 0.35 * entre(epaule - 0.12, epaule + 0.06) * THREE.MathUtils.smoothstep(-la.x, 0.02, 0.12)
    const parts = { bassin: 1 - versLeDos, dos: versLeDos * (1 - versLeTorse), torse: versLeTorse * versLeDos * (1 - surLEpaule), epauleD: versLeTorse * versLeDos * surLEpaule }
    return Object.entries(parts).flatMap(([nom, part]) => (part > 0.001 ? [{ os: this.perso.os(nom), la: la.clone().applyMatrix4(this.inverse(nom)), part }] : []))
  }
}

/** Où est cet objet dans la ville, en suivant l'os qui le porte. */
export function suivre({ os, la }: Attache, ou: THREE.Vector3, tourne: THREE.Quaternion): void {
  MATRICE.multiplyMatrices(os.matrixWorld, la).decompose(ou, tourne, ECHELLE)
}

/** Le tour d'un nuage de points, dans l'ordre. */
export function envelopper(points: readonly (readonly [number, number])[]): (readonly [number, number])[] {
  const tries = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const moitie = (suite: readonly (readonly [number, number])[]) => {
    const pile: (readonly [number, number])[] = []
    for (const p of suite) {
      while (pile.length > 1) {
        const [a, b] = [pile.at(-2)!, pile.at(-1)!]
        if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break
        pile.pop()
      }
      pile.push(p)
    }
    return pile.slice(0, -1)
  }
  return [...moitie(tries), ...moitie(tries.reverse())]
}

/** La même ligne, en autant de points, tous à la même distance. */
function repartir(ligne: readonly (readonly [number, number])[], nombre: number): (readonly [number, number])[] {
  const longs = ligne.map((_, n) => (n ? Math.hypot(ligne[n]![0] - ligne[n - 1]![0], ligne[n]![1] - ligne[n - 1]![1]) : 0))
  const total = longs.reduce((a, b) => a + b, 0)
  let [n, fait] = [1, 0]
  return Array.from({ length: nombre }, (_, i) => {
    const but = (total * i) / (nombre - 1)
    while (n < ligne.length - 1 && fait + longs[n]! < but) fait += longs[n++]!
    const t = longs[n]! > 0 ? Math.min(1, (but - fait) / longs[n]!) : 0
    const [a, b] = [ligne[n - 1]!, ligne[n]!]
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] as const
  })
}
