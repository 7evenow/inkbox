import { describe, expect, it } from 'vitest'
import { terrainVague } from './robots'
import { Robot } from './deuxieme/robots'

/** Projeté vers +z depuis l'origine, avec ou sans mur à 4 m : où il s'arrête. */
function ouIlTombe(mur: boolean): number {
  const robot = new Robot(terrainVague(...(mur ? [{ forme: 'boite' as const, x: 0, y: 0, z: 4.5, largeur: 4, hauteur: 3, profondeur: 1, matiere: 'mur' as const }] : [])))
  const { jeu, corps } = robot
  corps.placer(0, 0, 0, Math.PI)
  jeu.pouvoirs.encaisser(jeu, 0, 1, 1, 'bascule')
  robot.jouer(3)
  return corps.z
}

describe('encaisser', () => {
  it('projeté vers un mur, il tombe assez loin de lui pour que la caméra le garde en vue', () => {
    expect(ouIlTombe(false)).toBeGreaterThan(3)
    // La face du mur est à 4 m : il lui en reste plus de 2.
    expect(ouIlTombe(true)).toBeLessThan(2)
  })
})
