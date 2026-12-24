import type { Element } from './elements'
import { boite, cylindre } from './formes'

/** Le dessous de la flèche. */
const HAUT = 16.5
/** L'écart entre deux barreaux du mât ou de la flèche. */
const PAS = 2
/** La demi-largeur du mât, puis celle de la flèche et sa hauteur. */
const MAT = 0.8
const FLECHE = { demi: 0.65, haut: 1.3 }
const LARGEUR_DES_BARRES = 6.4

/** Rien n'arrête personne dans une grue : il passe au travers, la caméra aussi. */
const enPlus = { fin: true, role: 'decor' } as const

/**
 * Une grue sur le chantier d'à côté. Son mât monte de la rue, sa flèche part vers +z, au-dessus du vide.
 * `mat` et `bout` : où sont le mât et le bout de la flèche. `barres` : ce qui y pend, à attraper.
 */
export function grue({ x, mat, bout, rue }: { x: number; mat: number; bout: number; rue: number }, barres: readonly { y: number; z: number }[]): Element[] {
  const elements: Element[] = []
  const jaune = (px: number, y: number, z: number, largeur: number, hauteur: number, profondeur: number) =>
    elements.push(boite([px, y, z], [largeur, hauteur, profondeur], 'jaune', enPlus))

  for (const dx of [-MAT, MAT]) for (const dz of [-MAT, MAT]) jaune(x + dx, rue, mat + dz, 0.24, HAUT + 4 - rue, 0.24)
  for (let y = HAUT + 3.8; y > rue; y -= PAS) {
    for (const cote of [-MAT, MAT]) {
      jaune(x + cote, y, mat, 0.12, 0.12, 2 * MAT)
      jaune(x, y, mat + cote, 2 * MAT, 0.12, 0.12)
    }
  }

  const debut = mat - 8
  const [milieu, longueur] = [(debut + bout) / 2, bout - debut]
  for (const cote of [-FLECHE.demi, FLECHE.demi]) jaune(x + cote, HAUT, milieu, 0.22, 0.22, longueur)
  jaune(x, HAUT + FLECHE.haut, milieu, 0.22, 0.22, longueur)
  for (let z = debut + 0.1; z <= bout; z += PAS) {
    jaune(x, HAUT + 0.05, z, 2 * FLECHE.demi, 0.12, 0.12)
    jaune(x, HAUT, z, 0.1, FLECHE.haut, 0.1)
  }
  elements.push(
    boite([x, HAUT - 1.6, debut + 1.2], [1.7, 2.2, 1.8], 'beton', enPlus),
    boite([x, HAUT - 2.2, mat + 2], [1.5, 2, 1.7], 'mur', enPlus),
    boite([x, HAUT - 1.5, mat + 2.1], [1.56, 0.9, 1.56], 'violet', enPlus),
  )

  for (const { y, z } of barres) {
    elements.push({ forme: 'barre', x, y, z, longueur: LARGEUR_DES_BARRES, rayon: 0.055, matiere: 'corail' })
    jaune(x, HAUT - 0.2, z, LARGEUR_DES_BARRES, 0.2, 0.2)
    // Deux bras corail, pour la voir de loin, puis des câbles.
    for (const cote of [-1, 1]) {
      const cx = x + cote * (LARGEUR_DES_BARRES / 2 - 0.12)
      elements.push(cylindre([cx, y, z], 0.07, 1.2, 'corail', enPlus), cylindre([cx, y + 1.2, z], 0.025, HAUT - 1.4 - y, 'encre', enPlus))
    }
  }
  return elements
}
