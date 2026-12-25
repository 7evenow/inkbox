import { describe, expect, it } from 'vitest'
import type { Arme } from '../src/simulation/combat/formes'
import { calme, face, noms, seul, taper } from './combattre'
import type { Robot } from './robots'

function couvrir(robot: Robot): void {
  robot.jeu.ordres.contreGarde = true
  robot.jeu.demanderContre()
  robot.pas()
}

/** Il le provoque d'un coup, puis se couvre bien avant que le sien n'arrive. */
function provoquer(robot: Robot): void {
  taper(robot, 1)
  robot.jusqua(() => robot.jeu.combat.menace.reste <= 0.7, 8)
  robot.jeu.relever()
  couvrir(robot)
}

describe('la garde', () => {
  it('touche gardée, il se couvre tant qu’il veut, puis repart dès qu’il la lâche', () => {
    const robot = calme([[2]])
    robot.jouer(1)
    couvrir(robot)
    robot.jouer(3, () => expect(robot.jeu.mouvement).toBe('garde'))
    robot.jeu.ordres.contreGarde = false
    robot.pas()
    expect(robot.jeu.mouvement).toBe('course')
  })

  it('un appui bref le couvre un court instant', () => {
    const robot = calme([[2]])
    robot.jouer(1)
    robot.jeu.demanderContre()
    robot.pas()
    expect(robot.jeu.mouvement).toBe('garde')
    expect(robot.jusqua(() => robot.jeu.mouvement === 'course', 1)).toBeCloseTo(0.28, 1)
  })

  it('le coup s’arrête dessus : il recule à peine, et son enchaînement continue', () => {
    const robot = face([[2]])
    provoquer(robot)
    robot.jusqua(() => robot.jeu.combat.garde.depuisLeChoc < 0.02, 1)
    const { x, z } = robot.corps
    robot.jouer(0.5, () => expect(robot.jeu.mouvement).toBe('garde'))
    const recul = Math.hypot(robot.corps.x - x, robot.corps.z - z)
    expect(recul).toBeGreaterThan(0.15)
    expect(recul).toBeLessThan(0.7)
    const vus = noms(robot)
    expect(vus).toContain('bloqué')
    expect(vus).not.toContain('attaque')
  })

  it('en garde, un nouvel appui dans le jaune contre', () => {
    const robot = face([[2]])
    provoquer(robot)
    robot.jusqua(() => robot.jeu.combat.menace.reste <= 0.2, 1)
    robot.jeu.demanderContre()
    robot.pas()
    expect(robot.jeu.mouvement).toBe('contre')
  })

  it.each([
    ['un coup', 'coup', (robot: Robot) => robot.jeu.demanderFrappe()],
    ['une esquive', 'esquive', (robot: Robot) => robot.jeu.demanderGlisse()],
    ['un dash', 'dash', (robot: Robot) => robot.jeu.demanderDash()],
    ['un saut', 'saut', (robot: Robot) => robot.jeu.demanderSaut()],
  ] as const)('touche toujours gardée, %s en sort tout de suite', (_, mouvement, demander) => {
    const robot = face([[2]])
    provoquer(robot)
    robot.jeu.diriger(0, 1)
    demander(robot)
    expect(robot.jusqua(() => robot.jeu.mouvement === mouvement, 0.3)).toBeLessThan(0.03)
  })

  it('le fouet aussi, quand il trouve quelqu’un', () => {
    const robot = calme([[7]])
    robot.jouer(1)
    couvrir(robot)
    robot.jeu.demanderFouet()
    expect(robot.jusqua(() => robot.jeu.mouvement === 'attraper', 0.3)).toBeLessThan(0.03)
  })

  it('il répand son encre, touche gardée : il revient en garde ensuite', () => {
    const robot = calme([[2]])
    robot.jouer(1)
    couvrir(robot)
    robot.jeu.demanderFrappe()
    robot.jusqua(() => noms(robot).includes('flaque'), 1)
    robot.jusqua(() => robot.jeu.mouvement === 'garde', 1.5)
  })

  it('garder la touche ne coupe jamais son enchaînement ; appuyer quand un coup arrive, si', () => {
    const robot = face([[2]])
    taper(robot, 1)
    robot.jeu.demanderFrappe()
    robot.jusqua(() => robot.jeu.mouvement === 'coup', 1)
    robot.jeu.ordres.contreGarde = true
    robot.pas()
    expect(robot.jeu.mouvement).toBe('coup')
    robot.jeu.combat.menace.attaquant = seul(robot)
    seul(robot).attaquer(0.8)
    robot.jeu.demanderContre()
    robot.pas()
    expect(robot.jeu.mouvement).toBe('garde')
  })

  it.each(['lame', 'tentacules'] as Arme[])('après un coup d’arme, il se couvre avec elle, %s, et elle reste sortie', (arme) => {
    const robot = calme([[2]])
    robot.jeu.combat.formes.arme = arme
    taper(robot, 1, 'arme')
    robot.jusqua(() => robot.jeu.mouvement === 'course', 2)
    couvrir(robot)
    robot.jouer(9)
    expect(robot.jeu.combat.garde.forme).toBe(arme)
    robot.jeu.changerDArme()
    robot.pas()
    expect(robot.jeu.combat.garde.forme).toBe(arme === 'lame' ? 'tentacules' : 'lame')
  })

  it('lancé en pleine course, il glisse un peu puis se plante', () => {
    const robot = calme([])
    robot.jeu.diriger(0, 1)
    robot.jouer(2)
    const { z, vitesse } = robot.corps
    expect(vitesse).toBeGreaterThan(5)
    couvrir(robot)
    robot.jouer(1)
    expect(robot.corps.vitesse).toBeLessThan(0.1)
    expect(robot.corps.z - z).toBeLessThan(2)
  })
})
