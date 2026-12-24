import { describe, expect, it } from 'vitest'
import { MOUVEMENTS } from '../src/simulation/mouvements/table'
import type { Barre, Boite, Element } from '../src/ville/elements'
import { Robot, terrainVague } from './robots'

const mur = (z: number, epaisseur: number, hauteur: number, plus: Partial<Boite> = {}): Boite => ({
  forme: 'boite', x: 0, y: 0, z: z + epaisseur / 2, largeur: 40, hauteur, profondeur: epaisseur, matiere: 'mur', ...plus,
})
const barreEn = (z: number, y: number): Barre => ({ forme: 'barre', x: 0, y, z, longueur: 4, rayon: 0.05, matiere: 'corail' })

/** Un robot lancé vers +z depuis z = 0, à cette hauteur. */
function lance(vitesse: number, y: number, ...elements: Element[]): Robot {
  const robot = new Robot(terrainVague(...elements))
  const { corps, jeu } = robot
  corps.placer(0, y, 0, 0)
  if (y > 0) corps.quitterLeSol()
  corps.vz = vitesse
  jeu.elan = vitesse > 8.8 ? 1 : 0
  jeu.diriger(0, 1)
  return robot
}

/** Dashe, et joue jusqu'à la sortie. Renvoie la durée. */
function dasher(robot: Robot): number {
  robot.jeu.demanderDash()
  robot.pas()
  expect(robot.jeu.mouvement).toBe('dash')
  return robot.jusqua(() => robot.jeu.mouvement !== 'dash') + 1 / 120
}

describe('le dash', () => {
  it('file 5 m tout droit, coûte une goutte, et ne ralentit jamais', () => {
    for (const [vitesse, sortie] of [[0, 11.5], [8.8, 11.5], [12.2, 12.2], [16, 16]] as const) {
      const robot = lance(vitesse, 0)
      const { x, z } = robot.corps
      const duree = dasher(robot)
      expect(Math.hypot(robot.corps.x - x, robot.corps.z - z)).toBeCloseTo(5, 1)
      expect(duree).toBeCloseTo(0.17, 1)
      expect(robot.corps.vitesse).toBeCloseTo(sortie, 1)
      expect(robot.jeu.encre.gouttes).toBe(1)
      expect(robot.jeu.mouvement).toBe('course')
    }
  })

  it('ne fait jamais monter : il reste à plat, et rend l’élan qu’il avait vers le haut', () => {
    const robot = lance(10, 0)
    robot.jeu.demanderSaut()
    robot.jeu.ordres.sautGarde = true
    robot.jouer(0.15)
    const { y, vy } = robot.corps
    expect(vy).toBeGreaterThan(4)
    dasher(robot)
    expect(robot.corps.y).toBeCloseTo(y, 1)
    expect(robot.corps.vy).toBeCloseTo(vy, 0)
  })

  it('arrête une chute', () => {
    const robot = lance(6, 30)
    robot.jouer(0.8)
    const { y, vy } = robot.corps
    expect(vy).toBeLessThan(-12)
    dasher(robot)
    expect(robot.corps.y).toBeCloseTo(y, 0)
    expect(robot.corps.vy).toBeGreaterThan(-0.5)
  })

  it('traverse ce qui est mince, s’arrête devant ce qui est épais, et ne sort jamais d’un mur', () => {
    for (let depart = 0.6; depart < 6; depart += 0.35) {
      for (const epaisseur of [0.3, 0.6, 1.5, 3.4]) {
        const robot = lance(10, 0, mur(depart, epaisseur, 6))
        dasher(robot)
        expect(robot.corps.z, `mur de ${epaisseur} m à ${depart.toFixed(2)} m`).toBeGreaterThan(Math.min(5, depart + epaisseur) - 0.4)
        expect(robot.jeu.terrain.mur(robot.corps.x, robot.corps.z, 0.2, 0.5, 1.6)).toBeNull()
      }
    }
    const epais = lance(10, 0, mur(4, 8, 6))
    dasher(epais)
    expect(epais.corps.z).toBeLessThan(4)
    epais.jouer(0.3)
    expect(epais.jeu.mouvement).toBe('grimpe')
  })

  it('ne finit pas dans un mur mince quand un autre l’arrête juste derrière', () => {
    for (let ecart = 0; ecart < 1.6; ecart += 0.1) {
      const robot = lance(10, 0, mur(2.5, 0.5, 6), mur(3 + ecart, 8, 6))
      dasher(robot)
      const { x, z } = robot.corps
      expect(robot.jeu.terrain.mur(x, z, 0.2, 0.5, 1.6), `${ecart.toFixed(1)} m entre les deux`).toBeNull()
      expect(z).toBeGreaterThan(1.5)
    }
  })

  it('ne traverse pas le bord du monde, et ne part pas quand il n’a pas la place', () => {
    const limite = lance(10, 0, mur(3, 0.4, 1.1), mur(3, 0.4, 20, { role: 'limite', y: 1.1 }))
    dasher(limite)
    expect(limite.corps.z).toBeLessThan(3)

    const colle = lance(0, 0, mur(0.4, 8, 6))
    colle.jeu.demanderDash()
    colle.jouer(0.4)
    expect(colle.jeu.encre.gouttes).toBe(2)
    expect(colle.corps.z).toBeLessThan(0.2)
  })

  it('suit le sol : une rampe, un trottoir, le vide', () => {
    const rampe: Element = { forme: 'pente', x: 0, y: 0, z: 5, largeur: 10, hauteur: 2, profondeur: 8, matiere: 'sol' }
    const robot = lance(10, 0, rampe)
    dasher(robot)
    expect(robot.corps.y).toBeCloseTo(((robot.corps.z - 1) / 8) * 2, 1)
    expect(robot.corps.auSol).toBe(true)

    const bord = lance(10, 6, mur(-20, 22, 6))
    bord.jouer(0.05)
    expect(bord.corps.auSol).toBe(true)
    dasher(bord)
    expect(bord.corps.y).toBeCloseTo(6, 1)
    // Parti du sol, il peut encore sauter en ressortant au-dessus du vide.
    bord.jeu.demanderSaut()
    bord.jouer(0.05)
    expect(bord.jeu.mouvement).toBe('saut')
  })

  it('en course murale, il suit le mur, puis s’y remet à courir', () => {
    const cote: Element = { forme: 'boite', x: 1.2, y: 0, z: 20, largeur: 1, hauteur: 12, profondeur: 60, matiere: 'mur' }
    const robot = lance(11, 0, cote)
    robot.jeu.demanderSaut()
    robot.jeu.ordres.sautGarde = true
    robot.jeu.diriger(0.4, 1)
    robot.jusqua(() => robot.jeu.mouvement === 'course murale')
    robot.jouer(0.2)
    const { x, z } = robot.corps
    dasher(robot)
    expect(robot.corps.x).toBeCloseTo(x, 1)
    expect(robot.corps.z - z).toBeCloseTo(5, 1)
    robot.jusqua(() => robot.jeu.mouvement === 'course murale', 0.5)
  })

  it('attrape une barre au passage ou juste après, sauf si Maj est gardé', () => {
    for (let z = 1.8; z < 6.5; z += 0.4) {
      for (const hauteur of [-0.6, 0, 0.6]) {
        const robot = lance(10, 10, barreEn(z, 10 + 1.7 + hauteur))
        robot.jeu.demanderDash()
        const suite: string[] = []
        robot.jouer(0.8, () => suite.push(robot.jeu.mouvement))
        expect(suite, `barre à ${z.toFixed(1)} m, ${hauteur} m plus haut que ses mains`).toContain('barre')
      }
    }
    const refus = lance(10, 10, barreEn(3, 11.7))
    refus.jeu.ordres.glisseGarde = true
    dasher(refus)
    expect(refus.corps.z).toBeCloseTo(5, 0)
  })
})

