import * as THREE from 'three'
import { numeroDeMatiere } from '../affichage/palette'
import type { Modele } from '../simulation/rue/modeles'
import type { Matiere } from '../ville/elements'
import { Atelier, type Formes } from './atelier'
import { berline, taxi } from './berline'
import { citadine } from './citadine'
import { kangoo } from './kangoo'
import { r34 } from './r34'
import { sportive } from './sportive'
import { supra } from './supra'
import { van } from './van'

/** Comment se construit chaque modèle, et les couleurs où on le croise. */
export const MODELES: Record<Modele, { batir: (atelier: Atelier) => void; peintures: readonly Matiere[] }> = {
  r34: { batir: r34, peintures: ['bleuAuto', 'grisAuto', 'mur'] },
  supra: { batir: supra, peintures: ['orangeAuto', 'rougeAuto', 'mur'] },
  sportive: { batir: sportive, peintures: ['rougeAuto', 'jaune', 'grisAuto', 'vertAuto'] },
  kangoo: { batir: kangoo, peintures: ['verreAuto', 'mur', 'jaune', 'grisAuto'] },
  citadine: { batir: citadine, peintures: ['vertAuto', 'corail', 'violet', 'jaune', 'verreAuto'] },
  berline: { batir: berline, peintures: ['bordeauxAuto', 'grisAuto', 'vertAuto', 'metal', 'mur'] },
  van: { batir: van, peintures: ['mur', 'grisAuto', 'verreAuto'] },
  taxi: { batir: taxi, peintures: ['jaune'] },
}

const baties = new Map<Modele, Formes>()

/** Construit un modèle, sans couleur ni numéro. Une seule fois : qui veut déformer ou détruire la forme en fait d'abord une copie. */
export function batir(modele: Modele): Formes {
  let formes = baties.get(modele)
  if (!formes) {
    const atelier = new Atelier()
    MODELES[modele].batir(atelier)
    baties.set(modele, (formes = atelier.terminer()))
  }
  return formes
}

/** La même forme, de cette couleur : elles partagent tout le reste. Ses numéros commencent à `premier`. */
export function peindre(forme: THREE.BufferGeometry, peinture: Matiere, premier: number): THREE.BufferGeometry {
  const peinte = new THREE.BufferGeometry()
  const { data } = forme.getAttribute('matiere') as THREE.InterleavedBufferAttribute
  const details = new THREE.InterleavedBuffer(data.array.slice(), data.stride)
  const couleur = numeroDeMatiere(peinture)
  for (let i = 0; i < details.array.length; i += details.stride) {
    if (details.array[i]! < 0) details.array[i] = couleur
    details.array[i + 1]! += premier
  }
  for (const [nom, attribut] of Object.entries(forme.attributes)) {
    peinte.setAttribute(nom, attribut instanceof THREE.InterleavedBufferAttribute ? new THREE.InterleavedBufferAttribute(details, attribut.itemSize, attribut.offset) : attribut)
  }
  peinte.setIndex(forme.index)
  return peinte
}
