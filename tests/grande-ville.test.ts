import { describe, expect, it } from 'vitest'
import { hasard } from '../src/commun/maths'
import { Prises } from '../src/simulation/prises'
import { Terrain } from '../src/simulation/terrain'
import { salleEssai } from '../src/ville/salle-essai'
import { grandeVille } from './grande-ville'

const chronometrer = (faire: () => void): number => {
  const debut = performance.now()
  faire()
  return performance.now() - debut
}

describe('une très grande ville', () => {
  const [petite, grande] = [grandeVille(1), grandeVille(12)]
  const [terrain, immense] = [new Terrain(petite.elements), new Terrain(grande.elements)]

  it('un rayon touche la même chose que s’il regardait toute la ville', () => {
    const tirage = hasard(11)
    const ville = salleEssai()
    const terrain = new Terrain(ville.elements)
    const seuls = ville.elements.map((element) => new Terrain([element])).filter((seul) => seul.solides.length > 0)
    let touches = 0
    for (let i = 0; i < 1200; i++) {
      const [x, y, z] = [(tirage() - 0.7) * 260, tirage() * 40 - 6, (tirage() - 0.4) * 260]
      const cap = i % 9 ? tirage() * 2 * Math.PI : (Math.floor(tirage() * 4) * Math.PI) / 2
      const pente = i % 40 ? (tirage() - 0.5) * 2.6 : Math.PI / 2
      const [dx, dy, dz] = [Math.sin(cap) * Math.cos(pente), Math.sin(pente), Math.cos(cap) * Math.cos(pente)]
      const longueur = 2 + tirage() * 90
      const vu = terrain.rayon(x, y, z, dx, dy, dz, longueur)
      // Le même, un solide à la fois : rien ne peut lui échapper.
      const attendu = Math.min(...seuls.map((seul) => seul.rayon(x, y, z, dx, dy, dz, longueur)?.distance ?? Infinity))
      if (vu) touches++
      expect(vu?.distance ?? Infinity).toBeCloseTo(attendu, 9)
    }
    expect(touches).toBeGreaterThan(200)
  })

  it('les prises proches sont toutes là, où qu’il aille', () => {
    const prises = new Prises(salleEssai().elements)
    const toutes = new Set<(typeof prises.aretes)[number]>()
    for (let x = -400; x <= 400; x += 50)
      for (let z = -400; z <= 400; z += 50) {
        prises.suivre(x, z)
        for (const bord of prises.aretes) toutes.add(bord)
      }
    const tirage = hasard(3)
    let [x, z, vues] = [0, 0, 0]
    for (let i = 0; i < 300; i++) {
      x += (tirage() - 0.52) * 22
      z += (tirage() - 0.48) * 22
      prises.suivre(x, z)
      const la = new Set(prises.aretes)
      const proches = [...toutes].filter((bord) => Math.hypot(bord.x - x, bord.z - z) - bord.demi < 90)
      vues += proches.length
      expect(proches.every((bord) => la.has(bord))).toBe(true)
    }
    expect(vues).toBeGreaterThan(1000)
  })

  it('les règles du jeu n’y coûtent pas plus cher', () => {
    const essayer = (ou: Terrain) => () => {
      for (let i = 0; i < 6000; i++) ou.rayon(0, 1.5, 0, Math.sin(i), 0, Math.cos(i), 12)
    }
    for (const chauffe of [terrain, immense]) essayer(chauffe)()
    const [avant, apres] = [chronometrer(essayer(terrain)), chronometrer(essayer(immense))]
    expect(immense.solides.length).toBeGreaterThan(terrain.solides.length * 100)
    // Un ordinateur occupé peut doubler une mesure. Regarder toute la ville la multiplierait par cent.
    expect(apres).toBeLessThan(avant * 6 + 10)
  })
})
