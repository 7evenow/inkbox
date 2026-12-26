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
    const { descente, allure } = robot.jeu.pouvoirs.reglages.planer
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
    expect(robot.jusqua(() => mouvement(robot) !== 'planer', 3)).toBeCloseTo(robot.jeu.pouvoirs.reglages.planer.duree, 1)
    robot.jouer(0.2)
    expect(mouvement(robot)).toBe('chute')
    robot.jusqua(() => robot.corps.auSol)
    robot.jouer(0.1)
    expect(robot.jeu.pouvoirs.jets).toBe(robot.jeu.pouvoirs.reglages.planer.duree)
  })

  it('le pose en douceur : ses jambes ne cassent pas, il ne roule pas', () => {
    const robot = enLAir(12)
    robot.jusqua(() => robot.corps.y < 5)
    robot.jeu.ordres.sautGarde = false
    // Il relâche, puis reprend : les jets repartent.
    robot.jouer(0.1)
    robot.jeu.ordres.sautGarde = true
    robot.jeu.pouvoirs.jets = 9
    robot.jusqua(() => robot.corps.auSol)
    robot.jouer(0.02)
    expect(mouvement(robot)).toBe('course')
  })

  /** Il court, saute, et garde Espace. */
  function saute(): Robot {
    const robot = new Robot()
    robot.jeu.diriger(0, 1)
    robot.jouer(1.5)
    robot.jeu.presser('saut')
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
    robot.presser()
    robot.pas()
    expect(mouvement(robot)).toBe('second saut')
    robot.jeu.ordres.sautGarde = true
    robot.jusqua(() => mouvement(robot) === 'planer', 1.2)
  })

  it('son second saut attend qu’il lâche Espace : gardé, ce sont ses jets qui partent', () => {
    const robot = saute()
    robot.jouer(0.35)
    robot.jeu.presser('saut')
    robot.jouer(0.05)
    expect(mouvement(robot)).toBe('saut')
    robot.jeu.ordres.sautGarde = false
    robot.pas()
    expect(mouvement(robot)).toBe('second saut')
  })

  it('un grand saut reste le même s’il lâche Espace au sommet', () => {
    const robot = saute()
    robot.jusqua(() => {
      if (robot.corps.vy <= 0) robot.jeu.ordres.sautGarde = false
      expect(mouvement(robot)).not.toBe('planer')
      return robot.corps.auSol
    })
  })

  /** Il saute d'un appui bref, puis rappuie en l'air et garde. */
  function rappuie(attente: number): Robot {
    const robot = saute().jouer(0.08)
    robot.jeu.ordres.sautGarde = false
    robot.jouer(attente)
    robot.jeu.presser('saut')
    robot.jeu.ordres.sautGarde = true
    return robot
  }

  it('Espace repris en l’air et gardé : il plane, et son second saut lui reste', () => {
    for (const attente of [0.02, 0.08, 0.15, 0.25]) {
      const robot = rappuie(attente)
      robot.jusqua(() => {
        expect(mouvement(robot)).not.toBe('second saut')
        return mouvement(robot) === 'planer'
      }, 0.16)
      expect(robot.jeu.sautsEnLAir).toBe(1)
      // Au ras du sol, un appui bref attend plutôt le rebond.
      if (attente > 0.2) continue
      robot.presser()
      robot.pas()
      expect(mouvement(robot)).toBe('second saut')
    }
  })

  it('Espace repris en l’air d’un appui bref : un second saut, pas de jets', () => {
    const robot = rappuie(0.2)
    robot.jouer(0.08)
    robot.jeu.ordres.sautGarde = false
    robot.pas()
    expect(mouvement(robot)).toBe('second saut')
    robot.jusqua(() => {
      expect(mouvement(robot)).not.toBe('planer')
      return robot.corps.auSol
    })
  })

  it('le sol, le fouet et le rail rendent les jets et le second saut ensemble', () => {
    const vide = (robot: Robot) => {
      robot.jeu.pouvoirs.jets = robot.jeu.sautsEnLAir = 0
    }
    const plein = ({ jeu }: Robot) => expect([jeu.pouvoirs.jets, jeu.sautsEnLAir]).toEqual([jeu.pouvoirs.reglages.planer.duree, 1])

    const sol = enLAir(3)
    vide(sol)
    sol.jusqua(() => sol.corps.auSol)
    plein(sol)

    const mur = new Robot(terrainVague({ forme: 'boite', x: 0, y: 0, z: 20, largeur: 30, hauteur: 30, profondeur: 2, matiere: 'mur' }))
    mur.jeu.diriger(0, 1)
    mur.jusqua(() => mur.corps.z > 16)
    mur.presser()
    mur.pas()
    vide(mur)
    mur.jusqua(() => mouvement(mur) === 'grimpe', 1)
    plein(mur)

    const rail = enLAir(6, false)
    vide(rail)
    rail.jeu.pouvoirs.gardes.rail = true
    rail.jeu.presser('rail')
    rail.pas()
    expect(mouvement(rail)).toBe('rail')
    plein(rail)
  })
})
