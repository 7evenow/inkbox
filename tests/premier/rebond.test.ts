import { expect, test } from 'vitest'
import { Rebond } from '../../src/persos/premier/affichage/rebond'

test('la masse d’encre rebondit sans à-coup, et touche à chaque tour', () => {
  const rebond = new Rebond()
  const dt = 1 / 60
  let avant = rebond.retrouver(0, 0)
  let [touches, plusHaut, saut] = [0, 0, 0]
  for (let i = 0; i < 180; i++) {
    rebond.avancer(true, 21, dt)
    const ici = rebond.retrouver(0, 0)
    saut = Math.max(saut, Math.abs(ici.haut - avant.haut), Math.abs(ici.ecrase - avant.ecrase) / 2)
    plusHaut = Math.max(plusHaut, ici.haut)
    if (rebond.touche) touches++
    avant = ici
  }
  expect(touches).toBe(5)
  expect(plusHaut).toBeGreaterThan(0.9)
  expect(saut).toBeLessThan(0.17)
})
