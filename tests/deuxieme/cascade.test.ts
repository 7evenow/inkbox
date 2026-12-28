import { expect, it } from 'vitest'
import { Moule } from '../../src/affichage/moule'
import { Perso } from '../../src/affichage/perso'
import { ENNEMI } from '../../src/ennemis/apparence'
import { deuxieme } from '../../src/persos/deuxieme'
import { Cascade } from '../../src/persos/deuxieme/affichage/cascade'

it('anime les deux squelettes sans clips et rend leur pose après le duel ou une interruption', async () => {
  for (const adverse of [false, true]) {
    const moule = await Moule.lire(adverse ? ENNEMI : deuxieme.apparence)
    const corps = new Perso(moule)
    corps.place.position.set(1, 0, -14)
    corps.place.rotation.y = 0.4
    corps.os('brasD').rotateX(0.3)
    const matrices = () => {
      corps.place.updateMatrixWorld(true)
      return corps.modele.getObjectsByProperty('isBone', true).flatMap(os => os.matrixWorld.toArray())
    }
    const avant = matrices()
    expect(avant.length).toBeGreaterThan(200)
    for (const fin of [4.42, 13.15]) {
      const cascade = new Cascade(corps, adverse)
      let sommet = 0
      for (let i = 0; i <= fin * 30; i++) {
        const { y } = cascade.poser(i / 30, -1.6, -11.6, 1 / 30)
        sommet = Math.max(sommet, y)
        expect(matrices().every(Number.isFinite)).toBe(true)
      }
      expect(sommet).toBeGreaterThan(3)
      cascade.liberer()
      expect(matrices()).toEqual(avant)
    }
  }
})
