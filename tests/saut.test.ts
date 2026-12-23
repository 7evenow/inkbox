import { describe, expect, it } from 'vitest'
import { Robot, terrainVague } from './robots'

/** Un robot qui court déjà à fond. */
function lance(robot = new Robot()): Robot {
  robot.jeu.diriger(0, 1)
  robot.jouer(2.2)
  return robot
}

describe('sauter', () => {
  it('fait un grand saut si Espace est gardé', () => {
    const saut = lance().sauter(1)
    expect(saut.hauteur).toBeCloseTo(1.9, 1)
    expect(saut.longueur).toBeGreaterThan(10.4)
    expect(saut.longueur).toBeLessThan(11.4)
  })

  it('fait un petit saut si Espace est à peine touché', () => {
    const saut = lance().sauter(0.05)
    expect(saut.hauteur).toBeGreaterThan(0.75)
    expect(saut.hauteur).toBeLessThan(1.05)
    expect(saut.longueur).toBeLessThan(6.6)
  })

  it('ne perd pas de vitesse à la réception', () => {
    const robot = lance()
    const avant = robot.corps.vitesse
    robot.sauter(1)
    robot.jouer(0.1)
    expect(robot.corps.vitesse).toBeGreaterThan(avant * 0.99)
  })

  it('accepte un appui juste avant de toucher le sol', () => {
    const robot = lance()
    robot.jeu.demanderSaut()
    robot.jeu.ordres.sautGarde = true
    robot.jusqua(() => robot.corps.vy < 0 && robot.corps.y < 0.9)
    robot.jeu.demanderSaut()
    robot.jusqua(() => robot.corps.auSol, 0.2)
    robot.jouer(0.02)
    expect(robot.jeu.mouvement).toBe('saut')
  })

  it('oublie un appui bien trop tôt', () => {
    const robot = lance()
    robot.jeu.demanderSaut()
    robot.jeu.ordres.sautGarde = true
    robot.jouer(0.3)
    robot.jeu.demanderSaut()
    robot.jusqua(() => robot.corps.auSol)
    robot.jouer(0.05)
    expect(robot.jeu.mouvement).toBe('course')
  })

  const plateforme = () =>
    new Robot({
      ...terrainVague({ forme: 'boite', x: 0, y: 0, z: 0, largeur: 6, hauteur: 5, profondeur: 20, matiere: 'mur' }),
      depart: { x: 0, y: 5, z: 0, cap: 0 },
    })

  it('accepte un appui juste après avoir quitté le bord', () => {
    const robot = plateforme()
    robot.jeu.diriger(0, 1)
    robot.jusqua(() => !robot.corps.auSol)
    robot.jouer(0.08)
    robot.jeu.demanderSaut()
    robot.jouer(0.05)
    expect(robot.corps.vy).toBeGreaterThan(5)
  })

  it('ne saute pas dans le vide longtemps après le bord', () => {
    const robot = plateforme()
    robot.jeu.diriger(0, 1)
    robot.jusqua(() => !robot.corps.auSol)
    robot.jouer(0.2)
    robot.jeu.demanderSaut()
    robot.jouer(0.05)
    expect(robot.corps.vy).toBeLessThan(0)
  })

  it('tombe à une vitesse limitée', () => {
    const robot = new Robot({ ...terrainVague(), depart: { x: 0, y: 200, z: 0, cap: 0 } })
    robot.jouer(3)
    expect(robot.corps.vy).toBeCloseTo(-27)
  })

  it('corrige sa trajectoire en l’air', () => {
    const robot = lance()
    robot.jeu.demanderSaut()
    robot.jeu.ordres.sautGarde = true
    robot.jouer(0.1)
    robot.jeu.diriger(1, 0)
    robot.jouer(0.4)
    expect(robot.corps.vx).toBeGreaterThan(5)
  })
})
