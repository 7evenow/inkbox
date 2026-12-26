import * as THREE from 'three'
import type { Rue } from '../../simulation/rue/rue'
import { CAISSE, HABITACLE, type Voiture } from '../../simulation/rue/voitures'
import type { Matiere } from '../../ville/elements'
import { angleCourt } from '../../commun/maths'
import { Ebauche } from '../decor'
import type { Loge } from '../loge'
import type { Phare } from '../nuit'

const PEINTURES: readonly Matiere[] = ['corail', 'jaune', 'violet', 'mur', 'verreAuto', 'briqueSombre']
/** Le numéro de leurs pièces commence loin de celui du décor : un trait les en sépare toujours. */
const NUMERO = 30_000
const [RAYON, ECARTEMENT] = [0.34, 1.36]

/** Le profil d'une voiture vu de côté : de l'arrière vers l'avant, puis en hauteur. */
type Profil = readonly (readonly [long: number, haut: number])[]
const [A, H] = [CAISSE.long / 2, CAISSE.haut]
const CORPS: Profil = [[-A, 0.34], [-A - 0.04, 0.6], [-A + 0.1, H], [A - 1.15, H], [A - 0.12, 0.76], [A, 0.6], [A - 0.02, 0.32]]
const [R, T] = [HABITACLE.recul, HABITACLE.haut]
const CABINES: readonly Profil[] = [
  // Une berline, une compacte au hayon droit, un taxi.
  [[-A + 0.5, H], [-R - 0.9, T], [-R + 0.75, T], [-R + 1.5, H]],
  [[-A + 0.12, H], [-A + 0.42, T], [-R + 0.8, T], [-R + 1.5, H]],
  [[-A + 0.5, H], [-R - 0.9, T], [-R + 0.75, T], [-R + 1.5, H]],
]

/** Une voiture à sa place : ses pièces, sa carrosserie, et ses feux qui s'allument. */
interface Dessin {
  readonly objets: readonly THREE.Object3D[]
  readonly stops: readonly THREE.Object3D[]
  allure: string
}

/** Les voitures à l'image. Elles se dessinent comme le décor. */
export class Voitures {
  private readonly dessins: Dessin[]
  /** Leurs phares éclairent la rue. */
  readonly phares: Phare[]

  constructor(loge: Loge, nombre: number) {
    const stop = carrosser(({ bloc }) => [-1, 1].forEach((cote) => bloc('neonRouge', [cote * 0.62, 0.62, -A - 0.05], [0.42, 0.16, 0.08])), NUMERO + 900)
    this.dessins = Array.from({ length: nombre }, () => ({ objets: loge.porter(null), stops: loge.porter(stop), allure: '' }))
    this.phares = Array.from({ length: nombre }, () => ({ x: 0, y: 0, z: 0, cap: 0, allume: false }))
  }

  placer({ voitures: { toutes } }: Rue, part: number): void {
    toutes.forEach((voiture, n) => {
      const dessin = this.dessins[n]!
      const ici = voiture.attente <= 0
      for (const objet of [...dessin.objets, ...dessin.stops]) objet.visible = ici
      const phare = this.phares[n]!
      phare.allume = ici
      if (!ici) return
      this.peindre(dessin, voiture, n)
      const { avant, enfonce, freine } = voiture
      const [x, z, cap] = [avant.x + (voiture.x - avant.x) * part, avant.z + (voiture.z - avant.z) * part, avant.cap + angleCourt(voiture.cap - avant.cap) * part]
      for (const objet of [...dessin.objets, ...dessin.stops]) {
        objet.position.set(x, Math.max(-0.12, enfonce), z)
        objet.rotation.set(-enfonce * 0.12, cap, 0, 'YXZ')
        objet.updateMatrixWorld()
      }
      for (const objet of dessin.stops) objet.visible = freine
      Object.assign(phare, { x: x + Math.sin(cap) * (A + 0.25), y: 0.72, z: z + Math.cos(cap) * (A + 0.25), cap })
    })
  }

  /** Une autre voiture entre : elle change de couleur et de forme, dans le noir. */
  private peindre(dessin: Dessin, { modele, couleur }: Voiture, n: number): void {
    const allure = `${modele} ${couleur}`
    if (dessin.allure === allure) return
    dessin.allure = allure
    const forme = construire(modele, modele === 2 ? 'jaune' : PEINTURES[couleur % PEINTURES.length]!, NUMERO + n * 40)
    for (const objet of dessin.objets as THREE.Mesh[]) if (objet.geometry !== forme) {
      objet.geometry.dispose()
      objet.geometry = forme
    }
  }
}

