import * as THREE from 'three'
import { materiau } from '../../../affichage/materiau'
import ENCRE from '../../../affichage/nuanceurs/encre.glsl?raw'
import { enUnites, TONS } from '../../../affichage/palette'
import type { Rendu } from '../../../affichage/rendu'
import { hasard, palier } from '../../../commun/maths'
import MOT_ENCRE from './nuanceurs/mot-encre.frag.glsl?raw'
import MOT from './nuanceurs/mot.frag.glsl?raw'
import MOT_SOMMETS from './nuanceurs/mot.vert.glsl?raw'

/** Mots visibles en même temps. */
const PLACES = 3
/** Après les numéros des gouttes. */
const NUMERO = 49_300
/** Hauteur d'un mot, en mètres, et le temps qu'il reste, en secondes. */
const HAUTEUR = 0.95
const DUREE = 0.46
/** Il monte dans le sens de la course, de cet angle. */
const PENTE = 0.16

const TOILE = { largeur: 768, hauteur: 256 }
const POLICE = '"Dela Gothic One", Impact, sans-serif'
/** Les lettres rapetissent en filant : la place de chacune, sa taille et son inclinaison. */
const LETTRES = [
  { texte: 'W', x: 118, y: 196, taille: 196, angle: -0.05 },
  { texte: 'O', x: 292, y: 176, taille: 168, angle: 0.06 },
  { texte: 'U', x: 428, y: 172, taille: 148, angle: -0.05 },
  { texte: 'C', x: 546, y: 154, taille: 130, angle: 0.05 },
  { texte: 'H', x: 652, y: 146, taille: 116, angle: -0.06 },
] as const

/** Vers où regarde le joueur, et de combien il baisse les yeux, en radians. */
export interface Regard {
  readonly lacet: number
  readonly tangage: number
}

interface Mot extends Regard {
  x: number
  y: number
  z: number
  /** 1 s'il est à droite du chemin, -1 à gauche. */
  cote: number
  age: number
}

/** Les onomatopées. Elles éclatent dans le décor, face au joueur, le temps de passer devant. */
export class Mots {
  private readonly mots: Mot[] = []
  private readonly tirage = hasard(5)
  private readonly positions = new THREE.BufferAttribute(new Float32Array(PLACES * 12), 3).setUsage(THREE.DynamicDrawUsage)
  private readonly normales = new THREE.BufferAttribute(new Float32Array(PLACES * 12), 3).setUsage(THREE.DynamicDrawUsage)
  private readonly forme = new THREE.BufferGeometry()

  constructor(rendu: Rendu) {
    this.forme.setAttribute('position', this.positions)
    this.forme.setAttribute('normal', this.normales)
    this.forme.setAttribute('uv', new THREE.Float32BufferAttribute(Array.from({ length: PLACES }, () => [0, 0, 1, 0, 1, 1, 0, 1]).flat(), 2))
    this.forme.setIndex(Array.from({ length: PLACES }, (_, i) => [0, 1, 2, 0, 2, 3].map((sommet) => i * 4 + sommet)).flat())
    this.forme.setDrawRange(0, 0)
    const teinte = (couleur: Parameters<typeof enUnites>[0]) => ({ value: new THREE.Vector3(...enUnites(couleur)) })
    const uMot = { value: ecrire() }
    const options = { side: THREE.DoubleSide }
    rendu.ajouter({
      aplats: materiau(MOT_SOMMETS, MOT, { uMot, uCorps: teinte(TONS.mur.clair), uContour: teinte([22, 18, 30]), uRelief: teinte(TONS.violet.clair) }, options),
      encre: materiau(MOT_SOMMETS, [ENCRE, MOT_ENCRE], { uMot, uNumero: { value: NUMERO } }, options),
    })(this.forme)
  }

