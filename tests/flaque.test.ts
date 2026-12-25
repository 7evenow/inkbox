import { describe, expect, it } from 'vitest'
import { TENU } from '../src/simulation/combat/flaque'
import type { Element } from '../src/ville/elements'
import { armer, calme, face, seul } from './combattre'
import type { Robot } from './robots'

/** Garde tenue, il presse la touche, et attend que l'encre soit partie. */
function verser(robot: Robot, attaque: 'rapide' | 'arme' = 'rapide'): void {
  const { jeu } = robot
  jeu.ordres.contreGarde = true
  jeu.demanderFrappe(attaque)
  robot.jusqua(() => jeu.mouvement === 'coup' && jeu.combat.frappe.touche, 0.6)
  jeu.ordres.contreGarde = false
}

describe('l’encre au sol', () => {
  it('s’étale autour de lui pour une goutte, puis sèche', () => {
    const robot = calme([[3], [4, 2], [8]])
    const { jeu } = robot
    const avant = jeu.encre.gouttes
    verser(robot)
    expect(jeu.encre.gouttes).toBe(avant - 1)
    robot.jouer(0.4)
    expect(jeu.combat.mannequins.map(({ englue }) => englue)).toEqual([true, true, false])
    robot.jouer(12)
    expect(jeu.combat.flaque.la).toBe(false)
    expect(debouts(robot)).toBe(3)
  })

  it('ne traverse pas les murs, ne monte pas et ne coule pas dans le vide', () => {
    const mur: Element = { forme: 'boite', x: 0, y: 0, z: 2, largeur: 8, hauteur: 2, profondeur: 0.4, matiere: 'mur' }
    const robot = calme([[3.5]], mur)
    verser(robot)
    robot.jouer(0.4)
    expect(robot.jeu.combat.flaque.bord(0)).toBeLessThan(1.9)
    expect(robot.jeu.combat.flaque.bord(Math.PI)).toBeGreaterThan(3.5)
    expect(seul(robot).englue).toBe(false)
  })

  it('les pieds pris, ils ne s’élancent plus, et un coup qui les envoie loin les laisse sur place', () => {
    const recul = (avecFlaque: boolean) => {
      const robot = calme([[2.5]])
      if (avecFlaque) verser(robot)
      robot.jouer(0.8)
      const lui = seul(robot)
      const { x, z } = lui
      lui.recevoir({ genre: 'projette', plie: true, pousse: 9, monte: 6, releve: true }, 0, 1, 0, 1)
      robot.jouer(1.2)
      return Math.hypot(lui.x - x, lui.z - z)
    }
    expect(recul(false)).toBeGreaterThan(4)
    expect(recul(true)).toBeLessThan(1.3)
    const robot = face([[2.6]])
    verser(robot)
    robot.jouer(0.5)
    const { z } = seul(robot)
    robot.corps.placer(0, 0, -0.6, 0)
    seul(robot).attaquer(0.6)
    robot.jouer(0.8)
    expect(seul(robot).z).toBeCloseTo(z, 1)
  })

  it('il y court plus vite', () => {
    const allure = (avecFlaque: boolean) => {
      const robot = calme([[30]])
      if (avecFlaque) verser(robot)
      robot.jouer(0.4)
      robot.corps.placer(0, 0, -4, 0)
      robot.jeu.diriger(0, 1)
      robot.jusqua(() => robot.corps.z > 3, 3)
      return robot.corps.vitesse
    }
    expect(allure(true)).toBeGreaterThan(allure(false) * 1.15)
  })

  it('la lame en sort sous celui qu’il vise, et le laisse en l’air', () => {
    const robot = calme([[3.8], [-3.8]])
    armer(robot, 'lame')
    verser(robot, 'arme')
    expect(robot.jeu.combat.frappe.coup.nom).toBe('Flaque')
    robot.jouer(0.6)
    verser(robot, 'arme')
    expect(robot.jeu.combat.frappe.coup.nom).toBe('Flaque lame')
    robot.jouer(0.5)
    const [devant, derriere] = robot.jeu.combat.mannequins
    expect(devant!.etat).toBe('suspendu')
    expect(devant!.y).toBeGreaterThan(2)
    expect(derriere!.etat).toBe('garde')
    robot.jouer(6)
    expect(debouts(robot)).toBe(2)
  })

  it('les tentacules le tiennent à portée de poing, puis le jettent par terre, et il se relève', () => {
    const robot = calme([[3.8]])
    armer(robot, 'tentacules')
    verser(robot, 'arme')
    robot.jouer(0.6)
    verser(robot, 'arme')
    robot.jouer(TENU - 0.2)
    expect(seul(robot).etat).toBe('suspendu')
    expect(seul(robot).y).toBeLessThan(1.2)
    robot.jouer(0.5)
    expect(seul(robot).etat).toBe('écrasé')
    robot.jouer(4)
    expect(debouts(robot)).toBe(1)
  })

  it('sans défense, elle l’achève', () => {
    for (const arme of ['lame', 'tentacules'] as const) {
      const robot = calme([[3.5]])
      armer(robot, arme)
      verser(robot, 'arme')
      robot.jouer(0.6)
      seul(robot).parer(0, 1, 0, true)
      verser(robot, 'arme')
      robot.jouer(3.2)
      expect(seul(robot).fini, arme).toBe(true)
    }
  })

  it('sans encre, ce n’est qu’un coup ordinaire, et sa garde seule n’en répand pas', () => {
    const robot = calme([[2]])
    robot.jeu.encre.depenser(9)
    robot.jeu.ordres.contreGarde = true
    robot.jeu.demanderFrappe()
    robot.jusqua(() => robot.jeu.mouvement === 'coup' && robot.jeu.combat.frappe.touche, 0.6)
    expect(robot.jeu.combat.frappe.coup.flaque).toBeUndefined()
    expect(robot.jeu.combat.flaque.la).toBe(false)
  })

  it('les deux touches marchent dans un ordre ou dans l’autre', () => {
    const robot = calme([[3]])
    robot.jeu.demanderFrappe()
    robot.jouer(0.05)
    robot.jeu.ordres.contreGarde = true
    robot.jeu.demanderContre()
    robot.jouer(0.4)
    expect(robot.jeu.combat.flaque.la).toBe(true)
  })
})

const debouts = (robot: Robot): number => robot.jeu.combat.mannequins.filter(({ surSesPieds }) => surSesPieds).length
