import type { Arme, Mannequin } from './elements'

/** Une bande : où elle se tient, combien ils sont, sur combien de mètres ils s'étalent, et vers où ils regardent, en degrés. */
export interface Groupe {
  x: number
  y: number
  z: number
  nombre: number
  large: number
  cap: number
}

/** Leurs armes, chacun la sienne : deux voisins n'ont jamais la même, et une bande ne ressemble pas à la suivante. */
const ARMES: readonly Arme[] = ['batte', 'poing américain', 'couteau', 'tuyau', 'poings', 'batte', 'couteau']

/** Ceux d'une bande forment un cercle un peu bousculé. À partir de six, l'un d'eux est au milieu. */
export function membres({ x, y, z, nombre, large, cap }: Groupe, groupe: number): Mannequin[] {
  const autour = nombre >= 6 ? nombre - 1 : nombre
  return Array.from({ length: nombre }, (_, n) => {
    const angle = ((n + groupe * 0.37) / autour) * 2 * Math.PI
    const loin = n < autour ? large * (n % 2 ? 0.88 : 1.1) : 0
    return { x: x + Math.sin(angle) * loin, y, z: z + Math.cos(angle) * loin, cap: cap + ((n * 47) % 50) - 25, groupe, arme: ARMES[(n + groupe * 2) % ARMES.length]! }
  })
}