  /** Il est tourné vers le joueur. `cote` : 1 pour l'écrire à droite de ce point, -1 à gauche. */
  crier(x: number, y: number, z: number, { lacet, tangage }: Regard, cote: number): void {
    this.mots.unshift({ x, y, z, lacet: lacet + (this.tirage() - 0.5) * 0.2, tangage, cote, age: 0 })
    this.mots.length = Math.min(this.mots.length, PLACES)
  }

  effacer(): void {
    this.mots.length = 0
    this.forme.setDrawRange(0, 0)
  }

  /** `echelle` : la taille voulue dans les réglages. */
  avancer(echelle: number, dt: number): void {
    if (this.mots.length === 0) return
    for (const mot of this.mots) mot.age += dt
    while (this.mots.at(-1) && this.mots.at(-1)!.age > DUREE) this.mots.pop()
    this.mots.forEach((mot, i) => this.poser(mot, i, echelle))
    this.positions.needsUpdate = this.normales.needsUpdate = true
    this.forme.setDrawRange(0, this.mots.length * 6)
  }

  private poser({ x, y, z, lacet, tangage, cote, age }: Mot, rang: number, echelle: number): void {
    // Il claque un peu trop grand, se pose, puis disparaît d'un coup.
    const pop = palier(0, 0.07, age) * (1 + 0.22 * (1 - palier(0.06, 0.15, age))) * (1 - palier(DUREE - 0.09, DUREE, age))
    const haut = HAUTEUR * echelle * pop
    const large = (haut * TOILE.largeur) / TOILE.hauteur
    const [droiteX, droiteZ] = [-Math.cos(lacet), Math.sin(lacet)]
    const [devant, dessus] = [Math.sin(tangage), Math.cos(tangage)]
    const [c, s] = [Math.cos(PENTE * cote), Math.sin(PENTE * cote)]
    // Le bord le plus proche du chemin ne bouge pas : il grandit vers l'extérieur.
    const milieu = (cote * large) / 2
    for (const [i, [u, v]] of COINS.entries()) {
      const [a, b] = [(u - 0.5) * large, (v - 0.5) * haut]
      const [lateral, hauteur] = [milieu + a * c - b * s, a * s + b * c]
      const avance = hauteur * devant
      this.positions.setXYZ(rang * 4 + i, x + droiteX * lateral + Math.sin(lacet) * avance, y + hauteur * dessus, z + droiteZ * lateral + Math.cos(lacet) * avance)
      this.normales.setXYZ(rang * 4 + i, -Math.sin(lacet) * dessus, devant, -Math.cos(lacet) * dessus)
    }
  }
}

const COINS = [[0, 0], [1, 0], [1, 1], [0, 1]] as const

/** Le mot, une couche par canal : le corps en rouge, le contour en vert, le relief en bleu. */
function ecrire(): THREE.Texture {
  const toile = document.createElement('canvas')
  toile.width = TOILE.largeur
  toile.height = TOILE.hauteur
  const pinceau = toile.getContext('2d')!
  pinceau.fillStyle = '#000'
  pinceau.fillRect(0, 0, toile.width, toile.height)
  pinceau.globalCompositeOperation = 'lighter'
  pinceau.textAlign = 'center'
  pinceau.lineJoin = 'round'
  const lettres = (couleur: string, decalage: number, epais: number) => {
    pinceau.fillStyle = pinceau.strokeStyle = couleur
    pinceau.lineWidth = epais
    for (const { texte, x, y, taille, angle } of LETTRES) {
      pinceau.save()
      pinceau.translate(x + decalage, y + decalage)
      pinceau.rotate(angle)
      pinceau.transform(1, 0, -0.16, 1, 0, 0)
      pinceau.font = `${taille}px ${POLICE}`
      if (epais > 0) pinceau.strokeText(texte, 0, 0)
      pinceau.fillText(texte, 0, 0)
      pinceau.restore()
    }
  }
  lettres('#00f', 13, 20)
  lettres('#0f0', 0, 20)
  lettres('#f00', 0, 0)
  const image = new THREE.CanvasTexture(toile)
  image.anisotropy = 4
  return image
}
