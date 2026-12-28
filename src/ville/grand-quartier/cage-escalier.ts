import { boite } from '../formes'
import type { Element, Matiere } from '../elements'
import { CAGE, TOIT } from './toit-du-parking'

/**
 * L'escalier du parking, sous la cage du toit : il monte du sol à travers tous les étages, avec sa porte à chacun.
 * En haut, sous la dalle, ses dernières marches et ce qui les a bouchées : on les découvre quand la cage a sauté.
 * Ce sont des éléments de la ville, là depuis toujours : la cage intacte les cache.
 */

/** La trémie dans la dalle du toit, à l'intérieur des murs de la cage. Depuis le milieu du toit. */
export const TREMIE = { a: [10.1, 11.9], b: [-1.5, 1.5] } as const
/** De combien elle descend sous le toit, et l'épaisseur de la dalle. */
const [FOND, DALLE] = [1.25, 0.35]
const DECOR = { role: 'decor', fin: true } as const

/** D'un coin à l'autre, places depuis le milieu du toit, hauteurs dans la ville. */
const bloc = (a1: number, a2: number, b1: number, b2: number, bas: number, haut: number, matiere: Matiere, plus = {}): Element =>
  boite([TOIT.x + (a1 + a2) / 2, bas, TOIT.z + (b1 + b2) / 2], [a2 - a1, haut - bas, b2 - b1], matiere, plus)

/** Les barres d'un chiffre, comme sur un afficheur : haut, haut droit, bas droit, bas, bas gauche, haut gauche, milieu. */
const CHIFFRES = ['abcdef', 'bc', 'abged', 'abgcd']

/** La façade ouest d'un étage : la porte sous sa sortie de secours, le bandeau jaune et le numéro, comme sur le toit. */
function palier(etage: number, sol: number): Element[] {
  const devant = TOIT.x + CAGE.a - CAGE.large / 2
  const plaque = (dessus: number, cote: number, tall: number, wide: number, matiere: Matiere, saillie: number): Element =>
    boite([devant - saillie, sol + dessus, TOIT.z + CAGE.b + cote], [0.02, tall, wide], matiere, DECOR)
  const barre: Record<string, readonly [dessus: number, cote: number, tall: number, wide: number]> = {
    a: [1.91, -0.95, 0.11, 0.46], b: [1.52, -0.78, 0.5, 0.11], c: [1.13, -0.78, 0.5, 0.11], d: [1.13, -0.95, 0.11, 0.46],
    e: [1.13, -1.12, 0.5, 0.11], f: [1.52, -1.12, 0.5, 0.11], g: [1.52, -0.95, 0.11, 0.46],
  }
  return [
    plaque(0.3, -0.98, 0.2, 1.62, 'jaune', 0.006),
    plaque(0.3, 1.47, 0.2, 0.64, 'jaune', 0.006),
    plaque(0, 0.55, 2.16, 1.16, 'encre', 0.012),
    plaque(0, 0.55, 2.08, 1, 'bleuAuto', 0.028),
    plaque(1.3, 0.55, 0.45, 0.3, 'vitreAuto', 0.044),
    plaque(1, 0.2, 0.05, 0.16, 'metal', 0.06),
    plaque(2.28, 0.55, 0.18, 0.55, 'neonVert', 0.05),
    plaque(1.05, -0.95, 1.1, 0.9, 'bleuAuto', 0.012),
    ...[...CHIFFRES[etage]!].map((nom) => {
      const [dessus, cote, tall, wide] = barre[nom]!
      return plaque(dessus, cote, tall, wide, 'mur', 0.03)
    }),
  ]
}

/** `pas` : d'un étage au suivant. */
export function escalierDuParking(pas: number): Element[] {
  const [a1, a2] = [CAGE.a - CAGE.large / 2, CAGE.a + CAGE.large / 2]
  const [b1, b2] = [CAGE.b - CAGE.long / 2, CAGE.b + CAGE.long / 2]
  const { a: [t1, t2], b: [u1, u2] } = TREMIE
  const fond = TOIT.y - FOND
  const sousLaDalle = TOIT.y - DALLE
  const mur = (x1: number, x2: number, z1: number, z2: number): Element => bloc(x1, x2, z1, z2, fond, sousLaDalle, 'beton', { fin: true })
  // Une volée qui plonge vers le sud, du côté d'où l'on arrive.
  const marches = Array.from({ length: 6 }, (_, i) => bloc(t1, t1 + 0.9, u1 + i * 0.42, u1 + (i + 1) * 0.42, fond, TOIT.y - 0.17 * (i + 1), 'trottoir', DECOR))
  // Ce qui l'a bouchée : des blocs de la dalle et des murs, en tas, jusque presque au ras du toit.
  const gravats = Array.from({ length: 38 }, (_, i): Element => {
    const [u, v, w] = [(i * 0.618) % 1, (i * 0.755 + 0.2) % 1, (i * 0.569 + 0.4) % 1]
    const [large, long] = [0.22 + 0.4 * w, 0.22 + 0.45 * u]
    // Du côté des marches, ils ne s'entassent qu'à leur pied.
    const a = i < 26 ? t1 + 0.95 + (t2 - t1 - 0.95 - large) * u : t1 + (0.9 - large) * u
    const b = i < 26 ? u1 + (u2 - u1 - long) * v : u2 - 1.1 + (1.1 - long) * v
    const haut = TOIT.y - (i < 26 ? 0.04 + 0.75 * w * w : 0.55 + 0.45 * w)
    return boite([TOIT.x + a + large / 2, fond, TOIT.z + b + long / 2], [large, haut - fond, long], i % 7 === 3 ? 'metal' : 'beton', { ...DECOR, cap: (w - 0.5) * 24 })
  })
  // Les fers du béton, restés en travers de la trémie : c'est sur eux et sur le tas que les pieds se posent, et on voit à travers.
  const fers = [
    // En travers, inégaux : certains tiennent d'un bord à l'autre, les autres ont cassé en route.
    ...[1, 0.55, 1, 0.3, 1, 0.7, 1].map((part, i) => bloc(i % 2 ? t2 - (t2 - t1) * part : t1, i % 2 ? t2 : t1 + (t2 - t1) * part, u1 + 0.18 + i * 0.43, u1 + 0.215 + i * 0.43, TOIT.y - 0.05, TOIT.y - 0.015, 'metal', DECOR)),
    bloc(t1 + 0.62, t1 + 0.655, u1, u2, TOIT.y - 0.085, TOIT.y - 0.05, 'metal', DECOR),
  ]
  return [
    bloc(a1, a2, b1, b2, 0, fond, 'beton', { fin: true }),
    mur(a1, t1, b1, b2),
    mur(t2, a2, b1, b2),
    mur(t1, t2, b1, u1),
    mur(t1, t2, u2, b2),
    // La rambarde entre la volée et le vide, tordue.
    bloc(t1 + 0.92, t1 + 0.98, u1, u1 + 1.7, TOIT.y - 0.5, TOIT.y - 0.06, 'metal', DECOR),
    ...marches,
    ...gravats,
    ...fers,
    // Rien ne fait tomber dedans.
    bloc(t1, t2, u1, u2, sousLaDalle, TOIT.y, 'beton', { role: 'invisible' }),
    ...[0, 1, 2, 3].flatMap((etage) => palier(etage, etage * pas)),
  ]
}
