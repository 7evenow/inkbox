import { expect, it } from 'vitest'
import { MANNEQUIN } from '../src/affichage/mannequin'
import { Moule, mouvementsDeBase } from '../src/affichage/moule'
import { habiller } from '../src/affichage/rue/garde-robe'
import { hasard } from '../src/commun/maths'

it('deux cents passants tirés au hasard sont tous entiers, légers et différents', async () => {
  const moule = await Moule.lire(MANNEQUIN, await mouvementsDeBase())
  const lourd = moule.pieces.reduce((somme, { triangles }) => somme + triangles.length / 3, 0)
  const vus = new Set<string>()
  for (let n = 0; n < 200; n++) {
    const { corps, allure } = habiller(moule, hasard(n + 1))
    const { position, normal, skinWeight, matiere } = corps.sommets.attributes
    for (const { array } of [position!, normal!, skinWeight!]) if (!array.every(Number.isFinite)) throw new Error(`Passant ${n} : un sommet est perdu`)
    for (let i = 0; i < skinWeight!.count; i++) {
      const somme = skinWeight!.getX(i) + skinWeight!.getY(i) + skinWeight!.getZ(i) + skinWeight!.getW(i)
      if (Math.abs(somme - 1) > 1e-4) throw new Error(`Passant ${n} : un sommet n'est pas bien porté`)
    }
    expect(Math.max(...matiere!.array)).toBeLessThan(corps.couleurs.uClair.value.length)
    expect(corps.pieces[0]!.triangles.length / 3).toBeLessThan(lourd / 4)
    expect(allure.taille).toBeGreaterThan(0.85)
    vus.add(`${position!.count} ${corps.couleurs.uClair.value.map((ton) => ton.toArray().map((v) => v.toFixed(2)).join()).join(' ')}`)
  }
  expect(vus.size).toBe(200)
})
