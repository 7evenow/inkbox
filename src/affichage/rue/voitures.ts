import * as THREE from 'three'
import { angleCourt, Ressort } from '../../commun/maths'
import { type Modele, MODELES as MESURES, NOMS } from '../../simulation/rue/modeles'
import type { Rue } from '../../simulation/rue/rue'
import type { Voiture } from '../../simulation/rue/voitures'
import type { Matiere } from '../../ville/elements'
import type { Formes } from '../../voitures/atelier'
import { batir, MODELES, peindre } from '../../voitures/garage'
import { type MoteurOuvert, ouvrirLeMoteur } from '../../voitures/moteur'
import { Ebauche } from '../decor'
import type { Loge } from '../loge'
import type { Phare } from '../nuit'

/** Le numéro de leurs pièces commence loin de celui du décor : un trait les en sépare toujours. */
const NUMERO = 30_000
/** Au-delà de cette distance de la caméra, son ombre ne se voit plus assez pour la calculer. En mètres. */
const OMBRE = 26
/** Son nez plonge, ou se cabre, autour d'un essieu : il est à cette distance de son milieu, en mètres. */
const DE_L_ESSIEU = 1.35
/** Un capot crevé se lève de tant, en radians, à cette vivacité, et se referme à celle-là. */
const [LEVE, SAUTE, SE_REFERME] = [1.05, 26, 7]
const NUMERO_DU_MOTEUR = 29_900

/** Une voiture à sa place : son image, son trait, son ombre, et ses feux qui s'allument. */
interface Dessin {
  readonly objets: readonly THREE.Mesh<THREE.BufferGeometry>[]
  readonly stops: readonly THREE.Mesh<THREE.BufferGeometry>[]
  allure: string
}

/** Les voitures à l'image. Elles se dessinent comme le décor. */
export class Voitures {
  private readonly dessins: Dessin[]
  /** Chaque modèle est construit une seule fois, avant que la partie commence. */
  private readonly formes: Record<Modele, Formes>
  /** Celles qu'on a déjà croisées, par modèle et par couleur. */
  private readonly peintes = new Map<string, Pick<Formes, 'entiere' | 'stops'>>()
  /** Le moteur de celle dont le capot a sauté : son trou, son capot, et de combien il est levé, en radians. */
  private readonly trou: readonly THREE.Mesh<THREE.BufferGeometry>[]
  private readonly capot: readonly THREE.Mesh<THREE.BufferGeometry>[]
  private moteur: MoteurOuvert | null = null
  private crevee: Voiture | null = null
  private readonly leve = new Ressort()
  /** Leurs phares éclairent la rue. */
  readonly phares: Phare[]

  constructor(loge: Loge, nombre: number) {
    this.formes = Object.fromEntries(NOMS.map((nom) => [nom, batir(nom)])) as Record<Modele, Formes>
    this.dessins = Array.from({ length: nombre }, () => {
      const dessin = { objets: loge.porter(null), stops: loge.porter(null), allure: '' }
      // Hors de l'image, elles ne se dessinent pas.
      for (const objet of [...dessin.objets, ...dessin.stops]) objet.frustumCulled = true
      return dessin
    })
    this.trou = loge.porter(null)
    this.capot = loge.porter(null)
    this.phares = Array.from({ length: nombre }, () => ({ x: 0, y: 0, z: 0, cap: 0, allume: false }))
  }

  placer({ voitures: { toutes } }: Rue, oeil: THREE.Vector3, part: number, dt: number): void {
    this.suivreLeCapot(toutes, dt)
    toutes.forEach((voiture, n) => {
      const dessin = this.dessins[n]!
      const ici = voiture.attente <= 0
      for (const objet of [...dessin.objets, ...dessin.stops]) objet.visible = ici
      const phare = this.phares[n]!
      phare.allume = ici
      if (!ici) return
      this.garnir(dessin, voiture)
      const { avant, enfonce, freine, plonge } = voiture
      const [x, z, cap] = [avant.x + (voiture.x - avant.x) * part, avant.z + (voiture.z - avant.z) * part, avant.cap + angleCourt(voiture.cap - avant.cap) * part]
      for (const objet of [...dessin.objets, ...dessin.stops]) {
        objet.position.set(x, Math.max(-0.12, enfonce) + Math.sin(Math.abs(plonge)) * DE_L_ESSIEU, z)
        objet.rotation.set(plonge - enfonce * 0.12, cap, 0, 'YXZ')
        objet.updateMatrixWorld()
      }
      if (voiture === this.crevee) this.ouvrir(dessin.objets[0]!)
      dessin.objets[2]!.visible = Math.hypot(x - oeil.x, z - oeil.z) < OMBRE
      dessin.stops.forEach((objet, passe) => (objet.visible = freine && passe < 2))
      const devant = MESURES[voiture.modele].long / 2 + 0.25
      Object.assign(phare, { x: x + Math.sin(cap) * devant, y: 0.72, z: z + Math.cos(cap) * devant, cap })
    })
  }

