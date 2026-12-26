import { describe, expect, it } from 'vitest'
import { chercherUnBord } from '../../src/persos/premier/simulation/pouvoirs/bord'
import { DEMI_LARGEUR, enZ, PREMIERE, TOUR } from '../../src/ville/avenue'
import { salleEssai } from '../../src/ville/salle-essai'
import { Robot } from './robots'

/** Les bords qu'il vise l'un après l'autre, de la terrasse à la tour. `rebond` : il s'en propulse. */
const ETAPES = [
  { x: 0, y: PREMIERE.haut, z: enZ(PREMIERE.de), rebond: false },
  { x: DEMI_LARGEUR, y: 22, z: enZ(60), rebond: true },
  { x: DEMI_LARGEUR, y: 30, z: enZ(98), rebond: true },
  { x: 7, y: TOUR.haut, z: enZ(TOUR.de), rebond: false },
]

describe('l’avenue', () => {
  it('se remonte au fouet, de la terrasse au sommet de la tour', () => {
    const robot = new Robot(salleEssai())
    const { corps, jeu } = robot
    corps.placer(0, 0, enZ(-3), Math.PI)
    for (const { x, y, z, rebond } of ETAPES) {
      let parti = false
      robot.jusqua(() => {
        const [ex, ez] = [x - corps.x, z - corps.z]
        const loin = Math.hypot(ex, ez)
        if (!parti) {
          jeu.diriger(ex / loin, ez / loin)
          jeu.regarder(Math.atan2(ex, ez), Math.atan2(y - corps.y - 1.4, loin))
          if (!jeu.pouvoirs.fouetPret || Math.abs((chercherUnBord(jeu)?.y ?? 99) - y) > 0.1) return false
          jeu.presser('fouet')
          robot.pas()
          parti = jeu.mouvement === 'fouet'
          return false
        }
        if (jeu.mouvement === 'catapulte' && rebond && jeu.pouvoirs.fouet.reste < 0.08) jeu.presser('saut')
        if (jeu.mouvement === 'fouet' || jeu.mouvement === 'catapulte') return false
        return rebond ? jeu.mouvement === 'fusée' : corps.auSol
      }, 8)
      expect(corps.y).toBeGreaterThan(y - 0.6)
    }
    expect(corps.z).toBeLessThan(enZ(TOUR.de))
    expect(corps.y).toBeCloseTo(TOUR.haut, 1)
  })
})