describe('l’encre', () => {
  it('s’épuise en deux dashs, et ne revient ni en courant ni en attendant', () => {
    const robot = lance(0, 0)
    dasher(robot)
    robot.jouer(0.1)
    dasher(robot)
    robot.jeu.relever()
    robot.jouer(4)
    robot.jeu.demanderDash()
    robot.jouer(0.1)
    expect(robot.jeu.mouvement).toBe('course')
    expect(robot.jeu.relever().map(({ nom }) => nom)).toContain('à sec')
  })

  it('un appui pendant un dash attend la fin : les deux s’enchaînent', () => {
    const robot = lance(8, 0)
    robot.jeu.demanderDash()
    robot.jouer(0.12)
    robot.jeu.demanderDash()
    robot.jouer(0.4)
    expect(robot.jeu.encre.gouttes).toBe(0)
    expect(robot.corps.z).toBeGreaterThan(10)
  })

  it('revient à chaque obstacle franchi, une goutte à la fois', () => {
    const robot = lance(10, 0, mur(8, 0.4, 0.9), mur(18, 0.4, 0.9), mur(28, 0.4, 0.9))
    robot.jeu.encre.depenser(2)
    robot.jusqua(() => robot.corps.z > 12)
    expect(robot.jeu.encre.gouttes).toBe(1)
    robot.jusqua(() => robot.corps.z > 40)
    // La réserve ne déborde pas.
    expect(robot.jeu.encre.gouttes).toBe(2)
  })

  it('ne se gagne pas en rebondissant sans fin au même endroit', () => {
    const robot = lance(0, 12, barreEn(0, 14.4), barreEn(1.4, 14.4))
    robot.jeu.encre.depenser(2)
    robot.jouer(3, () => {
      if (robot.jeu.mouvement === 'barre' && robot.jeu.sautDemande <= 0) robot.jeu.demanderSaut()
    })
    expect(robot.jeu.encre.gouttes).toBeLessThanOrEqual(1)
  })

  it('tout ce qui est du parkour en rend, et rien d’autre', () => {
    expect(MOUVEMENTS.filter(({ rend }) => rend).map(({ nom }) => nom).sort()).toEqual([
      'appui mural', 'barre', 'contre le mur', 'course murale', 'franchir', 'gouttière', 'grimpe', 'hisser', 'monter', 'poteau', 'saut de chat', 'suspendu',
    ])
  })
})