  /** Un capot saute d'un coup, retombe un peu et se balance. Quand son propriétaire la reprend, il le referme. */
  private suivreLeCapot(toutes: readonly Voiture[], dt: number): void {
    const crevee = toutes.find(({ ouvert, attente }) => ouvert && attente <= 0)
    if (crevee && crevee !== this.crevee) {
      this.crevee = crevee
      this.leve.poser(0)
      const { peintures } = MODELES[crevee.modele]
      this.moteur = ouvrirLeMoteur(crevee.modele, peintures[Math.floor(crevee.couleur * peintures.length)]!, NUMERO_DU_MOTEUR)
      for (const objet of this.trou) objet.geometry = this.moteur.trou
      for (const objet of this.capot) objet.geometry = this.moteur.capot
    }
    this.leve.avancer(crevee ? LEVE : 0, crevee ? SAUTE : SE_REFERME, dt)
    if (!crevee && (this.leve.valeur < 0.03 || (this.crevee && this.crevee.attente > 0))) this.crevee = null
    for (const objet of [...this.trou, ...this.capot]) objet.visible = this.crevee !== null
  }

  private ouvrir({ position, quaternion }: THREE.Object3D): void {
    const { y, z } = this.moteur!.charniere
    for (const objet of this.trou) {
      objet.position.copy(position)
      objet.quaternion.copy(quaternion)
      objet.updateMatrixWorld()
    }
    for (const objet of this.capot) {
      objet.position.set(0, y, z).applyQuaternion(quaternion).add(position)
      objet.quaternion.copy(quaternion).multiply(TOUR.setFromAxisAngle(COTE, -this.leve.valeur))
      objet.updateMatrixWorld()
    }
  }

  /** Une autre voiture entre : elle change de couleur et de forme, dans le noir. */
  private garnir(dessin: Dessin, { modele, couleur }: Voiture): void {
    const { peintures } = MODELES[modele]
    const peinture = peintures[Math.floor(couleur * peintures.length)]!
    const allure = `${modele} ${peinture}`
    if (dessin.allure === allure) return
    dessin.allure = allure
    const { entiere, ombre, stops } = this.formes[modele]
    const peinte = this.peintes.get(allure) ?? { entiere: peindre(entiere, peinture, NUMERO), stops: peindre(stops, peinture, NUMERO + 900) }
    this.peintes.set(allure, peinte)
    dessin.objets.forEach((objet, passe) => (objet.geometry = passe < 2 ? peinte.entiere : ombre))
    for (const objet of dessin.stops) objet.geometry = peinte.stops
  }
}

type Coin = readonly [number, number, number]
interface Atelier {
  bloc(matiere: Matiere, centre: Coin, taille: Coin): void
  /** Une boule, étirée comme on veut. `meme` : elle ne fait qu'une avec la pièce d'avant, sans trait entre elles. */
  boule(matiere: Matiere, centre: Coin, rayons: Coin, meme?: boolean): void
  /** Un éclat plat, tourné vers +z : le milieu de sa base, sa largeur, et de combien sa pointe monte, ou descend. */
  pointe(matiere: Matiere, base: Coin, large: number, haut: number): void
  /** Huit pans de toile tendus, vus des deux côtés : leur sommet à cette hauteur, leur creux et leur rayon. */
  toile(matiere: Matiere, sommet: number, creux: number, rayon: number): void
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
    pointe(matiere, [x, y, z], large, haut) {
      commencer(matiere)
      const [a, b, c] = ([[-large / 2, 0], [large / 2, 0], [large * 0.16, haut]] as const).map(([dx, dy]) => ebauche.sommet([x + dx, y + dy, z], [0, 0, 1], dx, dy)) as [number, number, number]
      if (haut > 0) ebauche.triangle(a, b, c)
      else ebauche.triangle(a, c, b)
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

const TOUR = new THREE.Quaternion()
const COTE = new THREE.Vector3(1, 0, 0)
