import type { BufferGeometry } from 'three'
import { Ebauche } from '../affichage/decor'
import type { Matiere } from '../ville/elements'
import { type Coin, type Coque, type Dessin, decouper, former, garder, lire, lisser, percer, rond, type Sens, type Tole, toucher } from './tole'

/** Une voiture entière, ce qui suffit à son ombre, et ses feux allumés quand elle freine. */
export interface Formes {
  entiere: BufferGeometry
  ombre: BufferGeometry
  stops: BufferGeometry
}

/** La couleur de la voiture : elle ne se choisit qu'au moment où elle entre dans la rue. */
export const PEINTURE = 'peinture'
type Couleur = Matiere | typeof PEINTURE
interface Options {
  /** Elle ne fait qu'une avec la pièce d'avant, sans trait entre elles. */
  meme?: boolean
  /** Un seul côté : la pièce n'a pas de double de l'autre. */
  seule?: boolean
  /** Elle compte dans l'ombre de la voiture. */
  ombre?: boolean
}

/** Assemble une voiture pièce par pièce, posée au sol et tournée vers +z. Chaque pièce a son numéro, donc son trait à l'encre. */
export class Atelier {
  private readonly entiere = new Ebauche()
  private readonly ombre = new Ebauche()
  private readonly stops = new Ebauche()
  private numero = 0

  terminer(): Formes {
    return { entiere: this.entiere.terminer(), ombre: this.ombre.terminer(), stops: this.stops.terminer() }
  }

  poser(matiere: Couleur, tole: Tole, { meme = false, seule = false, ombre = false }: Options = {}): void {
    if (meme) this.numero--
    this.coudre(this.entiere, matiere, tole, this.numero++, seule)
    if (ombre) this.coudre(this.ombre, matiere, tole, 0, seule)
  }

  private coudre(ebauche: Ebauche, matiere: Couleur, tole: Tole, numero: number, seule: boolean): void {
    // Une matière inconnue de la palette porte le numéro -1 : `peindre` y met la couleur choisie.
    ebauche.commencer({ x: 0, y: 0, z: 0, matiere: matiere as Matiere }, numero)
    for (const cote of seule ? [1] : [1, -1]) {
      const deja = new Map<string, number>()
      for (const triangle of tole) {
        const rangs = triangle.map(({ p, n }) => {
          const cle = `${Math.round(p[0] * 2e3)} ${Math.round(p[1] * 2e3)} ${Math.round(p[2] * 2e3)} ${Math.round(n[0] * 50)} ${Math.round(n[1] * 50)} ${Math.round(n[2] * 50)}`
          let rang = deja.get(cle)
          if (rang === undefined) deja.set(cle, (rang = ebauche.sommet([p[0] * cote, p[1], p[2]], [n[0] * cote, n[1], n[2]], p[2], p[1] + p[0])))
          return rang
        }) as [number, number, number]
        if (new Set(rangs).size < 3) continue
        if (cote > 0) ebauche.triangle(...rangs)
        else ebauche.triangle(rangs[0], rangs[2], rangs[1])
      }
    }
  }

  /** La caisse percée pour ses roues, l'habitacle, et les roues dans leurs creux. Renvoie de quoi y poser le reste. */
  chassis({ caisse, cabine, roues, jante, jeu = 0.045, dehors = 0 }: Chassis): { corps: Tole; pleine: Tole; toit: Tole; face: Tole; dos: Tole } {
    const pleine = former(caisse)
    const y = jante.rayon + 0.012
    const corps = roues.reduce((reste, z) => percer(reste, 'cote', rond(z, y, jante.rayon + jeu, jante.rayon + jeu, 24)), pleine)
    const toit = cabine ? former(cabine) : []
    this.poser(PEINTURE, corps, { ombre: true })
    if (cabine) this.poser(PEINTURE, toit, { ombre: true })
    for (const z of roues) {
      this.passage(pleine, z, y, jante.rayon + jeu)
      const bord = toucher(pleine, 'cote', [z, y + jante.rayon * 0.9])
      this.roue((bord?.[0] ?? 0.85) - 0.012 + dehors, z, jante)
    }
    const [avant, arriere] = [lire(caisse.avant, 0.4), lire(caisse.arriere, 0.4)]
    return { corps, pleine, toit, face: garder(corps, avant - 0.42, avant + 1), dos: garder(corps, arriere - 1, arriere + 0.3) }
  }

  /** Une pièce qui épouse la tôle, découpée selon ce dessin. */
  panneau(matiere: Couleur, tole: Tole, sens: Sens, dessin: Dessin, hors = 0.008, meme = false): void {
    this.poser(matiere, decouper(tole, sens, dessin, hors), { meme })
  }

  /** Un feu rouge : éteint sur la voiture, et allumé dans une forme à part, montrée quand elle freine. */
  feu(tole: Tole, dessin: Dessin, hors = 0.016): void {
    this.panneau('rougeAuto', tole, 'arriere', dessin, hors)
    this.coudre(this.stops, 'neonRouge', decouper(tole, 'arriere', dessin, hors + 0.006), 0, false)
  }

