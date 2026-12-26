import { describe, expect, it } from 'vitest'
import type { Element } from '../../src/ville/elements'
import { armer, calme, noms, seul, taper } from './combattre'
import type { Robot } from './robots'

/** Un immeuble juste derrière eux : le décor que son fouet pourrait prendre à leur place. */
const IMMEUBLE: Element = { forme: 'boite', x: 0, y: 0, z: 22, largeur: 40, hauteur: 9, profondeur: 20, matiere: 'mur' }

/** Un appui bref, jusqu'à ce que le coup porte. Rend le nom du coup, et le temps passé. */
function appuyer(robot: Robot): { coup: string; temps: number } {
  const { combat, combat: { frappe: avant } } = robot.jeu.pouvoirs
  robot.jeu.presser('fouet')
  const temps = robot.jusqua(() => combat.frappe !== avant && combat.frappe.touche, 2)
  return { coup: combat.frappe.coup.nom, temps }
}

/** Garde la touche, jusqu'à ce que l'autre soit arrivé. */
function garder(robot: Robot): void {
  robot.jeu.pouvoirs.gardes.fouet = true
  robot.jeu.presser('fouet')
  robot.pas()
  expect(robot.jeu.mouvement).toBe('attraper')
  robot.jusqua(() => robot.jeu.mouvement !== 'attraper', 1.5)
  robot.jeu.pouvoirs.gardes.fouet = false
}

/** Il vient de se battre : ils sont en colère. */
function enPleinCombat(robot: Robot): Robot {
  robot.jeu.adversaires.menace.reveiller(robot.jeu)
  return robot
}

