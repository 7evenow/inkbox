import { describe, expect, it } from 'vitest'
import { chercherRebord } from '../src/simulation/abords'
import { Corps } from '../src/simulation/corps'
import { Terrain } from '../src/simulation/terrain'
import type { Boite, Element } from '../src/ville/elements'

/** Un bloc donné par ses faces. */
const bloc = (x: [number, number], y: [number, number], z: [number, number]): Boite => ({
  forme: 'boite',
  x: (x[0] + x[1]) / 2,
  y: y[0],
  z: (z[0] + z[1]) / 2,
  largeur: x[1] - x[0],
  hauteur: y[1] - y[0],
  profondeur: z[1] - z[0],
  matiere: 'mur',
})

/** Le rebord qu'il trouve en l'air, à cet endroit, en poussant dans cette direction. */
function chercher([x, y, z]: [number, number, number], angle: number, ...elements: Element[]) {
  const corps = new Corps()
  corps.placer(x, y, z, angle)
  corps.quitterLeSol()
  return chercherRebord(new Terrain(elements), corps, Math.sin(angle), Math.cos(angle), 0.8, 0.25, 2.1)
}

describe('un rebord à portée de main', () => {
  it('est l’arête du mur en face de lui', () => {
    expect(chercher([0, 1, 9], 0, bloc([-5, 5], [0, 3], [10, 20]))).toMatchObject({ x: 0, y: 3, z: 10, nz: -1, libre: true })
    expect(chercher([0, 1, 9], 0, bloc([-5, 5], [0, 3.5], [10, 20]))).toBeNull()
    expect(chercher([0, 1, 9], Math.PI, bloc([-5, 5], [0, 3], [10, 20]))).toBeNull()
  })

  it('n’est pas au-dessus de sa tête : sous une plateforme, c’est un plafond', () => {
    const plateforme = bloc([-5, 5], [2.8, 3], [10, 20])
    expect(chercher([0, 1, 9.5], 0, plateforme)).not.toBeNull()
    for (let z = 10.1; z < 15; z += 0.3) expect(chercher([0, 1, z], 0, plateforme), `à ${z.toFixed(1)}`).toBeNull()
  })

  it('n’est pas de l’autre côté du bord du terrain', () => {
    const limite: Boite = { ...bloc([-5, 5], [0, 40], [9.5, 9.8]), role: 'limite' }
    expect(chercher([0, 1, 9], 0, bloc([-5, 5], [0, 3], [10, 20]), limite)).toBeNull()
  })

  it('n’est pas la jonction de deux blocs collés', () => {
    const grand = bloc([1.4, 10], [0, 3], [10, 20])
    const bordure = bloc([1, 1.4], [0, 3], [0, 30])
    const enBiais = Math.atan2(0.42, 0.91)
    expect(chercher([0.68, 1, 9.8], enBiais, grand)).not.toBeNull()
    expect(chercher([0.68, 1, 9.8], enBiais, grand, bordure)).toBeNull()
  })
})
