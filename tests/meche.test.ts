import { describe, expect, it } from 'vitest'
import { BORD, enZ, SECONDE, TOUR } from '../src/ville/avenue'
import type { Boite, Element } from '../src/ville/elements'
import { salleEssai } from '../src/ville/salle-essai'
import { Robot, terrainVague } from './robots'

const immeuble = (x: number, z: number, longueur: number, haut = 30): Boite => ({
  forme: 'boite', x, y: 0, z, largeur: 10, hauteur: haut, profondeur: longueur, matiere: 'mur',
})
const RUE = [immeuble(15, 60, 160), immeuble(-15, 60, 160)]

/** Un robot lancé vers +z entre deux rangées d'immeubles, à cette hauteur. */
function dansLaRue(vitesse: number, y: number, elements: Element[] = RUE): Robot {
  const robot = new Robot(terrainVague(...elements))
  const { corps, jeu } = robot
  corps.placer(0, y, 0, 0)
  if (y > 0) corps.quitterLeSol()
  corps.vz = vitesse
  jeu.diriger(0, 1)
  return robot
}

function accrocher({ jeu }: Robot): void {
  jeu.ordres.mecheGardee = true
  jeu.demanderMeche()
}

/** Se balance jusqu'à cet angle devant lui, puis lâche. */
function balancer(robot: Robot, angle = 0.7): void {
  const { jeu } = robot
  accrocher(robot)
  robot.jusqua(() => jeu.mouvement === 'mèche', 1)
  robot.jusqua(() => jeu.corde.angle > angle || jeu.mouvement !== 'mèche', 4)
  jeu.ordres.mecheGardee = false
  robot.pas()
}

describe('la mèche', () => {
  it('l’arrache du sol et le lance plus vite qu’il ne court, sans jamais le freiner d’un coup', () => {
    const robot = dansLaRue(8.8, 0)
    const { corps, jeu } = robot
    accrocher(robot)
    robot.pas()
    expect(jeu.mouvement).toBe('mèche')
    let avant = corps.vitesse
    while (jeu.corde.angle < 0.7) {
      robot.pas()
      expect(corps.vitesse).toBeGreaterThan(avant - 0.6)
      avant = corps.vitesse
    }
    jeu.ordres.mecheGardee = false
    robot.pas()
    expect(jeu.mouvement).toBe('envol')
    expect(corps.vitesse).toBeGreaterThan(14)
    expect(corps.vy).toBeGreaterThan(8)
    expect(corps.y).toBeGreaterThan(3)
  })

  it('s’enchaîne d’un côté puis de l’autre, sans retomber', () => {
    const robot = dansLaRue(12, 6)
    const cotes: number[] = []
    for (let i = 0; i < 4; i++) {
      balancer(robot)
      cotes.push(robot.jeu.corde.cote)
      robot.jusqua(() => robot.corps.vy < 1, 3)
      expect(robot.corps.auSol).toBe(false)
    }
    expect(cotes.slice(1).every((cote, i) => cote === -cotes[i]!)).toBe(true)
    expect(robot.corps.z).toBeGreaterThan(60)
  })

  it('ne coûte pas d’encre, et rend le second saut', () => {
    const robot = dansLaRue(10, 8)
    robot.jeu.demanderSaut()
    robot.jouer(0.2)
    expect(robot.jeu.sautsEnLAir).toBe(0)
    balancer(robot)
    expect(robot.jeu.sautsEnLAir).toBe(1)
    expect(robot.jeu.encre.gouttes).toBe(2)
  })

  it('sans rien d’assez haut, il ne se passe rien', () => {
    const robot = dansLaRue(8, 0, [immeuble(12, 20, 20, 3)])
    accrocher(robot)
    expect(robot.jeu.relever().at(-1)).toEqual({ nom: 'mèche', genre: 'ratée' })
    robot.jouer(0.3)
    expect(robot.jeu.mouvement).toBe('course')
  })

  it('gardée, elle part dès qu’il y a de quoi s’accrocher', () => {
    const robot = dansLaRue(8.8, 0, [immeuble(15, 90, 40), immeuble(-15, 90, 40)])
    accrocher(robot)
    robot.jouer(0.5)
    expect(robot.jeu.mouvement).toBe('course')
    robot.jusqua(() => robot.jeu.mouvement === 'mèche', 8)
  })

  it('Espace le détache en sautant, Maj le laisse tomber', () => {
    const saute = dansLaRue(10, 8)
    accrocher(saute)
    saute.jouer(0.5)
    saute.jeu.demanderSaut()
    saute.pas()
    expect(saute.jeu.mouvement).toBe('envol')
    expect(saute.corps.vy).toBeGreaterThan(8)
    // La mèche, toujours gardée, ne repart pas toute seule.
    saute.jouer(0.2)
    expect(saute.jeu.mouvement).not.toBe('mèche')

    const lache = dansLaRue(10, 8)
    accrocher(lache)
    lache.jouer(0.5)
    lache.jeu.ordres.glisseGarde = true
    lache.pas()
    expect(lache.jeu.mouvement).toBe('chute')
  })

  it('sans direction, il finit par pendre, sans toucher le sol', () => {
    const robot = dansLaRue(10, 6)
    accrocher(robot)
    robot.jouer(0.2)
    robot.jeu.diriger(0, 0)
    robot.jouer(14)
    expect(robot.jeu.mouvement).toBe('mèche')
    expect(robot.corps.vitesse).toBeLessThan(2)
    expect(robot.corps.y).toBeGreaterThan(0.5)
  })

  it('traverse toute l’avenue, du bord de la terrasse jusqu’à la tour', () => {
    for (const angle of [0.5, 0.7, 0.9]) {
      const robot = new Robot(salleEssai())
      const { corps, jeu } = robot
      corps.placer(0, 0, -16, Math.PI)
      jeu.diriger(0, -1)
      jeu.relever()
      robot.jusqua(() => corps.z < BORD + 0.4)
      jeu.demanderSaut()
      jeu.ordres.sautGarde = true
      robot.jouer(0.25)
      jeu.ordres.sautGarde = false
      robot.jusqua(() => {
        if (jeu.mouvement === 'mèche') jeu.ordres.mecheGardee = jeu.corde.angle < angle
        else if (!corps.auSol && corps.vy < 2 && !jeu.ordres.mecheGardee && corps.z > enZ(SECONDE.a)) accrocher(robot)
        return corps.z < enZ(TOUR.de) + 1
      }, 20)
      expect(jeu.relever().some(({ nom }) => nom === 'retour'), `lâchée à ${angle}`).toBe(false)
    }
  })
})
