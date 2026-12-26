import * as THREE from 'three'
import { enRadians } from '../commun/maths'
import type { Matiere, Peinture } from '../ville/elements'
import { estUnNeon, numeroDeMatiere } from './palette'
import { type Case, type CoucheDeFresque, type Planche, type Planches, TAILLE_FRESQUE } from './planche'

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

/** Des peintures dont les motifs sont dans la même planche, réunies en une seule forme. */
class Lot {
  private readonly positions: number[] = []
  private readonly normales: number[] = []
  private readonly surfaces: number[] = []
  private readonly images: number[] = []
  private readonly matieres: number[] = []
  private readonly canaux: number[] = []
  private readonly triangles: number[] = []

  poser(peinture: Peinture, place: Case, cote: number, largeur: number, hauteur: number, matiere: Matiere, rang: number): void {
    const cap = enRadians(peinture.cap)
    const penche = enRadians(peinture.penche ?? 0)
    const [s, c] = [Math.sin(cap), Math.cos(cap)]
    // Vers la droite du dessin, vers son haut, et vers celui qui le regarde.
    const droite = peinture.auSol ? [-c, 0, s] : [c, 0, -s]
    const haut = peinture.auSol ? [s, 0, c] : [0, 1, 0]
    const face = peinture.auSol ? [0, 1, 0] : [s, 0, c]
    const debut = this.positions.length / 3
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]] as const) {
      const a = (u - 0.5) * largeur
      const b = (v - 0.5) * hauteur
      const dx = a * Math.cos(penche) - b * Math.sin(penche)
      const dy = a * Math.sin(penche) + b * Math.cos(penche)
      const centre = [peinture.x, peinture.y, peinture.z]
      for (let i = 0; i < 3; i++) this.positions.push(centre[i]! + droite[i]! * dx + haut[i]! * dy + face[i]! * EPAISSEUR * (1 + rang))
      this.normales.push(face[0]!, face[1]!, face[2]!)
      this.surfaces.push(dx, dy)
      this.images.push((place.x + u * place.largeur) / cote, 1 - (place.y + (1 - v) * place.hauteur) / cote)
      this.matieres.push(numeroDeMatiere(matiere))
      this.canaux.push(place.canal)
    }
    this.triangles.push(debut, debut + 1, debut + 2, debut, debut + 2, debut + 3)
  }

  terminer(): THREE.BufferGeometry {
    const forme = new THREE.BufferGeometry()
    forme.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3))
    forme.setAttribute('normal', new THREE.Float32BufferAttribute(this.normales, 3))
    forme.setAttribute('surface', new THREE.Float32BufferAttribute(this.surfaces, 2))
    forme.setAttribute('image', new THREE.Float32BufferAttribute(this.images, 2))
    forme.setAttribute('matiere', new THREE.Float32BufferAttribute(this.matieres, 1))
    forme.setAttribute('couche', new THREE.Float32BufferAttribute(this.canaux, 1))
    forme.setIndex(this.triangles)
    return forme
  }
}

/** Les textes et dessins peints dans un coin de la ville : une forme par planche où sont leurs motifs. */
export function construirePeintures(peintures: readonly Peinture[], planches: Planches): Map<Planche, THREE.BufferGeometry> {
  const lots = new Map<Planche, Lot>()
  const poser = (peinture: Peinture, tracer: (planche: Planche) => Case | null, tailler: (place: Case) => number, matiere: Matiere, rang = 0) => {
    const { planche, place } = planches.poser(tracer)
    const lot = lots.get(planche) ?? new Lot()
    lots.set(planche, lot)
    lot.poser(peinture, place, planche.toile.width, tailler(place), peinture.taille, matiere, rang)
  }

  for (const peinture of peintures) {
    const { taille, matiere } = peinture
    if (peinture.motif === 'fresque') {
      const largeur = (taille * TAILLE_FRESQUE.largeur) / TAILLE_FRESQUE.hauteur
      COUCHES_FRESQUE.forEach(({ couche, matiere: propre }, rang) => poser(peinture, (planche) => planche.fresque(couche), () => largeur, propre ?? matiere, rang))
    } else if (peinture.motif === 'trait') {
      poser(peinture, (planche) => planche.trait(), () => peinture.longueur ?? taille, matiere)
    } else {
      const tracer = (planche: Planche) => (peinture.motif === 'texte' ? planche.texte(peinture.texte ?? '') : planche.fleche())
      poser(peinture, tracer, ({ largeur, hauteur }) => (taille * largeur) / hauteur, matiere)
    }
  }
  return new Map([...lots].map(([planche, lot]) => [planche, lot.terminer()]))
}