  /** Un galet : une boule, plus ou moins carrée selon `carre`, de 1 à 0.3. */
  galet(matiere: Couleur, [x, y, z]: Coin, [rx, ry, rz]: Coin, carre = 0.6, options?: Options): void {
    const [TOURS, ETAGES] = [12, 8]
    const plier = (v: number) => Math.sign(v) * Math.abs(v) ** carre
    const point = (j: number, i: number): Coin => {
      const [h, a] = [(j / ETAGES) * Math.PI, (i / TOURS) * 2 * Math.PI]
      const autour = plier(Math.sin(h))
      return [x + rx * autour * plier(Math.sin(a)), y + ry * plier(Math.cos(h)), z + rz * autour * plier(Math.cos(a))]
    }
    const faces: [Coin, Coin, Coin][] = []
    for (let j = 0; j < ETAGES; j++) for (let i = 0; i < TOURS; i++) faces.push([point(j, i), point(j + 1, i), point(j + 1, i + 1)], [point(j, i), point(j + 1, i + 1), point(j, i + 1)])
    this.poser(matiere, lisser(faces, 50), { ombre: true, ...options })
  }

  /** Un bout de tube tourné vers l'arrière : un pot d'échappement. */
  pot([x, y, z]: Coin, rayon: number, options: Options = { seule: true }): void {
    const bord = Array.from({ length: 13 }, (_, i): [number, number] => [x + Math.sin((i / 12) * 2 * Math.PI) * rayon, y + Math.cos((i / 12) * 2 * Math.PI) * rayon])
    const tour = bord.slice(1).flatMap((b, i): [Coin, Coin, Coin][] => {
      const a = bord[i]!
      return [[[...a, z], [...b, z], [...b, z + 0.2]], [[...a, z], [...b, z + 0.2], [...a, z + 0.2]]]
    })
    const fond = bord.slice(1).map((b, i): [Coin, Coin, Coin] => [[x, y, z + 0.02], [...b, z + 0.001], [...bord[i]!, z + 0.001]])
    this.poser('grisAuto', lisser(tour.map((trois) => orienter(trois, [x, y, z + 0.1], -1)), 50), options)
    this.poser('encre', lisser(fond.map((trois) => orienter(trois, [x, y, -9])), 50), options)
  }

  bloc(matiere: Couleur, [x, y, z]: Coin, [l, h, p]: Coin, options?: Options): void {
    const [a, b, c] = [l / 2, h / 2, p / 2]
    const coin = (i: number, j: number, k: number): Coin => [x + i * a, y + j * b, z + k * c]
    const carres: [Coin, Coin, Coin, Coin][] = [
      [coin(-1, -1, 1), coin(1, -1, 1), coin(1, 1, 1), coin(-1, 1, 1)],
      [coin(1, -1, -1), coin(-1, -1, -1), coin(-1, 1, -1), coin(1, 1, -1)],
      [coin(1, -1, 1), coin(1, -1, -1), coin(1, 1, -1), coin(1, 1, 1)],
      [coin(-1, -1, -1), coin(-1, -1, 1), coin(-1, 1, 1), coin(-1, 1, -1)],
      [coin(-1, 1, 1), coin(1, 1, 1), coin(1, 1, -1), coin(-1, 1, -1)],
      [coin(-1, -1, -1), coin(1, -1, -1), coin(1, -1, 1), coin(-1, -1, 1)],
    ]
    this.poser(matiere, lisser(carres.flatMap(([p, q, r, s]) => [[p, q, r], [p, r, s]] as [Coin, Coin, Coin][]), 20), { ombre: true, ...options })
  }

