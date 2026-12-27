import { describe, expect, it } from 'vitest'
import { leCoup } from '../../src/persos/deuxieme/simulation/combat/coups'
import { AVANCE } from '../../src/persos/deuxieme/simulation/combat/garde'
import { attaquer, face, faceALaBande, lui, marteler } from './face-a-face'
import type { Robot } from './robots'

const noms = (robot: Robot): string[] => robot.relever().map(({ nom }) => nom)

function couvrir(robot: Robot): void {
  robot.jeu.garder('contre', true)
  robot.jeu.presser('contre')
  robot.pas()
}

describe('sa garde', () => {
  it('touche gardée, elle se couvre tant qu’il veut, puis repart dès qu’il la lâche', () => {
    const robot = face([[2]])
    couvrir(robot)
    robot.jouer(3, () => expect(robot.jeu.mouvement).toBe('garde'))
    robot.jeu.garder('contre', false)
    robot.pas()
    expect(robot.jeu.mouvement).toBe('course')
  })

  it('un appui bref la couvre un court instant', () => {
    const robot = face([[2]])
    robot.jeu.presser('contre')
    robot.pas()
    expect(robot.jeu.mouvement).toBe('garde')
    expect(robot.jusqua(() => robot.jeu.mouvement === 'course', 1)).toBeCloseTo(0.28, 1)
  })

  it('elle avance sous les coups, là où il pousse', () => {
    const robot = face([])
    couvrir(robot)
    robot.jeu.diriger(0, 1)
    robot.jouer(1)
    expect(robot.jeu.mouvement).toBe('garde')
    expect(robot.corps.vitesse).toBeCloseTo(AVANCE, 1)
    expect(robot.corps.z).toBeGreaterThan(1.8)
  })

  it('le coup s’arrête sur elle : elle recule à peine, rien ne la touche, et c’est l’autre qui chancelle', () => {
    const robot = face([[2]])
    attaquer(robot, 0.7)
    couvrir(robot)
    const vus: string[] = []
    robot.jusqua(() => (vus.push(...noms(robot)), vus.includes('bloqué')), 1)
    expect(lui(robot).etat).toBe('encaisse')
    const { x, z } = robot.corps
    robot.jouer(0.5, () => expect(robot.jeu.mouvement).toBe('garde'))
    const recul = Math.hypot(robot.corps.x - x, robot.corps.z - z)
    expect(recul).toBeGreaterThan(0.15)
    expect(recul).toBeLessThan(0.7)
    vus.push(...noms(robot))
    expect(vus).not.toContain('attaque')
  })

  it('un coup arrêté ne casse pas son enchaînement', () => {
    const robot = face([[1.2]])
    marteler(robot, ['poings'], 1)
    attaquer(robot, 0.5)
    couvrir(robot)
    robot.jusqua(() => noms(robot).includes('bloqué'), 1)
    robot.jeu.garder('contre', false)
    robot.jouer(0.4)
    robot.jeu.presser('poings')
    robot.jusqua(() => robot.jeu.mouvement === 'coup', 1)
    expect(robot.jeu.pouvoirs.combat.frappe!.coup).toBe(leCoup(0, 'poings', 1))
  })

  it('les plus gros coups lui passent au travers', () => {
    const robot = faceALaBande([[1.6]])
    const cogneur = lui(robot)
    cogneur.prendre('combat')
    while (!cogneur.prochainImparable) cogneur.attaque++
    attaquer(robot, 0.6)
    couvrir(robot)
    expect(robot.jeu.mouvement).toBe('garde')
    robot.jusqua(() => robot.relever().some((vu) => vu.nom === 'attaque' && vu.touche), 1.2)
    expect(robot.jeu.mouvement).toBe('encaisser')
  })

  it.each([
    ['un coup', 'coup', (robot: Robot) => robot.jeu.presser('poings')],
    ['une esquive', 'esquive', (robot: Robot) => robot.jeu.presser('glisse')],
    ['son bond vers quelqu’un', 'bond', (robot: Robot) => robot.jeu.presser('propulsion')],
    ['son éclipse', 'éclipse', (robot: Robot) => (robot.jeu.garder('charge', true), robot.jeu.presser('charge'))],
    ['un saut', 'saut lâché', (robot: Robot) => (robot.jeu.presser('saut'), robot.jeu.garder('saut', false))],
  ] as const)('touche toujours gardée, %s en sort tout de suite', (_, mouvement, demander) => {
    const robot = face([[5]])
    lui(robot).attaquer(5)
    robot.jeu.adversaires.menace.attaquant = lui(robot)
    robot.jeu.adversaires.menace.reveiller(robot.jeu)
    couvrir(robot)
    robot.jouer(0.3)
    robot.jeu.diriger(0, 1)
    demander(robot)
    expect(robot.jusqua(() => robot.jeu.mouvement === mouvement, 0.4)).toBeLessThan(0.05)
  })

  it('garder la touche ne coupe jamais son enchaînement ; appuyer quand un coup arrive, si', () => {
    const robot = face([[1.4]])
    robot.jeu.presser('poings')
    robot.pas()
    robot.jeu.garder('contre', true)
    robot.pas()
    expect(robot.jeu.mouvement).toBe('coup')
    attaquer(robot, 0.8)
    robot.jeu.presser('contre')
    robot.pas()
    expect(robot.jeu.mouvement).toBe('garde')
  })

  it('en pleine course, elle se tasse et ralentit d’un coup', () => {
    const robot = face([])
    robot.jeu.diriger(0, 1)
    robot.jouer(2)
    const { z, vitesse } = robot.corps
    expect(vitesse).toBeGreaterThan(5)
    robot.jeu.diriger(0, 0)
    couvrir(robot)
    robot.jouer(1)
    expect(robot.corps.vitesse).toBeLessThan(0.1)
    expect(robot.corps.z - z).toBeLessThan(2)
  })
})