describe('le fouet dans un combat', () => {
  it('un appui : il file vers lui et le frappe, de près comme de loin', () => {
    for (const loin of [1.5, 4, 8, 15]) {
      const robot = calme([[loin]])
      const { temps } = appuyer(robot)
      expect(temps, `à ${loin} m`).toBeLessThan(0.65)
      expect(Math.hypot(seul(robot).x - robot.corps.x, seul(robot).z - robot.corps.z)).toBeLessThan(1.6)
      expect(seul(robot).etat).toBe('encaisse')
      expect(seul(robot).z).toBeGreaterThan(loin - 0.1)
      expect(robot.jeu.pouvoirs.combat.prise).toBeNull()
      robot.jusqua(() => robot.jeu.mouvement === 'course', 1.5)
      expect(robot.corps.auSol).toBe(true)
    }
  })

  it('il n’arrive pas deux fois de suite de la même façon, et avec sa lame il taille', () => {
    const robot = calme([[6]])
    const premier = appuyer(robot).coup
    robot.jouer(1)
    expect(appuyer(robot).coup).not.toBe(premier)
    const lame = armer(calme([[6]]), 'lame')
    taper(lame, 1, 'arme')
    lame.jouer(0.5)
    expect(appuyer(lame).coup).toBe('Fouet lame')
  })

  it('touche gardée : il le ramène devant lui, prêt à être frappé', () => {
    const robot = calme([[12]])
    garder(robot)
    expect(robot.corps.z).toBeCloseTo(0, 1)
    expect(seul(robot).z - robot.corps.z).toBeCloseTo(1.35, 1)
    expect(robot.jeu.pouvoirs.combat.prise).toBeNull()
    expect(taper(robot, 1).touches).toEqual(['Gauche'])
  })

  it('il pèse : il s’ébranle à peine avant le coup de reins, puis vient de plus en plus vite', () => {
    const robot = calme([[8]])
    robot.jeu.pouvoirs.gardes.fouet = true
    robot.jeu.presser('fouet')
    const attire = () => robot.relever().some((vu) => vu.nom === 'attiré' && vu.genre === 'arraché')
    const avant = robot.jusqua(attire, 1)
    expect(avant).toBeGreaterThan(0.3)
    expect(avant).toBeLessThan(0.45)
    expect(8 - seul(robot).z).toBeGreaterThan(0.1)
    expect(8 - seul(robot).z).toBeLessThan(0.5)
    const debut = seul(robot).z
    robot.jouer(0.08)
    const milieu = seul(robot).z
    robot.jouer(0.08)
    expect(milieu - seul(robot).z).toBeGreaterThan(2 * (debut - milieu))
    robot.jusqua(() => robot.jeu.mouvement !== 'attraper', 1)
    expect(seul(robot).z).toBeCloseTo(1.35, 1)
  })

  it('en sautant aussi : l’autre le rejoint là-haut, et il peut l’y frapper', () => {
    const robot = calme([[6]])
    robot.presser()
    robot.jouer(0.2)
    expect(robot.corps.auSol).toBe(false)
    garder(robot)
    expect(robot.corps.auSol).toBe(false)
    expect(seul(robot).enLAir).toBe(true)
    robot.jouer(0.2)
    expect(Math.abs(seul(robot).y - robot.corps.y)).toBeLessThan(0.5)
    expect(taper(robot, 1).touches).toEqual(['Air direct'])
  })

  it('en combat, ils passent avant le décor, même loin du centre de l’image', () => {
    for (const regard of [-0.9, -0.5, 0, 0.5, 0.9]) {
      const robot = enPleinCombat(calme([[10]], IMMEUBLE))
      robot.jeu.regarder(regard, 0.15)
      robot.jeu.presser('fouet')
      robot.pas()
      expect(robot.jeu.mouvement, `regard ${regard}`).toBe('attraper')
    }
  })

  it('il prend celui vers qui le joueur pousse', () => {
    const robot = enPleinCombat(calme([[5], [3, 6]]))
    robot.jeu.diriger(1, 0.5)
    robot.jeu.presser('fouet')
    robot.pas()
    expect(robot.jeu.pouvoirs.combat.prise!.cible).toBe(robot.jeu.adversaires.mannequins[1])
  })

  it('s’il regarde bien au-dessus d’eux, il s’échappe vers le décor', () => {
    const robot = enPleinCombat(calme([[8]], IMMEUBLE))
    robot.jeu.regarder(0, 0.62)
    robot.jeu.presser('fouet')
    robot.pas()
    expect(robot.jeu.mouvement).toBe('fouet')
  })

  it('pressé en plein coup, il part dès que ce coup a porté, sans le couper', () => {
    const robot = calme([[2], [9, 2]])
    robot.jeu.presser('frappe')
    robot.jouer(0.06)
    expect(robot.jeu.mouvement).toBe('coup')
    robot.jeu.presser('fouet')
    robot.relever()
    const vus: string[] = []
    robot.jusqua(() => {
      vus.push(...noms(robot))
      return robot.jeu.mouvement === 'attraper'
    }, 1)
    expect(vus).toContain('touché')
  })

  it('en l’air, il le rejoint là-haut et l’y garde', () => {
    const robot = calme([[6]])
    seul(robot).y = 3
    seul(robot).suspendre(3, 3)
    appuyer(robot)
    expect(robot.corps.y).toBeGreaterThan(1.8)
    expect(seul(robot).enLAir).toBe(true)
  })

  it('sans défense, il est fini. Par terre, un appui suffit à le ramener', () => {
    const robot = calme([[6]])
    seul(robot).parer(0, 1, 0, true)
    appuyer(robot)
    expect(seul(robot).etat).toBe('projeté')
    const couche = calme([[6]])
    seul(couche).recevoir({ genre: 'fauche', pousse: 2.2, releve: true }, 0, 1, 0, 1)
    couche.jusqua(() => seul(couche).auTapis, 1)
    couche.jeu.presser('fouet')
    couche.pas()
    couche.jusqua(() => couche.jeu.mouvement !== 'attraper', 1)
    expect(seul(couche).z - couche.corps.z).toBeCloseTo(1.35, 1)
  })
})