type Coin = readonly [number, number, number]
interface Atelier {
  bloc(matiere: Matiere, centre: Coin, taille: Coin): void
  profil(matiere: Matiere, points: Profil, large: number, enHaut?: number): void
  /** Une boule, étirée comme on veut. `meme` : elle ne fait qu'une avec la pièce d'avant, sans trait entre elles. */
  boule(matiere: Matiere, centre: Coin, rayons: Coin, meme?: boolean): void
  roue(x: number, z: number): void
  /** Huit pans de toile tendus, vus des deux côtés : leur sommet à cette hauteur, leur creux et leur rayon. */
  toile(matiere: Matiere, sommet: number, creux: number, rayon: number): void
}

function construire(modele: number, peinture: Matiere, numero: number): THREE.BufferGeometry {
  return carrosser(({ bloc, profil, roue }) => {
    const { large } = CAISSE
    profil(peinture, CORPS, large)
    profil('vitreAuto', CABINES[modele]!, HABITACLE.large + 0.12, HABITACLE.large - 0.16)
    const toit = CABINES[modele]!
    bloc(peinture, [0, T + 0.03, (toit[1]![0] + toit[2]![0]) / 2], [HABITACLE.large - 0.1, 0.07, toit[2]![0] - toit[1]![0] + 0.1])
    // Les montants, entre les vitres.
    for (const cote of [-1, 1]) {
      bloc(peinture, [cote * (HABITACLE.large / 2 - 0.01), (H + T) / 2, -R + 0.02], [0.09, T - H, 0.12])
      for (const z of [-ECARTEMENT, ECARTEMENT]) roue(cote * (large / 2 - 0.09), z)
      bloc('neonBlanc', [cote * 0.66, 0.63, A - 0.02], [0.4, 0.17, 0.1])
      bloc('briqueSombre', [cote * 0.62, 0.62, -A - 0.02], [0.46, 0.2, 0.06])
      bloc('encre', [cote * (large / 2 + 0.1), 0.98, 0.62], [0.2, 0.14, 0.12])
    }
    bloc('encre', [0, 0.4, A], [large - 0.14, 0.17, 0.14])
    bloc('encre', [0, 0.42, -A], [large - 0.14, 0.17, 0.14])
    bloc('mur', [0, 0.52, -A - 0.06], [0.5, 0.14, 0.04])
    if (modele === 2) bloc('neonJaune', [0, T + 0.15, -R], [0.62, 0.18, 0.24])
  }, numero)
}

