import { describe, expect, it } from 'vitest'
import { bloc, immeuble } from '../../src/ville/formes'
import { Robot, terrainVague } from './robots'

/** Il court vers +z, Maj gardé. */
function enEncre(robot: Robot): Robot {
  robot.jeu.diriger(0, 1)
  robot.jeu.pouvoirs.gardes.encre = true
  return robot
}

const allure = ({ corps }: Robot): number => Math.hypot(corps.vx, corps.vy, corps.vz)

describe('la course d’encre', () => {
  it('file bien plus vite, tant que Maj est gardé, puis revient à la course normale', () => {
    const robot = enEncre(new Robot())
    robot.jouer(0.5)
    expect(robot.jeu.pouvoirs.liquide).toBe(true)
    expect(robot.corps.vitesse).toBeCloseTo(robot.jeu.pouvoirs.reglages.pouvoirs.encre, 1)
    robot.jeu.pouvoirs.gardes.encre = false
    robot.pas()
    robot.pas()
    expect(robot.jeu.pouvoirs.liquide).toBe(false)
    expect(robot.jeu.mouvement).toBe('course')
    expect(robot.corps.vitesse).toBeGreaterThan(20)
    robot.jouer(1.5)
    expect(robot.corps.vitesse).toBeLessThan(13)
  })

  it('freine puis repart dans l’autre sens', () => {
    const robot = enEncre(new Robot())
    robot.jouer(1)
    const { x } = robot.corps
    robot.jeu.diriger(0, -1)
    robot.jouer(0.7)
    expect(robot.corps.vz).toBeLessThan(-20)
    expect(Math.abs(robot.corps.x - x)).toBeLessThan(0.05)
  })

  it('monte une façade de 30 m tout droit sans ralentir, puis s’envole au-dessus du toit et y retombe', () => {
    const robot = enEncre(new Robot(terrainVague(...immeuble([0, 0, 30], [20, 30, 30]))))
    const { corps, jeu } = robot
    robot.jusqua(() => jeu.mouvement === 'mur d’encre', 3)
    let plusLent = Infinity
    const temps = robot.jusqua(() => {
      plusLent = Math.min(plusLent, allure(robot))
      return jeu.mouvement !== 'mur d’encre'
    }, 3)
    expect(plusLent).toBeGreaterThan(20)
    expect(temps).toBeLessThan(1.6)
    // Son élan l'emporte : ni pause sur le bord, ni pied posé.
    expect(corps.vy).toBeGreaterThan(20)
    let sommet = 0
    robot.jusqua(() => {
      sommet = Math.max(sommet, corps.y)
      expect(jeu.pouvoirs.liquide).toBe(true)
      expect(jeu.mouvement).not.toBe('hisser')
      return corps.auSol
    }, 4)
    expect(sommet).toBeGreaterThan(35)
    expect(corps.y).toBeCloseTo(30, 1)
    robot.jouer(0.4)
    expect(jeu.mouvement).toBe('course d’encre')
  })

  it('file le long d’un mur, sans fin, et monte ou descend selon la direction', () => {
    const robot = enEncre(new Robot(terrainVague(...bloc(6, 60, 10, 20, 200))))
    const { corps, jeu } = robot
    corps.placer(0.5, 0, -20, 0)
    // Vers le mur, en biais : il passe du sol au mur.
    jeu.diriger(0.6, 0.8)
    robot.jusqua(() => jeu.mouvement === 'mur d’encre' && corps.y > 4, 3)
    jeu.diriger(0, 1)
    robot.jouer(0.4)
    const { y, z } = corps
    robot.jouer(3)
    expect(jeu.mouvement).toBe('mur d’encre')
    expect(Math.abs(corps.y - y)).toBeLessThan(0.1)
    expect(corps.z - z).toBeGreaterThan(60)
    // À l'opposé du mur, il redescend, et continue au sol sans choc ni roulade.
    jeu.diriger(-1, 0)
    robot.relever()
    robot.jusqua(() => corps.auSol, 3)
    robot.jouer(0.1)
    expect(jeu.mouvement).toBe('course d’encre')
    expect(corps.vx).toBeLessThan(-15)
    expect(robot.relever().some(({ nom }) => nom === 'reception' || nom === 'roulade')).toBe(false)
  })

  it('passe d’un mur à l’autre dans un angle rentrant', () => {
    const robot = enEncre(new Robot(terrainVague(...bloc(6, 0, 10, 30, 80), ...bloc(0, 45, 30, 30, 10))))
    const { corps, jeu } = robot
    corps.placer(0.5, 0, -20, 0)
    jeu.diriger(0.6, 0.8)
    robot.jusqua(() => corps.y > 4, 3)
    jeu.diriger(0, 1)
    robot.jusqua(() => jeu.appui.nz < -0.9, 4)
    robot.jouer(0.3)
    expect(jeu.mouvement).toBe('mur d’encre')
    expect(corps.vy).toBeGreaterThan(18)
  })

  it('Espace le fait sauter du mur, Ctrl ou Maj lâché le font décrocher', () => {
    for (const fin of ['espace', 'ctrl', 'maj'] as const) {
      const robot = enEncre(new Robot(terrainVague(...immeuble([0, 0, 30], [20, 40, 30]))))
      const { corps, jeu } = robot
      robot.jusqua(() => jeu.mouvement === 'mur d’encre' && corps.y > 8, 4)
      if (fin === 'espace') jeu.presser('saut')
      if (fin === 'ctrl') jeu.ordres.glisseGarde = true
      if (fin === 'maj') jeu.pouvoirs.gardes.encre = false
      robot.jouer(0.12)
      expect(jeu.mouvement).not.toBe('mur d’encre')
      if (fin === 'espace') expect(corps.vz).toBeLessThan(-5)
      if (fin === 'maj') expect(corps.vy).toBeLessThan(12)
    }
  })

  it('passe les obstacles bas sans perdre son allure', () => {
    for (const [hauteur, profondeur] of [[0.9, 0.5], [1.4, 1], [1.4, 8]] as const) {
      const robot = enEncre(new Robot(terrainVague(...bloc(0, 20, 8, hauteur, profondeur))))
      let lent = Infinity
      robot.jouer(0.5)
      robot.jusqua(() => {
        lent = Math.min(lent, robot.corps.vitesse)
        return robot.corps.z > 32
      }, 3)
      expect(lent, `${hauteur} m`).toBeGreaterThan(15)
    }
  })

  it('l’élan des sauts en profite, et l’encre reste en l’air', () => {
    const robot = enEncre(new Robot())
    robot.jouer(0.6)
    const { z } = robot.corps
    robot.jeu.presser('saut')
    robot.jeu.ordres.sautGarde = true
    robot.pas()
    robot.jusqua(() => {
      expect(robot.jeu.pouvoirs.liquide).toBe(true)
      return robot.corps.auSol
    }, 3)
    expect(robot.corps.z - z).toBeGreaterThan(14)
  })
})
