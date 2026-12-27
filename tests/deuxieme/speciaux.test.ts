import { describe, expect, it } from 'vitest'
import type { Boite } from '../../src/ville/elements'
import { face, lui } from './face-a-face'
import { Robot, terrainVague } from './robots'

const MUR: Boite = { forme: 'boite', x: 0, y: 0, z: 30, largeur: 60, hauteur: 40, profondeur: 8, matiere: 'mur' }

/** L1 gardé, puis R1. */
function boulet(robot: Robot): Robot {
  robot.jeu.presser('contre')
  robot.jeu.garder('contre', true)
  return robot.jouer(0.05).propulser()
}

/** L1 gardé, puis R2 gardé. */
function trainee(robot: Robot): Robot {
  robot.jeu.presser('contre')
  robot.jeu.garder('contre', true)
  robot.jouer(0.05)
  robot.jeu.presser('charge')
  robot.jeu.garder('charge', true)
  return robot.jouer(0.02)
}

const plein = ({ jeu: { pouvoirs } }: Robot) => pouvoirs.reglages.vol.duree
const reste = ({ jeu: { pouvoirs } }: Robot) => pouvoirs.resteDeVol

describe('L1 et R1 : le boulet de canon', () => {
  it('part bien plus loin et plus vite que R1 seul, et vide sa barre', () => {
    const seul = new Robot(terrainVague()).jouer(0.2).propulser().jouer(1)
    const robot = boulet(new Robot(terrainVague()).jouer(0.2))
    expect(robot.jeu.mouvement).toBe('boulet')
    expect(reste(robot)).toBeLessThan(plein(robot) * 0.05)
    robot.jouer(0.4)
    expect(Math.hypot(robot.jeu.corps.vx, robot.jeu.corps.vz)).toBeGreaterThan(45)
    robot.jouer(0.6)
    expect(robot.jeu.corps.z).toBeGreaterThan(30)
    expect(robot.jeu.corps.z).toBeGreaterThan(seul.jeu.corps.z * 1.5)
  })

  it('part aussi si R1 est pressé juste avant L1', () => {
    const robot = new Robot(terrainVague()).jouer(0.2).propulser().jouer(0.05)
    robot.jeu.presser('contre')
    robot.jeu.garder('contre', true)
    expect(robot.jouer(0.05).jeu.mouvement).toBe('boulet')
  })

  it('part en l’air, là où il regarde', () => {
    const robot = new Robot(terrainVague()).jouer(0.2)
    robot.jeu.presser('saut')
    robot.jouer(0.25)
    expect(robot.jeu.corps.auSol).toBe(false)
    robot.jeu.ordres.hausse = 0.5
    boulet(robot).jouer(0.5)
    expect(robot.jeu.mouvement).toBe('boulet')
    expect(robot.jeu.corps.y).toBeGreaterThan(8)
  })

  it('un mur la reçoit, lui rend sa barre et la renvoie', () => {
    const robot = boulet(new Robot(terrainVague(MUR)).jouer(0.2))
    robot.jusqua(() => robot.jeu.pouvoirs.speciaux.boulet?.phase === 'mur', 2)
    expect(robot.relever().some(({ nom }) => nom === 'plantée')).toBe(true)
    expect(reste(robot)).toBe(plein(robot))
    robot.jusqua(() => robot.jeu.mouvement !== 'boulet', 1)
    expect(robot.jeu.corps.vz).toBeLessThan(-5)
    expect(robot.jeu.corps.vy).toBeGreaterThan(5)
  })

  it('pressé de nouveau, le mur la relance là où il regarde', () => {
    const robot = boulet(new Robot(terrainVague(MUR)).jouer(0.2))
    robot.jusqua(() => robot.jeu.pouvoirs.speciaux.boulet?.phase === 'mur', 2)
    robot.jeu.ordres.regard = Math.PI / 2
    robot.propulser().jouer(0.35)
    expect(robot.jeu.mouvement).toBe('boulet')
    expect(robot.jeu.corps.vx).toBeGreaterThan(40)
  })

  it('emporte ceux qu’elle traverse', () => {
    const robot = face([[12, 0.4], [18, -0.4]]).jouer(0.2)
    boulet(robot).jouer(0.9)
    expect(robot.relever().filter(({ nom }) => nom === 'touché').length).toBe(2)
    expect(robot.jeu.corps.z).toBeGreaterThan(24)
    expect(lui(robot).z).toBeGreaterThan(13)
  })

  it('sans sa barre, ce n’est que R1', () => {
    const robot = new Robot(terrainVague()).jouer(0.2)
    robot.jeu.presser('saut')
    robot.jouer(0.25)
    robot.jeu.pouvoirs.resteDeVol = 0
    boulet(robot).jouer(0.05)
    expect(robot.jeu.mouvement).not.toBe('boulet')
    expect(robot.explosions).toContain('propulsion')
  })

  it('le sol lui rend sa barre peu à peu', () => {
    const robot = boulet(new Robot(terrainVague()).jouer(0.2))
    robot.jeu.garder('contre', false)
    robot.jusqua(() => robot.jeu.corps.auSol && robot.jeu.mouvement !== 'boulet', 4)
    robot.jouer(0.2)
    expect(reste(robot)).toBeGreaterThan(0)
    expect(reste(robot)).toBeLessThan(plein(robot) * 0.6)
    robot.jouer(1.3)
    expect(reste(robot)).toBe(plein(robot))
  })
})

describe('L1 et R2 : la traînée', () => {
  it('sème derrière elle, tout éclate l’un après l’autre, et sa barre se vide', () => {
    const robot = trainee(new Robot(terrainVague()).jouer(0.2)).jouer(0.7)
    const semees = robot.relever().filter(({ nom }) => nom === 'étincelle' || nom === 'éclate')
    const { z } = robot.jeu.corps
    expect(semees.filter(({ nom }) => nom === 'éclate').length).toBeGreaterThan(4)
    for (const une of semees) if (une.nom === 'éclate') expect(une.z).toBeLessThan(z)
    expect(reste(robot)).toBeLessThan(plein(robot))
    robot.jouer(1.6)
    expect(robot.jeu.pouvoirs.speciaux.semis).toBeNull()
  })

  it('fait voler ceux qui la poursuivent', () => {
    const robot = face([[9, 1.8]]).jouer(0.2)
    trainee(robot).jouer(0.8)
    expect(robot.relever().some(({ nom }) => nom === 'touché')).toBe(true)
  })

  it('s’arrête quand il lâche R2, et ce qu’elle a semé éclate quand même', () => {
    const robot = trainee(new Robot(terrainVague()).jouer(0.2)).jouer(0.55)
    robot.jeu.garder('charge', false)
    robot.jeu.garder('contre', false)
    robot.jouer(0.1)
    expect(robot.jeu.pouvoirs.speciaux.semis).toBeNull()
    const noms = robot.jouer(0.4).relever().map(({ nom }) => nom)
    expect(noms.filter((nom) => nom === 'éclate').length).toBe(noms.filter((nom) => nom === 'étincelle').length)
  })

  it('se sème aussi en l’air', () => {
    const robot = new Robot(terrainVague()).jouer(0.2)
    robot.jeu.presser('saut')
    trainee(robot.jouer(0.25)).jouer(0.6)
    expect(robot.relever().some(({ nom }) => nom === 'éclate')).toBe(true)
  })
})
