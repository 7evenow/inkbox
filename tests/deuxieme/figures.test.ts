import { Quaternion, Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { Assiette } from '../../src/persos/deuxieme/affichage/assiette'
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
  it('c’est le souffle qui la fait tourner : par-dessus elle-même quand sa route monte ou descend, autour de sa route à plat', () => {
    for (const droite of [false, true]) {
      expect(jetee(0.8, 0.1, droite, false, 0.5)).toMatchObject({ nom: expect.stringMatching(/^Culbute/), part: 0, salto: 1 })
      expect(jetee(0.8, 0.1, droite, false, -0.5)).toMatchObject({ nom: expect.stringMatching(/^Culbute/), salto: 1 })
      expect(jetee(0.8, 0.1, droite)).toMatchObject({ nom: expect.stringMatching(/^Toupie/), part: 0, vrille: droite ? -1 : 1 })
    }
  })

  it('un saut trop court ne la fait pas tourner', () => {
    for (const droite of [false, true]) {
      const { nom, part, salto, vrille } = jetee(0.3, 0.1, droite)
      expect(nom).toMatch(/^Bond/)
      expect([part, salto, vrille]).toEqual([0, undefined, undefined])
      expect(rebond(0.1, droite).nom).toMatch(/^Saut de mains/)
    }
  })

  it('plus l’explosion la dévie, plus une seule main pousse, celle du dehors', () => {
    const [peu, beaucoup] = [jetee(0.8, 0.4, true), jetee(0.8, 0.9, true)]
    expect(peu.part).toBeGreaterThan(0)
    expect(beaucoup.part).toBeGreaterThan(peu.part)
    expect(jetee(0.8, -0.9, true).virage).not.toBe(beaucoup.virage)
    expect(relance(-0.9, true).nom).not.toBe(relance(0.9, true).nom)
    expect(rebond(1.4, true).nom).toMatch(/^Roue/)
  })

  it('de loin, la première explosion la renverse, et la seconde finit son tour', () => {
    expect(jetee(1.2, 0.1, true, true).nom).toMatch(/^Renversee/)
    expect(relance(0.1, true).nom).toMatch(/^Relancee/)
  })

  it('une seule main la fait rouler d’un tour entier, et elle finit droite', () => {
    const assiette = new Assiette()
    const penchee = () => {
      const tour = new Quaternion()
      assiette.coucher(tour)
      return new Vector3(0, 1, 0).applyQuaternion(tour).y
    }
    assiette.vrille.lancer(1, 0.5)
    let plusBas = 1
    for (let i = 0; i < 40; i++) {
      assiette.avancer(0, 0, 1 / 60)
      plusBas = Math.min(plusBas, penchee())
    }
    expect(plusBas).toBeLessThan(-0.9)
    expect(penchee()).toBeCloseTo(1)
  })

  it('elle ne se retourne que pour repartir en arrière', () => {
    expect(jetee(0.8, 3, true).nom).toMatch(/^Volte/)
    expect(jetee(0.8, 1.5, true).nom).not.toMatch(/^Volte/)
  })
})
