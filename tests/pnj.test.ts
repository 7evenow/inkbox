import { beforeAll, describe, expect, it } from 'vitest'
import { Moule, mouvementsDeBase } from '../src/affichage/moule'
import { hasard } from '../src/commun/maths'
import { PNJ } from '../src/pnj/apparence'
import { habiller, habillerLeCommercant } from '../src/pnj/garde-robe'
import { gestesDe } from '../src/pnj/gestes'

const GENS = [...Array.from({ length: 400 }, (_, n) => habiller(hasard(n + 1))), habillerLeCommercant()]

describe('les PNJ', () => {
  let moule: Moule
  beforeAll(async () => {
    moule = await Moule.entier(PNJ, await mouvementsDeBase())
  })

  it('ne portent que des pièces qui existent, et toutes servent à quelqu’un', () => {
    const connues = new Set(moule.pieces.flatMap(({ formes }) => formes))
    const portees = new Set(GENS.flatMap(({ pieces }) => pieces))
    expect([...portees].filter((nom) => !connues.has(nom))).toEqual([])
    expect([...connues].filter((nom) => !portees.has(nom))).toEqual([])
  })

  it('ont chacun une tête, un haut et un bas, et restent deux fois plus légers qu’un mannequin', () => {
    for (const { pieces, teintes } of GENS) {
      const corps = moule.composer(pieces, teintes)
      const noms = corps.pieces.map(({ nom }) => nom)
      for (const voulu of [/^Tete/, /^(Cheveux|Bonnet|Casquette|Bob)/, /^Torse/, /^(Pantalon|Jupe)/, /^Chaussures/, /^Dessin_.*_encre/]) expect(noms.some((nom) => voulu.test(nom)), `${pieces.join(' ')} : ${voulu}`).toBe(true)
      expect(corps.pieces.reduce((somme, { triangles }) => somme + triangles.length / 3, 0)).toBeLessThan(18_500)
    }
  })

  it('sont tous différents', () => {
    expect(new Set(GENS.map(({ pieces, teintes }) => JSON.stringify([pieces, teintes]))).size).toBe(GENS.length)
  })

  it('ont tous les gestes dont ils ont besoin', () => {
    for (const nom of new Set(GENS.flatMap(({ manie }) => gestesDe(manie)))) {
      expect(moule.animations.has(nom), nom).toBe(true)
      expect(moule.infos[nom]!.duree, nom).toBeGreaterThan(0)
    }
  })
})