  /** Une lame qui suit un chemin, du milieu vers la gauche : un aileron. À chaque point, sa profondeur et son épaisseur. */
  lame(matiere: Couleur, chemin: readonly { p: Coin; profonde: number; epaisse: number }[], meme = false): void {
    const PROFIL = [[-0.5, 0], [-0.3, 0.5], [0.15, 0.5], [0.5, 0.12], [0.5, -0.12], [0.1, -0.5], [-0.3, -0.4]] as const
    const anneaux = chemin.map(({ p, profonde, epaisse }, i) => {
      const [a, b] = [chemin[Math.max(0, i - 1)]!.p, chemin[Math.min(chemin.length - 1, i + 1)]!.p]
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
      const [dx, dy] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long]
      return PROFIL.map(([le, au]): Coin => [Math.max(0, p[0] - dy * au * epaisse), p[1] + dx * au * epaisse, p[2] + le * profonde])
    })
    const faces: [Coin, Coin, Coin][] = []
    const n = PROFIL.length
    for (let i = 0; i + 1 < anneaux.length; i++) {
      for (let k = 0; k < n; k++) {
        const [a, b, c, d] = [anneaux[i]![k]!, anneaux[i]![(k + 1) % n]!, anneaux[i + 1]![(k + 1) % n]!, anneaux[i + 1]![k]!]
        faces.push([a, b, c], [a, c, d])
      }
    }
    const bout = anneaux.at(-1)!
    for (let k = 1; k + 1 < n; k++) faces.push([bout[0]!, bout[k]!, bout[k + 1]!])
    this.poser(matiere, lisser(faces, 40), { meme, ombre: true })
  }

  /** Le creux où tourne la roue : ses parois sombres, depuis le trou percé dans l'aile. */
  passage(tole: Tole, z: number, y: number, rayon: number, fond = 0.3): void {
    const faces: [Coin, Coin, Coin][] = []
    const points = rond(z, y, rayon, rayon, 28).map((la): [Coin, Coin] | null => {
      const dehors = toucher(tole, 'cote', la)
      return dehors && [dehors, [Math.max(0.2, dehors[0] - fond), la[1], la[0]]]
    })
    points.forEach((un, i) => {
      const deux = points[(i + 1) % points.length]
      if (!un || !deux) return
      faces.push([un[0], deux[0], deux[1]], [un[0], deux[1], un[1]])
      faces.push([un[1], deux[1], [un[1][0], y, z]])
    })
    // On les voit de dehors, vers le dedans du cercle.
    this.poser('encre', lisser(faces.map(([a, b, c]) => orienter([a, b, c], [0.9, y, z])), 30))
  }

  /** Une roue à sa place : `x`, sa face. Ses branches vont du moyeu à la jante. */
  roue(x: number, z: number, { rayon, large = 0.22, jante = 0.72, branches = 5, epaisse = 0.05, matiere = 'beton' as Matiere }: Jante): void {
    const disque = (r: number, au: number, bombe = 0): [Coin, Coin, Coin][] => cercle(r, rayon, z).map(([a, b]) => [[au + bombe, rayon, z], [au, ...b], [au, ...a]])
    const bande = (r1: number, x1: number, r2: number, x2: number): [Coin, Coin, Coin][] => {
      const [un, deux] = [cercle(r1, rayon, z), cercle(r2, rayon, z)]
      return un.flatMap(([a, b], i) => {
        const [c, d] = deux[i]!
        return [[[x1, ...a], [x2, ...d], [x2, ...c]], [[x1, ...a], [x1, ...b], [x2, ...d]]] as [Coin, Coin, Coin][]
      })
    }
    const creux = x - 0.05
    const r = rayon * jante
    // Le pneu : sa bande de roulement, son épaule, son flanc, puis le fond de la jante.
    this.poser('encre', lisser([...bande(rayon, x - large, rayon, x - 0.03), ...bande(rayon, x - 0.03, rayon - 0.025, x), ...bande(rayon - 0.025, x, r, x), ...bande(r, x, r, creux), ...disque(r, creux)], 35), { ombre: true })
    this.poser(matiere, lisser([...bande(r, x + 0.004, r * 0.9, x + 0.004), ...bande(r * 0.9, x + 0.004, r * 0.88, creux)], 35))
    const rayons: [Coin, Coin, Coin][] = [...disque(r * 0.24, x - 0.002, 0.012)]
    for (let i = 0; i < branches; i++) {
      const a = (i / branches) * 2 * Math.PI
      const [s, c] = [Math.sin(a), Math.cos(a)]
      const ou = (long: number, travers: number, au: number): Coin => [au, rayon + c * long - s * travers, z + s * long + c * travers]
      const [p, q, t, u] = [ou(r * 0.12, -epaisse * 0.6, x - 0.006), ou(r * 0.12, epaisse * 0.6, x - 0.006), ou(r * 0.93, epaisse * 0.42, x - 0.004), ou(r * 0.93, -epaisse * 0.42, x - 0.004)]
      rayons.push([p, u, t], [p, t, q])
      for (const [e, f] of [[p, u], [t, q]] as const) rayons.push([e, [creux, e[1], e[2]], f], [f, [creux, e[1], e[2]], [creux, f[1], f[2]]])
    }
    this.poser(matiere, lisser(rayons, 20), { meme: true })
  }
}

export interface Chassis {
  caisse: Coque
  cabine?: Coque
  roues: readonly number[]
  jante: Jante
  /** L'espace entre le pneu et l'aile, et de combien les roues dépassent. */
  jeu?: number
  dehors?: number
}

export interface Jante {
  rayon: number
  large?: number
  /** La part de la roue que prend la jante, son nombre de branches, et leur largeur. */
  jante?: number
  branches?: number
  epaisse?: number
  matiere?: Matiere
}

type Bord = [[number, number], [number, number]]
const cercle = (r: number, y: number, z: number, pas = 24): Bord[] => {
  const point = (i: number): [number, number] => [y + Math.cos((i / pas) * 2 * Math.PI) * r, z + Math.sin((i / pas) * 2 * Math.PI) * r]
  return Array.from({ length: pas }, (_, i) => [point(i), point(i + 1)])
}

/** Tourne un triangle vers ce point, ou à l'opposé. */
function orienter([a, b, c]: [Coin, Coin, Coin], [x, y, z]: Coin, sens = 1): [Coin, Coin, Coin] {
  const [u, v] = [[b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]] as [Coin, Coin]
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]] as const
  return sens * (n[0] * (x - a[0]) + n[1] * (y - a[1]) + n[2] * (z - a[2])) >= 0 ? [a, b, c] : [a, c, b]
}