/** Assemble une forme pièce par pièce, posée au sol et tournée vers +z. Chaque pièce a son numéro, donc son trait. */
export function carrosser(dessiner: (atelier: Atelier) => void, premier: number): THREE.BufferGeometry {
  const ebauche = new Ebauche()
  let numero = premier
  const commencer = (matiere: Matiere) => ebauche.commencer({ x: 0, y: 0, z: 0, matiere }, numero++)
  dessiner({
    bloc(matiere, [x, y, z], [l, h, p]) {
      commencer(matiere)
      const [a, b, c] = [l / 2, h / 2, p / 2]
      ebauche.face([x - a, y - b, z + c], [1, 0, 0], [0, 1, 0], l, h)
      ebauche.face([x + a, y - b, z - c], [-1, 0, 0], [0, 1, 0], l, h)
      ebauche.face([x + a, y - b, z + c], [0, 0, -1], [0, 1, 0], p, h)
      ebauche.face([x - a, y - b, z - c], [0, 0, 1], [0, 1, 0], p, h)
      ebauche.face([x - a, y + b, z + c], [1, 0, 0], [0, 0, -1], l, p)
      ebauche.face([x - a, y - b, z - c], [1, 0, 0], [0, 0, 1], l, p)
    },
    profil(matiere, points, large, enHaut = large) {
      commencer(matiere)
      const [bas, haut] = [Math.min(...points.map(([, y]) => y)), Math.max(...points.map(([, y]) => y))]
      const demi = (y: number) => (large + ((enHaut - large) * (y - bas)) / (haut - bas)) / 2
      const n = points.length
      for (let i = 0; i < n; i++) {
        const [[z1, y1], [z2, y2]] = [points[i]!, points[(i + 1) % n]!]
        // Les points tournent de l'arrière vers l'avant par le haut : dehors est à gauche du chemin.
        const long = Math.hypot(z2 - z1, y2 - y1) || 1
        const normale: Coin = [0, (z2 - z1) / long, -(y2 - y1) / long]
        const s = ([[-1, z1, y1], [1, z1, y1], [1, z2, y2], [-1, z2, y2]] as const).map(([c, z, y]) => ebauche.sommet([c * demi(y), y, z], normale, c * demi(y), z)) as [number, number, number, number]
        ebauche.triangle(s[0], s[2], s[1])
        ebauche.triangle(s[0], s[3], s[2])
      }
      for (const cote of [-1, 1]) {
        const s = points.map(([z, y]) => ebauche.sommet([cote * demi(y), y, z], [cote, 0, 0], z, y))
        for (let i = 1; i < n - 1; i++) {
          if (cote > 0) ebauche.triangle(s[0]!, s[i]!, s[i + 1]!)
          else ebauche.triangle(s[0]!, s[i + 1]!, s[i]!)
        }
      }
    },
    boule(matiere, [x, y, z], [rx, ry, rz], meme = false) {
      if (meme) numero--
      commencer(matiere)
      const [TOURS, ETAGES] = [12, 8]
      const grille = Array.from({ length: ETAGES + 1 }, (_, j) => {
        const haut = (j / ETAGES) * Math.PI
        return Array.from({ length: TOURS + 1 }, (_, i) => {
          const angle = (i / TOURS) * 2 * Math.PI
          const [a, b, c] = [Math.sin(haut) * Math.sin(angle), Math.cos(haut), Math.sin(haut) * Math.cos(angle)]
          const long = Math.hypot(a / rx, b / ry, c / rz)
          return ebauche.sommet([x + a * rx, y + b * ry, z + c * rz], [a / rx / long, b / ry / long, c / rz / long], a * rx, b * ry)
        })
      })
      for (let j = 0; j < ETAGES; j++) {
        for (let i = 0; i < TOURS; i++) {
          const [a, b, c, d] = [grille[j]![i]!, grille[j + 1]![i]!, grille[j + 1]![i + 1]!, grille[j]![i + 1]!]
          if (j > 0) ebauche.triangle(a, c, d)
          if (j < ETAGES - 1) ebauche.triangle(a, b, c)
        }
      }
    },
    roue(x, z) {
      const cote = Math.sign(x)
      for (const [matiere, rayon, dehors] of [['encre', RAYON, 0.14], ['beton', RAYON * 0.55, 0.16]] as const) {
        commencer(matiere)
        const tour = Array.from({ length: 17 }, (_, i) => [Math.sin((i / 16) * 2 * Math.PI) * rayon, Math.cos((i / 16) * 2 * Math.PI) * rayon] as const)
        const milieu = ebauche.sommet([x + cote * dehors, RAYON, z], [cote, 0, 0], 0, 0)
        const [face, bords] = [0, 1].map((n) => tour.map(([a, b]) => ebauche.sommet([x + cote * dehors, RAYON + b, z + a], n ? [0, b / rayon, a / rayon] : [cote, 0, 0], a, b))) as [number[], number[]]
        const fond = tour.map(([a, b]) => ebauche.sommet([x - cote * 0.1, RAYON + b, z + a], [0, b / rayon, a / rayon], a, b))
        const triangle = (a: number, b: number, c: number) => (cote > 0 ? ebauche.triangle(a, c, b) : ebauche.triangle(a, b, c))
        for (let i = 0; i < 16; i++) {
          triangle(milieu, face[i + 1]!, face[i]!)
          triangle(fond[i]!, bords[i]!, bords[i + 1]!)
          triangle(fond[i]!, bords[i + 1]!, fond[i + 1]!)
        }
      }
    },
    toile(matiere, haut, creux, rayon) {
      commencer(matiere)
      const tour = (i: number, part: number): Coin => [Math.sin((i * Math.PI) / 4) * rayon * part, haut - creux * part * part, Math.cos((i * Math.PI) / 4) * rayon * part]
      for (let i = 0; i < 8; i++) {
        for (const [dedans, dehors] of [[0, 0.55], [0.55, 1]] as const) {
          const milieu = ((i + 0.5) * Math.PI) / 4
          const pente = creux * (dedans + dehors) / rayon
          const long = Math.hypot(1, pente)
          for (const face of [1, -1]) {
            const normale: Coin = [(Math.sin(milieu) * pente * face) / long, face / long, (Math.cos(milieu) * pente * face) / long]
            const [a, b, c, d] = [tour(i, dedans), tour(i, dehors), tour(i + 1, dehors), tour(i + 1, dedans)].map((coin) => ebauche.sommet(coin, normale, coin[0], coin[2])) as [number, number, number, number]
            for (const [p, q, r] of [[a, b, c], [a, c, d]] as const) {
              if (face > 0) ebauche.triangle(p, q, r)
              else ebauche.triangle(p, r, q)
            }
          }
        }
      }
    },
  })
  return ebauche.terminer()
}
