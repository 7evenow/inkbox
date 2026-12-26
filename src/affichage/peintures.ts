import * as THREE from 'three'
import { enRadians } from '../commun/maths'
import type { Matiere, Peinture } from '../ville/elements'
import { estUnNeon, numeroDeMatiere } from './palette'
import { type Case, type CoucheDeFresque, Planche, TAILLE_FRESQUE } from './planche'

/** Les couches de la fresque, du fond vers l'avant. Celles sans matière prennent celle de la peinture. */
const COUCHES_FRESQUE: readonly { couche: CoucheDeFresque; matiere?: Matiere }[] = [
  { couche: 'tache', matiere: 'jaune' },
  { couche: 'relief', matiere: 'encre' },
  { couche: 'contour', matiere: 'corail' },
  { couche: 'corps' },
  { couche: 'masque', matiere: 'encre' },
  { couche: 'eclats', matiere: 'mur' },
]

/** Hauteur de la peinture au-dessus de sa surface, pour ne pas s'y mélanger. */
const EPAISSEUR = 0.006

/** Un mot en néon se dessine à part : il doit continuer de briller la nuit. */
export const enNeon = ({ matiere }: Peinture): boolean => estUnNeon(matiere)

/** Tous les textes et dessins peints dans la ville, en un seul objet et une seule image. */
export function construirePeintures(peintures: readonly Peinture[]): { forme: THREE.BufferGeometry; image: THREE.Texture } {
  const planche = new Planche()
  const positions: number[] = []
  const normales: number[] = []
  const surfaces: number[] = []
  const images: number[] = []
  const matieres: number[] = []
  const canaux: number[] = []
  const triangles: number[] = []

  const poser = (peinture: Peinture, place: Case, largeur: number, hauteur: number, matiere: Matiere, rang = 0) => {
    const cap = enRadians(peinture.cap)
    const penche = enRadians(peinture.penche ?? 0)
    const [s, c] = [Math.sin(cap), Math.cos(cap)]
    // Vers la droite du dessin, vers son haut, et vers celui qui le regarde.
    const droite = peinture.auSol ? [-c, 0, s] : [c, 0, -s]
    const haut = peinture.auSol ? [s, 0, c] : [0, 1, 0]
    const face = peinture.auSol ? [0, 1, 0] : [s, 0, c]
    const debut = positions.length / 3
    const cote = planche.toile.width
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]] as const) {
      const a = (u - 0.5) * largeur
      const b = (v - 0.5) * hauteur
      const dx = a * Math.cos(penche) - b * Math.sin(penche)
      const dy = a * Math.sin(penche) + b * Math.cos(penche)
      const centre = [peinture.x, peinture.y, peinture.z]
      for (let i = 0; i < 3; i++) positions.push(centre[i]! + droite[i]! * dx + haut[i]! * dy + face[i]! * EPAISSEUR * (1 + rang))
      normales.push(face[0]!, face[1]!, face[2]!)
      surfaces.push(dx, dy)
      images.push((place.x + u * place.largeur) / cote, 1 - (place.y + (1 - v) * place.hauteur) / cote)
      matieres.push(numeroDeMatiere(matiere))
      canaux.push(place.canal)
    }
    triangles.push(debut, debut + 1, debut + 2, debut, debut + 2, debut + 3)
  }

  for (const peinture of peintures) {
    const { taille, matiere } = peinture
    if (peinture.motif === 'fresque') {
      const largeur = (taille * TAILLE_FRESQUE.largeur) / TAILLE_FRESQUE.hauteur
      COUCHES_FRESQUE.forEach(({ couche, matiere: propre }, rang) => poser(peinture, planche.fresque(couche), largeur, taille, propre ?? matiere, rang))
    } else if (peinture.motif === 'trait') {
      poser(peinture, planche.trait(), peinture.longueur ?? taille, taille, matiere)
    } else {
      const place = peinture.motif === 'texte' ? planche.texte(peinture.texte ?? '') : planche.fleche()
      poser(peinture, place, (taille * place.largeur) / place.hauteur, taille, matiere)
    }
  }

  const forme = new THREE.BufferGeometry()
  forme.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  forme.setAttribute('normal', new THREE.Float32BufferAttribute(normales, 3))
  forme.setAttribute('surface', new THREE.Float32BufferAttribute(surfaces, 2))
  forme.setAttribute('image', new THREE.Float32BufferAttribute(images, 2))
  forme.setAttribute('matiere', new THREE.Float32BufferAttribute(matieres, 1))
  forme.setAttribute('couche', new THREE.Float32BufferAttribute(canaux, 1))
  forme.setIndex(triangles)

  const image = new THREE.CanvasTexture(planche.toile)
  image.anisotropy = 8
  return { forme, image }
}
