import { describe, expect, it } from 'vitest'
import { TENU } from '../../src/persos/premier/simulation/combat/flaque'
import type { Element } from '../../src/ville/elements'
import { armer, calme, face, noms, seul } from './combattre'
import type { Robot } from './robots'

/** Garde tenue, il presse la touche, et attend que l'encre soit partie. */
function verser(robot: Robot, attaque: 'rapide' | 'arme' = 'rapide'): void {
  const { jeu } = robot
  jeu.pouvoirs.gardes.contre = true
  jeu.presser(attaque === 'arme' ? 'arme' : 'frappe')
  robot.jusqua(() => jeu.mouvement === 'coup' && jeu.pouvoirs.combat.frappe.touche, 0.6)
  jeu.pouvoirs.gardes.contre = false
}

/** Garde tenue, il presse l'esquive. */
function plonger(robot: Robot): void {
  const { jeu } = robot
  jeu.pouvoirs.gardes.contre = true
  jeu.presser('glisse')
  robot.pas()
  jeu.pouvoirs.gardes.contre = false
}

describe('l’encre au sol', () => {
  it('s’étale autour de lui pour deux gouttes, puis sèche', () => {
    const robot = calme([[3], [6, 2], [12]])
    const { jeu } = robot
    const avant = jeu.pouvoirs.encre.gouttes
    verser(robot)
    expect(jeu.pouvoirs.encre.gouttes).toBe(avant - 2)
    robot.jouer(0.5)
    expect(jeu.adversaires.mannequins.map(({ englue }) => englue)).toEqual([true, true, false])
    robot.jouer(13)
    expect(jeu.pouvoirs.combat.flaque.la).toBe(false)
    expect(debouts(robot)).toBe(3)
  })

  it('ne traverse pas les murs, ne monte pas et ne coule pas dans le vide', () => {
    const mur: Element = { forme: 'boite', x: 0, y: 0, z: 2, largeur: 8, hauteur: 2, profondeur: 0.4, matiere: 'mur' }
    const robot = calme([[3.5]], mur)
    verser(robot)
    robot.jouer(0.4)
    expect(robot.jeu.pouvoirs.combat.flaque.bord(0)).toBeLessThan(1.9)
    expect(robot.jeu.pouvoirs.combat.flaque.bord(Math.PI)).toBeGreaterThan(3.5)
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
      const robot = calme([[40]])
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
    verser(robot)
    robot.jouer(0.6)
    verser(robot, 'arme')
    expect(robot.jeu.pouvoirs.combat.frappe.coup.nom).toBe('Flaque lame')
    robot.jouer(0.5)
    const [devant, derriere] = robot.jeu.adversaires.mannequins
    expect(devant!.etat).toBe('suspendu')
    expect(devant!.y).toBeGreaterThan(2)
    expect(derriere!.etat).toBe('garde')
    robot.jouer(6)
    expect(debouts(robot)).toBe(2)
  })

  it('les tentacules le tiennent à portée de poing, puis le jettent par terre, et il se relève', () => {
    const robot = calme([[3.8]])
    armer(robot, 'tentacules')
    verser(robot)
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
      verser(robot)
      robot.jouer(0.6)
      seul(robot).parer(0, 1, 0, true)
      verser(robot, 'arme')
      robot.jouer(3.2)
      expect(seul(robot).fini, arme).toBe(true)
    }
  })

  it('sans encre, ce n’est qu’un coup ordinaire, et sa garde seule n’en répand pas', () => {
    const robot = calme([[2]])
    robot.jeu.pouvoirs.encre.depenser(9)
    robot.jeu.pouvoirs.gardes.contre = true
    robot.jeu.presser('frappe')
    robot.jusqua(() => robot.jeu.mouvement === 'coup' && robot.jeu.pouvoirs.combat.frappe.touche, 0.6)
    expect(robot.jeu.pouvoirs.combat.frappe.coup.flaque).toBeUndefined()
    expect(robot.jeu.pouvoirs.combat.flaque.la).toBe(false)
  })

  it('l’arme n’en sort que s’il est dedans, et ne coûte rien ; hors de là, c’est son coup d’arme ordinaire', () => {
    const robot = calme([[3]])
    const { jeu } = robot
    armer(robot, 'lame')
    verser(robot, 'arme')
    expect(jeu.pouvoirs.combat.frappe.coup.flaque).toBeUndefined()
    expect(jeu.pouvoirs.combat.flaque.la).toBe(false)
    robot.jouer(3)
    verser(robot)
    robot.jouer(0.6)
    const avant = jeu.pouvoirs.encre.gouttes
    verser(robot, 'arme')
    expect(jeu.pouvoirs.combat.frappe.coup.nom).toBe('Flaque lame')
    expect(jeu.pouvoirs.encre.gouttes).toBeGreaterThanOrEqual(avant)
  })

  it('il y plonge, et surgit dans le dos de celui qu’il vise, sans que rien ne le touche', () => {
    const robot = calme([[5]])
    const { jeu, corps } = robot
    verser(robot)
    robot.jouer(0.8)
    const lui = seul(robot)
    plonger(robot)
    robot.jusqua(() => jeu.pouvoirs.combat.frappe.coup.nom === 'Flaque surgit', 0.2)
    expect(jeu.intouchable).toBe(true)
    robot.jusqua(() => noms(robot).includes('touché'), 1)
    expect(corps.z).toBeGreaterThan(lui.z + 0.5)
    expect(Math.cos(corps.cap)).toBeCloseTo(-1, 1)
    robot.jouer(3)
    expect(debouts(robot)).toBe(1)
  })

  it('surgi derrière quelqu’un, son arme sort sous le même', () => {
    const robot = calme([[5], [2.5, 2]])
    const { jeu } = robot
    armer(robot, 'lame')
    verser(robot)
    robot.jouer(0.8)
    jeu.regarder(0, 0)
    jeu.diriger(0, 1)
    plonger(robot)
    jeu.diriger(0, 0)
    robot.jusqua(() => noms(robot).includes('touché'), 1)
    const lui = jeu.pouvoirs.combat.frappe.cible!
    robot.jouer(0.2)
    verser(robot, 'arme')
    robot.jouer(0.4)
    expect(lui.etat).toBe('suspendu')
  })

  it('s’il pousse ailleurs, il ressort là, sans quitter son encre', () => {
    const robot = calme([[5]])
    const { jeu, corps } = robot
    verser(robot)
    robot.jouer(0.8)
    jeu.diriger(0, -1)
    plonger(robot)
    jeu.diriger(0, 0)
    robot.jouer(0.6)
    expect(corps.z).toBeLessThan(-4)
    expect(corps.auSol).toBe(true)
    expect(jeu.pouvoirs.combat.flaque.contient(corps)).toBe(true)
  })

  it('hors de son encre, la garde et l’esquive ne le font pas plonger', () => {
    const robot = calme([[2]])
    plonger(robot)
    robot.jouer(0.1)
    expect(robot.jeu.mouvement).not.toBe('coup')
  })

  it('les deux touches marchent dans un ordre ou dans l’autre', () => {
    const robot = calme([[3]])
    robot.jeu.presser('frappe')
    robot.jouer(0.05)
    robot.jeu.pouvoirs.gardes.contre = true
    robot.jeu.presser('contre')
    robot.jouer(0.4)
    expect(robot.jeu.pouvoirs.combat.flaque.la).toBe(true)
  })
})

const debouts = (robot: Robot): number => robot.jeu.adversaires.mannequins.filter(({ surSesPieds }) => surSesPieds).length
