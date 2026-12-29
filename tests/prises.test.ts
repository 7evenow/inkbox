import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import * as DUEL from '../src/cinematique/duel/partition'
import * as MUE from '../src/cinematique/mue/partition'
import { placer } from '../src/cinematique/duel/duel'
import { prisesDesPlans } from '../src/cinematique/duel/prises'
import { Camera } from '../src/cinematique/film/prises'
import type { AncreDePrise, Prise } from '../src/cinematique/film/format'

const ancreDe = (P: typeof DUEL | typeof MUE) => function ancre(nom: AncreDePrise, t: number, sortie: THREE.Vector3): THREE.Vector3 {
  if (nom === 'lui' || nom === 'elle') {
    placer(P.ARENE, P.CHEMINS[nom], t, sortie)
    return sortie
  }
  if (nom === 'deux') return sortie.copy(ancre('lui', t, new THREE.Vector3())).add(ancre('elle', t, new THREE.Vector3())).multiplyScalar(0.5)
  return sortie.set(P.ARENE.x, P.ARENE.y, P.ARENE.z)
}

describe('les prises', () => {
  it.each([['le duel', DUEL], ['la mue', MUE]] as const)('%s : les plans dits en prises montrent la même image', (_, P) => {
    const camera = new Camera(prisesDesPlans(P as typeof DUEL), P.ARENE.y - 100)
    const ancre = ancreDe(P as typeof DUEL)
    const monde = ([a, h, b]: readonly number[]) => new THREE.Vector3(P.ARENE.x + a!, P.ARENE.y + h!, P.ARENE.z + b!)
    const ici = (t: number) => {
      const un = (qui: 'lui' | 'elle'): [number, number, number] => {
        const p = ancre(qui, t, new THREE.Vector3())
        return [p.x - P.ARENE.x, p.y - P.ARENE.y, p.z - P.ARENE.z]
      }
      return { lui: un('lui'), elle: un('elle') }
    }
    for (let t = 0; t < P.FIN; t += 0.093) {
      const rang = P.PLANS.reduce((r, p, i) => (p.de <= t ? i : r), 0)
      const plan = P.PLANS[rang]!
      const u = Math.min(1, Math.max(0, (t - plan.de) / ((P.PLANS[rang + 1]?.de ?? P.FIN) - plan.de)))
      const lire = (v: typeof plan.vise) => monde(typeof v === 'function' ? v(ici(t)) : v)
      const oeil = lire(plan.oeil)
      if (plan.puis) oeil.lerp(lire(plan.puis), u * u * (3 - 2 * u))
      const cadre = camera.cadrer(t, 0, false, ancre)
      expect(cadre.oeil.distanceTo(oeil), `œil à ${t}`).toBeLessThan(0.002)
      expect(cadre.vise.distanceTo(lire(plan.vise)), `visée à ${t}`).toBeLessThan(0.002)
      expect(cadre.champ).toBeCloseTo(plan.champ)
    }
  })

  it('une coupe tient la prise d’avant jusqu’à elle, et l’allure dit comment on arrive', () => {
    const cle = (t: number, a: number, plus: Partial<Prise> = {}): Prise => ({ t, oeil: ['monde', a, 1, 0], vise: ['monde', 0, 0, 0], champ: 40, ...plus })
    const camera = new Camera([cle(0, 0), cle(2, 4, { allure: 'droite' }), cle(3, 10, { coupe: true })], -100)
    const x = (t: number) => camera.cadrer(t, 0, false, (_, __, s) => s.set(0, 0, 0)).oeil.x
    expect(x(0.5)).toBeCloseTo(1)
    expect(x(2.9)).toBeCloseTo(4)
    expect(x(3)).toBeCloseTo(10)
  })
})
