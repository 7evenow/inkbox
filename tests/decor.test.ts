import { describe, expect, it } from 'vitest'
import { construireDecor } from '../src/affichage/decor'
import { salleEssai } from '../src/ville/salle-essai'

describe('le décor', () => {
  it('ce qui est en l’air est fermé de partout : on ne voit jamais à travers, même d’en dessous', () => {
    for (const element of salleEssai().elements) {
      const forme = construireDecor([element])
      const [places, normales, triangles] = [forme.attributes.position!, forme.attributes.normal!, forme.index!]
      // Les faces d'une forme fermée se compensent toutes. S'il en manque une, il reste un côté.
      const reste = [0, 0, 0]
      let aire = 0
      for (let i = 0; i < triangles.count; i += 3) {
        const [a, b, c] = [0, 1, 2].map((j) => [0, 1, 2].map((axe) => places.getComponent(triangles.getX(i + j), axe))) as [number[], number[], number[]]
        const [u, v] = [b.map((n, axe) => n - a[axe]!), c.map((n, axe) => n - a[axe]!)] as [number[], number[]]
        const face = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!]
        // Elle est tournée du bon côté.
        expect(face.reduce((somme, n, axe) => somme + n * normales.getComponent(triangles.getX(i), axe), 0)).toBeGreaterThan(-1e-9)
        face.forEach((n, axe) => (reste[axe]! += n))
        aire += Math.hypot(...face)
      }
      const fil = element.forme === 'cylindre' && element.rayon <= 0.05
      if (element.y > 0 && aire > 0 && !fil) expect(Math.hypot(...reste) / aire, `${element.forme} ${element.matiere} ${element.x} ${element.y} ${element.z}`).toBeLessThan(1e-3)
    }
  })
})
