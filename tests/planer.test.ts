import { describe, expect, it } from 'vitest'
import { Robot, terrainVague } from './robots'

/** En l'air à cette hauteur, il avance, Espace gardé ou non. */
function enLAir(hauteur: number, garde = true): Robot {
  const robot = new Robot()
  robot.jeu.diriger(0, 1)
  robot.jouer(1.2)
  robot.corps.y = hauteur
  robot.corps.quitterLeSol()
  robot.jeu.ordres.sautGarde = garde
  return robot
}
const mouvement = (robot: Robot) => robot.jeu.mouvement

describe('planer', () => {
  it('freine sa chute tant qu’Espace est gardé, et le porte en avant', () => {
    const robot = enLAir(12)
    robot.jusqua(() => mouvement(robot) === 'planer', 0.5)
    robot.jouer(0.4)
    const { descente, allure } = robot.reglages.planer
    expect(-robot.corps.vy).toBeCloseTo(descente, 1)
    expect(robot.corps.vitesse).toBeGreaterThanOrEqual(allure - 0.1)
    robot.jeu.ordres.sautGarde = false
    robot.pas()
    expect(mouvement(robot)).toBe('chute')
  })

  it('va bien plus loin qu’en tombant', () => {
    const distance = (garde: boolean) => {
      const robot = enLAir(8, garde)
      const { z } = robot.corps
      robot.jusqua(() => robot.corps.auSol)
      return robot.corps.z - z
    }
    expect(distance(true)).toBeGreaterThan(distance(false) + 8)
  })

  it('les jets s’épuisent, et le sol les rend', () => {
    const robot = enLAir(40)
    robot.jusqua(() => mouvement(robot) === 'planer', 0.5)
    expect(robot.jusqua(() => mouvement(robot) !== 'planer', 3)).toBeCloseTo(robot.reglages.planer.duree, 1)
    robot.jouer(0.2)
    expect(mouvement(robot)).toBe('chute')
    robot.jusqua(() => robot.corps.auSol)
    robot.jouer(0.1)
    expect(robot.jeu.jets).toBe(robot.reglages.planer.duree)
  })

  it('le pose en douceur : ses jambes ne cassent pas, il ne roule pas', () => {
    const robot = enLAir(12)
    robot.jusqua(() => robot.corps.y < 5)
    robot.jeu.ordres.sautGarde = false
    // Il relâche, puis reprend : les jets repartent.
    robot.jouer(0.1)
    robot.jeu.ordres.sautGarde = true
    robot.jeu.jets = 9
    robot.jusqua(() => robot.corps.auSol)
    robot.jouer(0.02)
    expect(mouvement(robot)).toBe('course')
  })

  /** Il court, saute, et garde Espace. */
  function saute(): Robot {
    const robot = new Robot()
    robot.jeu.diriger(0, 1)
    robot.jouer(1.5)
    robot.jeu.demanderSaut()
    robot.jeu.ordres.sautGarde = true
    robot.pas()
    return robot
  }

  it('dès le premier saut, sans toucher au second', () => {
    const robot = saute()
    robot.jusqua(() => mouvement(robot) === 'planer', 0.8)
    expect(robot.corps.y).toBeGreaterThan(1.3)
    expect(robot.jeu.sautsEnLAir).toBe(1)
    // En planant, son second saut lui reste, et il replane après.
    robot.jeu.demanderSaut()
    robot.pas()
    expect(mouvement(robot)).toBe('second saut')
    robot.jusqua(() => mouvement(robot) === 'planer', 1.2)
  })

  it('un grand saut reste le même s’il lâche Espace au sommet', () => {
    const robot = saute()
    robot.jusqua(() => {
      if (robot.corps.vy <= 0) robot.jeu.ordres.sautGarde = false
      expect(mouvement(robot)).not.toBe('planer')
      return robot.corps.auSol
    })
  })

  it('ses jets reviennent avec le second saut : au sol et à chaque prise', () => {
    const mur = { forme: 'boite', x: 0, y: 0, z: 40, largeur: 30, hauteur: 30, profondeur: 2, matiere: 'mur' } as const
    const robot = new Robot(terrainVague(mur))
    robot.jeu.diriger(0, 1)
    robot.corps.y = 14
    robot.corps.quitterLeSol()
    robot.jeu.ordres.sautGarde = true
    let rendus = 0
    let avant = { sauts: 0, jets: 0 }
    robot.jouer(8, (temps) => {
      const { sautsEnLAir: sauts, jets } = robot.jeu
      const plein = jets === robot.reglages.planer.duree
      if (sauts > avant.sauts) {
        rendus++
        expect(plein).toBe(true)
      }
      if (jets > avant.jets) expect(sauts).toBe(robot.reglages.saut.enLAir)
      avant = { sauts, jets }
      if (Math.round(temps * 120) % 100 === 60) robot.jeu.demanderSaut()
    })
    expect(rendus).toBeGreaterThan(1)
  })

  it('après un second saut gardé, il plane', () => {
    const robot = new Robot()
    robot.jeu.diriger(0, 1)
    robot.jouer(1.5)
    robot.jeu.demanderSaut()
    robot.jeu.ordres.sautGarde = true
    robot.jouer(0.35)
    robot.jeu.demanderSaut()
    robot.jusqua(() => mouvement(robot) === 'planer', 1.2)
  })
})
