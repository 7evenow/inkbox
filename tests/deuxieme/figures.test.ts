import { describe, expect, it } from 'vitest'
import { mainsQuiPoussent } from '../../src/persos/deuxieme/affichage/bras'
import { jetee, rebond, relance } from '../../src/persos/deuxieme/affichage/figures'

describe('ses mains', () => {
  it('celle qui pousse est du côté qu’elle quitte, et les deux la font monter', () => {
    expect(mainsQuiPoussent(1, 0, 0)).toEqual([-1])
    expect(mainsQuiPoussent(-1, 0, 0)).toEqual([1])
    expect(mainsQuiPoussent(0, 0, 0)).toEqual([1, -1])
  })
})

describe('ses figures', () => {
  it('rien ne la tourne quand elle va tout droit', () => {
    for (const duree of [0.3, 0.8, 1.2]) {
      for (const droite of [false, true]) {
        const { nom, part } = jetee(duree, 0.1, droite)
        expect(nom).toMatch(/^(Jetee|Bond)/)
        expect(part).toBe(0)
        expect(rebond(0.1, droite).nom).toMatch(/^Saut de mains/)
      }
    }
  })

  it('plus l’explosion la dévie, plus une seule main pousse, celle du dehors', () => {
    const [peu, beaucoup] = [jetee(0.8, 0.4, true), jetee(0.8, 0.9, true)]
    expect(peu.part).toBeGreaterThan(0)
    expect(beaucoup.part).toBe(1)
    expect(jetee(0.8, -0.9, true).virage).not.toBe(beaucoup.virage)
    expect(relance(-0.9, true).nom).not.toBe(relance(0.9, true).nom)
    expect(rebond(1.4, true).nom).toMatch(/^Roue/)
  })

  it('elle ne se retourne que pour repartir en arrière', () => {
    expect(jetee(0.8, 3, true).nom).toMatch(/^Volte/)
    expect(jetee(0.8, 1.5, true).nom).not.toMatch(/^Volte/)
  })
})
