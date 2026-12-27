import { describe, expect, it } from 'vitest'
import { Attentes, type Claquement } from '../../src/persos/deuxieme/affichage/attentes'

/** Laisse passer ce temps, et note ce qu'elle fait et ce qui claque. */
function laisser(attentes: Attentes, secondes: number) {
  const gestes: string[] = []
  const claquements: Claquement[] = []
  for (let i = 0; i < secondes * 60; i++) {
    const fait = attentes.avancer(1 / 60, () => 3, (claquement) => claquements.push(claquement))
    if (fait && gestes.at(-1) !== fait.nom) gestes.push(fait.nom)
  }
  return { gestes, claquements }
}

describe('ses attentes', () => {
  it('elle attend d’abord, puis fait ses trois gestes l’un après l’autre, et recommence', () => {
    const attentes = new Attentes()
    expect(laisser(attentes, 3.9).gestes).toEqual([])
    const { gestes, claquements } = laisser(attentes, 30)
    expect(gestes).toEqual(['Son poing dans la paume', 'Ses petards', 'Son baillement', 'Son poing dans la paume'])
    // Chaque claquement part une fois par geste : deux, puis cinq, puis aucun, puis de nouveau deux.
    expect(claquements).toHaveLength(9)
  })

  it('dérangée, elle reprend son calme, et son geste suivant est un autre', () => {
    const attentes = new Attentes()
    laisser(attentes, 5)
    attentes.oublier()
    expect(laisser(attentes, 3.9).gestes).toEqual([])
    expect(laisser(attentes, 2).gestes).toEqual(['Son poing dans la paume'])
    laisser(attentes, 3)
    expect(laisser(attentes, 6).gestes).toEqual(['Ses petards'])
  })
})
