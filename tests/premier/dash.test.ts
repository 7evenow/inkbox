import { describe, expect, it } from 'vitest'
import { MOUVEMENTS } from '../../src/persos/premier/simulation/mouvements'
import type { Barre, Boite, Element } from '../../src/ville/elements'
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
  robot.jeu.presser('dash')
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
      expect(robot.jeu.pouvoirs.encre.gouttes).toBe(1)
      expect(robot.jeu.mouvement).toBe('course')
    }
  })

  it('regard droit, il reste à plat, et rend l’élan qu’il avait vers le haut', () => {
    const robot = lance(10, 0)
    robot.jeu.presser('saut')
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
    colle.jeu.presser('dash')
    colle.jouer(0.4)
    expect(colle.jeu.pouvoirs.encre.gouttes).toBe(2)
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
    bord.jeu.presser('saut')
    bord.jouer(0.05)
    expect(bord.jeu.mouvement).toBe('saut')
  })

  it('en course murale, il suit le mur, puis s’y remet à courir', () => {
    const cote: Element = { forme: 'boite', x: 1.2, y: 0, z: 20, largeur: 1, hauteur: 12, profondeur: 60, matiere: 'mur' }
    const robot = lance(11, 0, cote)
    robot.jeu.presser('saut')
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

  it('attrape une barre au passage ou juste après, sauf si Ctrl est gardé', () => {
    for (let z = 1.8; z < 6.5; z += 0.4) {
      for (const hauteur of [-0.6, 0, 0.6]) {
        const robot = lance(10, 10, barreEn(z, 10 + 1.7 + hauteur))
        robot.jeu.presser('dash')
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

describe('le dash suit le regard', () => {
  /** Dashe en levant les yeux de `hausse` radians. Renvoie ce qu'il a gagné en hauteur. */
  const dasherVers = (robot: Robot, hausse: number, lacet = 0): number => {
    const { y } = robot.corps
    robot.jeu.regarder(lacet, hausse)
    dasher(robot)
    return robot.corps.y - y
  }
  const dansUnSolide = ({ jeu, corps }: Robot) => jeu.terrain.mur(corps.x, corps.z, 0.15, corps.y + 0.56, corps.y + 0.9) !== null

  it('part là où regarde le joueur, s’il ne pousse nulle part', () => {
    const robot = lance(0, 0)
    robot.jeu.diriger(0, 0)
    dasherVers(robot, 0, Math.PI / 2)
    expect(robot.corps.x).toBeCloseTo(5, 1)
    expect(robot.corps.z).toBeCloseTo(0, 1)
  })

  it('monte de plus en plus quand le joueur lève les yeux', () => {
    const gains = [0, 0.2, 0.25, 0.4, 0.6, 0.8].map((hausse) => dasherVers(lance(10, 0), hausse))
    expect(gains[0]).toBe(0)
    expect(gains[1]).toBe(0)
    expect(gains[2]).toBeGreaterThan(1.2)
    expect(gains[3]).toBeGreaterThan(gains[2]! + 1)
    expect(gains[4]).toBeCloseTo(5 * Math.sin((55 * Math.PI) / 180), 1)
    expect(gains[5]).toBeCloseTo(gains[4]!)
  })

  it('en ressort avec de l’élan vers le haut, et file moins vite devant', () => {
    const robot = lance(10, 0)
    dasherVers(robot, 0.8)
    expect(robot.corps.vy).toBeCloseTo(9, 0)
    expect(robot.corps.vitesse).toBeCloseTo(6.6, 1)
    expect(robot.jeu.mouvement).toBe('envol')
  })

  it('plonge quand le joueur regarde en bas, mais seulement en l’air', () => {
    expect(dasherVers(lance(10, 0), -1)).toBe(0)
    const robot = lance(10, 30)
    expect(dasherVers(robot, -1)).toBeCloseTo(-4.1, 1)
    expect(robot.corps.vy).toBeLessThan(-12)
    // Il ne plonge pas pour un regard à peine baissé.
    expect(dasherVers(lance(10, 30), -0.4)).toBeCloseTo(0, 1)
  })

  it('un plongeon qui finit au sol devient de la vitesse', () => {
    const robot = lance(14, 2)
    dasherVers(robot, -1)
    expect(robot.corps.auSol).toBe(true)
    expect(robot.corps.vitesse).toBeCloseTo(14, 0)
    expect(robot.jeu.mouvement).toBe('course')
  })

  it('monte le long d’un mur trop épais, puis y grimpe, ou passe par-dessus', () => {
    const haut = lance(10, 0, mur(2, 8, 20))
    expect(dasherVers(haut, 0.8)).toBeGreaterThan(3)
    expect(haut.corps.z).toBeLessThan(2)
    haut.jouer(0.1)
    expect(haut.jeu.mouvement).toBe('grimpe')

    const bas = lance(10, 0, mur(2, 8, 2.6))
    dasherVers(bas, 0.8)
    expect(bas.corps.y).toBeGreaterThan(2.6)
    expect(bas.corps.z).toBeGreaterThan(2)
  })

  it('traverse un plancher mince, et glisse sous un plancher épais', () => {
    const plancher = (y: number, hauteur: number): Boite => ({ forme: 'boite', x: 0, y, z: 0, largeur: 40, hauteur, profondeur: 40, matiere: 'mur' })
    const mince = lance(6, 0, plancher(3, 0.3))
    dasherVers(mince, 0.8)
    expect(mince.corps.y).toBeGreaterThan(3.2)
    const epais = lance(6, 0, plancher(3, 9))
    dasherVers(epais, 0.8)
    expect(epais.corps.y).toBeLessThan(2.2)
    expect(epais.corps.z).toBeGreaterThan(3)
  })

  it('ne finit jamais dans un solide', () => {
    for (const hausse of [0.3, 0.5, 0.8, -0.6, -1.1]) {
      for (let z = 0.6; z < 6; z += 0.45) {
        for (const epaisseur of [0.3, 1.5, 3.4, 9]) {
          for (const [bas, hauteur] of [[0, 2], [0, 14], [2.5, 0.4], [3, 6]] as const) {
            // Un petit sol : cette ville se construit des centaines de fois.
            const sol: Boite = { forme: 'boite', x: 0, y: -1, z: 0, largeur: 60, hauteur: 1, profondeur: 60, matiere: 'sol' }
            const robot = new Robot({ ...terrainVague(), elements: [sol, mur(z, epaisseur, hauteur, { y: bas })] })
            if (hausse < 0) {
              robot.corps.placer(0, 6, 0, 0)
              robot.corps.quitterLeSol()
            }
            robot.corps.vz = 10
            robot.jeu.diriger(0, 1)
            robot.jeu.regarder(0, hausse)
            robot.jeu.presser('dash')
            robot.pas()
            if (robot.jeu.mouvement === 'dash') robot.jusqua(() => robot.jeu.mouvement !== 'dash')
            expect(dansUnSolide(robot), `regard ${hausse}, bloc à ${z.toFixed(1)} m, épais de ${epaisseur} m, de ${bas} m à ${bas + hauteur} m`).toBe(false)
          }
        }
      }
    }
  })
})

describe('l’encre', () => {
  it('s’épuise en deux dashs, et revient toute seule au sol, une goutte par seconde', () => {
    const robot = lance(0, 0)
    dasher(robot)
    robot.jouer(0.1)
    dasher(robot)
    robot.relever()
    robot.jeu.presser('dash')
    robot.jouer(0.3)
    expect(robot.jeu.mouvement).toBe('course')
    expect(robot.relever().map(({ nom }) => nom)).toContain('à sec')
    robot.jouer(0.8)
    expect(robot.jeu.pouvoirs.encre.gouttes).toBe(1)
    robot.jouer(1)
    expect(robot.jeu.pouvoirs.encre.gouttes).toBe(2)
  })

  it('attend qu’il se pose pour revenir, puis revient d’un coup s’il est resté longtemps en l’air', () => {
    const robot = lance(0, 30)
    robot.jeu.pouvoirs.encre.depenser(2)
    robot.jouer(1.2)
    expect(robot.corps.auSol).toBe(false)
    expect(robot.jeu.pouvoirs.encre.gouttes).toBe(0)
    robot.jusqua(() => robot.corps.auSol)
    robot.jouer(0.05)
    expect(robot.jeu.pouvoirs.encre.gouttes).toBeGreaterThanOrEqual(1)
  })

  it('un appui pendant un dash attend la fin : les deux s’enchaînent', () => {
    const robot = lance(8, 0)
    robot.jeu.presser('dash')
    robot.jouer(0.12)
    robot.jeu.presser('dash')
    robot.jouer(0.4)
    expect(robot.jeu.pouvoirs.encre.gouttes).toBe(0)
    expect(robot.corps.z).toBeGreaterThan(10)
  })

  it('revient à chaque obstacle franchi, une goutte à la fois', () => {
    const robot = lance(10, 0, mur(8, 0.4, 0.9), mur(18, 0.4, 0.9), mur(28, 0.4, 0.9))
    robot.jeu.pouvoirs.reglages.pouvoirs.retour = 5
    robot.jeu.pouvoirs.encre.depenser(2)
    robot.jusqua(() => robot.corps.z > 12)
    expect(robot.jeu.pouvoirs.encre.gouttes).toBe(1)
    robot.jusqua(() => robot.corps.z > 40)
    // La réserve ne déborde pas.
    expect(robot.jeu.pouvoirs.encre.gouttes).toBe(2)
  })

  it('ne se gagne pas en rebondissant sans fin au même endroit', () => {
    const robot = lance(5, 12.7, barreEn(1.2, 14.4), barreEn(3, 14.4))
    const { jeu, corps } = robot
    jeu.pouvoirs.encre.depenser(2)
    robot.jouer(3, () => {
      if (jeu.mouvement !== 'barre') return
      jeu.diriger(0, corps.z < 2.1 ? 1 : -1)
      if (jeu.sautDemande <= 0) jeu.presser('saut')
    })
    expect(robot.relever().filter(({ nom }) => nom === 'prise').length).toBeGreaterThan(3)
    expect(corps.y).toBeGreaterThan(10)
    expect(jeu.pouvoirs.encre.gouttes).toBe(1)
  })

  it('tout ce qui est du parkour en rend, et rien d’autre', () => {
    expect(MOUVEMENTS.filter(({ rend }) => rend).map(({ nom }) => nom).sort()).toEqual([
      'appui mural', 'barre', 'contre le mur', 'course murale', 'franchir', 'gouttière', 'grimpe', 'hisser', 'monter', 'mur d’encre', 'poteau', 'saut de chat', 'suspendu',
    ])
  })
})
