import { describe, expect, it } from 'vitest'
import type * as THREE from 'three'
import { hasard } from '../src/commun/maths'
import { choisirUnModele, GABARIT, MODELES, NOMS } from '../src/simulation/rue/modeles'
import { batir, MODELES as DESSINS, peindre } from '../src/voitures/garage'

const mesurer = (forme: THREE.BufferGeometry) => {
  forme.computeBoundingBox()
  return forme.boundingBox!
}

describe('les voitures', () => {
  it.each(NOMS)('%s : ce qu’on voit et ce qu’on touche ont la même taille', (nom) => {
    const { long, large, toit } = MODELES[nom]
    const { entiere, ombre, stops } = batir(nom)
    const { min, max } = mesurer(entiere)
    expect(Math.abs(max.z - min.z - long)).toBeLessThan(0.16)
    expect(Math.abs(max.x + min.x)).toBeLessThan(0.02)
    expect(min.y).toBeGreaterThan(-0.01)
    // Les rétroviseurs et l'aileron dépassent, pas le reste.
    expect(max.x - large / 2).toBeLessThan(0.2)
    expect(max.y - toit).toBeLessThan(0.2)
    expect(max.y).toBeGreaterThan(toit - 0.02)
    expect(long).toBeLessThanOrEqual(GABARIT.long)
    expect(large).toBeLessThanOrEqual(GABARIT.large)
    expect(stops.index!.count).toBeGreaterThan(0)
    // Assez légères pour en croiser plusieurs à la fois.
    expect(entiere.index!.count / 3).toBeLessThan(12_000)
    expect(ombre.index!.count).toBeLessThan(entiere.index!.count / 2)
    for (const nombre of entiere.getAttribute('position').array) if (!Number.isFinite(nombre)) throw new Error('Un point sans place')
  })

  it('prend la couleur choisie, sans toucher au modèle', () => {
    const { entiere } = batir('r34')
    const matieres = (forme: THREE.BufferGeometry) => Array.from({ length: forme.getAttribute('matiere').count }, (_, i) => forme.getAttribute('matiere').getX(i))
    const peinte = peindre(entiere, DESSINS.r34.peintures[0]!, 30_000)
    expect(Math.min(...new Set(matieres(peinte)))).toBeGreaterThanOrEqual(0)
    expect(Math.min(...new Set(matieres(entiere)))).toBe(-1)
    expect(peinte.getAttribute('position')).toBe(entiere.getAttribute('position'))
  })

  it('les belles sont plus rares, mais on les croise toutes', () => {
    const tirage = hasard(5)
    const vues = Object.fromEntries(NOMS.map((nom) => [nom, 0]))
    for (let i = 0; i < 5000; i++) vues[choisirUnModele(tirage())]!++
    for (const belle of ['r34', 'supra', 'sportive']) {
      expect(vues[belle]).toBeGreaterThan(100)
      expect(vues[belle]).toBeLessThan(vues.citadine! / 2)
    }
  })
})
