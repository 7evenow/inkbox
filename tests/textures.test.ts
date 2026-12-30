import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { calculer, COUCHES } from '../src/affichage/textures'

const NUANCEUR = readFileSync(new URL('../src/affichage/nuanceurs/textures.glsl', import.meta.url), 'utf8')

describe('textures du décor', () => {
  it('donne aux nuanceurs les mêmes couches, et les mêmes mesures', () => {
    const lues = [.../const vec2 MESURES\[\d+\] = vec2\[\d+\]\((.*)\);/.exec(NUANCEUR)![1]!.matchAll(/vec2\(([^)]*)\)/g)].map(([, mesures]) => {
      const [large, haut = large] = mesures!.split(',').map(Number)
      return [large, haut]
    })
    expect(lues).toEqual(COUCHES.map(({ large, haut }) => [large, haut]))
  })

  it('se répète sans couture', () => {
    const cote = 128
    for (const couche of COUCHES) {
      const image = calculer(couche, cote)
      // La peinture saute-t-elle plus d'un bord à l'autre qu'entre deux colonnes voisines ?
      const ecart = (a: number, b: number): number => {
        let somme = 0
        for (let j = 0; j < cote; j++) somme += Math.abs(image[(j * cote + a) * 4 + 2]! - image[(j * cote + b) * 4 + 2]!)
        return somme / cote
      }
      const voisines = Math.max(...Array.from({ length: cote - 1 }, (_, i) => ecart(i, i + 1)))
      expect(ecart(cote - 1, 0), couche.nom).toBeLessThanOrEqual(voisines)
    }
  })
})
