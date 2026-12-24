import { describe, expect, it } from 'vitest'
import { GESTES, instant, LECTURES, POINTS } from '../src/affichage/formes/trajets'

const lire = (geste: string, cote: 'G' | 'D', u: number, loin = 3) => {
  const vers = instant()
  LECTURES[geste]![cote](u, loin, vers)
  return vers
}
/** Le point le plus loin, vu de dessus : à sa gauche, puis devant. */
const bout = ({ points }: ReturnType<typeof instant>) => {
  const [cote, loin] = points.slice(-3) as [number, number]
  return [Math.sin(cote) * loin, Math.cos(cote) * loin] as const
}

describe('les gestes des tentacules', () => {
  it.each(Object.keys(GESTES))('%s : les poses sont dans l’ordre, avec cinq points chacune', (nom) => {
    for (const poses of [GESTES[nom]!.G, GESTES[nom]!.D]) {
      poses.forEach((pose, i) => {
        expect(pose.points).toHaveLength(POINTS)
        if (i > 0) expect(pose.quand).toBeGreaterThan(poses[i - 1]!.quand)
      })
    }
  })

  it.each(['Tentacules poussent', 'Fouette', 'Pique', 'Attrape'])('%s : finit là où commence la garde, même après une pirouette', (nom) => {
    for (const cote of ['G', 'D'] as const) {
      const [fin, garde] = [bout(lire(nom, cote, 1)), bout(lire('Garde tentacules', cote, 0))]
      expect(fin[0]).toBeCloseTo(garde[0])
      expect(fin[1]).toBeCloseTo(garde[1])
    }
  })

  it('le fouet passe devant lui quand il touche, et va jusqu’à celui qu’il frappe', () => {
    for (const loin of [2, 3, 5]) expect(bout(lire('Fouette', 'D', 0.49, loin))[1]).toBeGreaterThan(loin)
  })

  it('elles ne percent ses bras qu’une fois qu’il s’est ramassé', () => {
    expect(lire('Tentacules poussent', 'G', 0.2).pousse).toBe(0)
    expect(lire('Tentacules poussent', 'G', 0.6).pousse).toBe(1)
  })
})
