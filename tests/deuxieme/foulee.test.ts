/** Ses pieds tiennent le sol : ce qu'un pied posé parcourt sur la route, par seconde de course, et le même pied au même moment d'une allure à l'autre. */
import { describe, expect, it } from 'vitest'
import { Foulee } from '../../src/affichage/foulee'
import { CorpsCommun } from '../../src/affichage/corps-commun'
import { filmer, moule } from './filmer'

const PAR_SECONDE = 240
/** En mètres par seconde de course. */
function glisse(force: number, de: number, duree: number): number {
  const images = filmer(duree, (robot) => robot.jeu.diriger(0, force), { ips: PAR_SECONDE })
  let somme = 0
  for (let i = 1; i < images.length; i++) {
    const [avant, ici] = [images[i - 1]!, images[i]!]
    if (ici.t <= de) continue
    for (const pied of ['pointeG', 'pointeD'] as const) if (ici.ville[pied].y < 0.045) somme += Math.hypot(ici.ville[pied].x - avant.ville[pied].x, ici.ville[pied].z - avant.ville[pied].z)
  }
  return somme / (duree - de)
}

describe('sa foulée', () => {
  // Sans elle : 0,27 en marchant, 0,86 au trot, 1,38 en course et 1,5 au sprint.
  it.each([['marche', 0.2, 0.6, 3, 0.16], ['trot', 0.6, 0.6, 2.5, 0.35], ['course', 0.89, 0.6, 2.5, 0.6], ['sprint', 1, 2.5, 4, 0.85]] as const)('glisse deux fois moins : %s', (_, force, de, duree, permis) => {
    expect(glisse(force, de, duree)).toBeLessThan(permis)
  })

  it('reprend sa course au moment qui ressemble à ses jambes', () => {
    const corps = new CorpsCommun(moule)
    corps.place.updateMatrixWorld(true)
    const foulee = new Foulee(corps)
    foulee.retenir(1 / 60)
    expect(foulee.reprendre('Course')).toBeGreaterThanOrEqual(0)
    expect(foulee.reprendre('Course')).toBeLessThan(1)
    expect(foulee.decaler('Course', 'Course')).toBe(0)
  })
})
