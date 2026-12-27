import { describe, expect, it } from 'vitest'
import { hasard } from '../../src/commun/maths'
import { RAYON } from '../../src/simulation/corps'
import type { Boite } from '../../src/ville/elements'
import { salleEssai } from '../../src/ville/salle-essai'
import { face, lui } from './face-a-face'
import { Robot, terrainVague } from './robots'

const mur = (forme: Partial<Boite>): Boite => ({ forme: 'boite', x: 0, y: 0, z: 40, largeur: 60, hauteur: 18, profondeur: 30, matiere: 'mur', ...forme })

/** Un appui bref sur R2. */
function appuyer(robot: Robot): Robot {
  robot.jeu.presser('charge')
  robot.jeu.garder('charge', true)
  robot.jouer(0.02)
  robot.jeu.garder('charge', false)
  return robot
}

/** L1 gardé, puis un appui sur R2. */
function eclipser(robot: Robot): Robot {
  robot.jeu.presser('contre')
  robot.jeu.garder('contre', true)
  appuyer(robot.jouer(0.05)).jeu.garder('contre', false)
  return robot
}

/** Jusqu'à ce qu'on la revoie. */
function reparue(robot: Robot): Robot {
  robot.jusqua(() => robot.jeu.mouvement !== 'éclipse', 2)
  return robot
}

const plein = ({ jeu: { pouvoirs } }: Robot) => pouvoirs.reglages.vol.duree
const reste = ({ jeu: { pouvoirs } }: Robot) => pouvoirs.resteDeVol

describe('L1 et R2 : elle s’éclipse', () => {
  it('le temps ralentit, puis elle est à l’autre bout de la rue, et sa barre est vide', () => {
    const robot = eclipser(new Robot(terrainVague()).jouer(0.2))
    expect(robot.jeu.mouvement).toBe('éclipse')
    expect(robot.relever().some(({ nom }) => nom === 'ralenti')).toBe(true)
    expect(reste(robot)).toBeLessThan(plein(robot) * 0.05)
    const { z } = robot.jeu.corps
    reparue(robot)
    expect(robot.jeu.corps.z - z).toBeGreaterThan(75)
    expect(robot.jeu.corps.z - z).toBeLessThan(90)
    expect(robot.jeu.corps.auSol).toBe(true)
    expect(robot.relever().some(({ nom }) => nom === 'revoilà')).toBe(true)
  })

  it('part aussi si R2 est pressé juste avant L1', () => {
    const robot = new Robot(terrainVague()).jouer(0.2)
    robot.jeu.presser('charge')
    robot.jeu.garder('charge', true)
    robot.jouer(0.05)
    robot.jeu.presser('contre')
    robot.jeu.garder('contre', true)
    expect(robot.jouer(0.05).jeu.mouvement).toBe('éclipse')
  })

  it('part en l’air, là où il regarde', () => {
    const robot = new Robot(terrainVague()).jouer(0.2)
    robot.jeu.presser('saut')
    robot.jouer(0.25)
    expect(robot.jeu.corps.auSol).toBe(false)
    robot.jeu.ordres.hausse = 0.5
    reparue(eclipser(robot))
    expect(robot.jeu.corps.y).toBeGreaterThan(20)
  })

  it('devant un immeuble, elle s’envole toute seule et passe par-dessus', () => {
    const robot = reparue(eclipser(new Robot(terrainVague(mur({}))).jouer(0.2)))
    expect(robot.jeu.corps.y).toBeGreaterThan(17)
    expect(robot.jeu.corps.z).toBeGreaterThan(25)
  })

  it('elle contourne le coin d’un immeuble', () => {
    const robot = eclipser(new Robot(terrainVague(mur({ x: 9, largeur: 20, hauteur: 60, profondeur: 14 }))).jouer(0.2))
    reparue(robot)
    expect(robot.jeu.corps.z).toBeGreaterThan(50)
    expect(robot.jeu.corps.y).toBeLessThan(5)
  })

  it('d’où qu’elle parte en ville, elle ne finit jamais dans un mur, et peut toujours repartir', () => {
    const robot = new Robot(salleEssai())
    const { jeu, jeu: { corps, terrain } } = robot
    const tirage = hasard(5)
    for (let partis = 0, essais = 0; partis < 25 && essais < 600; essais++) {
      const [x, z, cap] = [(tirage() - 0.5) * 120, (tirage() - 0.5) * 120, tirage() * Math.PI * 2]
      const sol = terrain.sol(x, z, 0.2, tirage() < 0.7 ? 1 : 60)
      if (!sol || terrain.mur(x, z, RAYON + 0.05, sol.hauteur + 0.3, sol.hauteur + 1.7)) continue
      corps.placer(x, sol.hauteur, z, cap)
      jeu.diriger(0, 0)
      jeu.regarder(cap, 0)
      robot.jouer(0.05)
      jeu.pouvoirs.resteDeVol = plein(robot)
      eclipser(robot)
      if (jeu.mouvement !== 'éclipse') continue
      partis++
      reparue(robot)
      expect(jeu.mouvement).not.toBe('éclipse')
      expect(terrain.mur(corps.x, corps.z, RAYON - 0.06, corps.y + 0.5, corps.y + 1.6)).toBeNull()
      const [ici, la] = [corps.x, corps.z]
      let loin = 0
      for (let quart = 0; quart < 4 && loin < 1; quart++) {
        jeu.diriger(Math.sin(cap + quart * 1.57), Math.cos(cap + quart * 1.57))
        robot.jouer(0.4)
        loin = Math.max(loin, Math.hypot(corps.x - ici, corps.z - la))
      }
      expect(loin).toBeGreaterThan(1)
    }
  }, 30_000)

  it('ne touche personne en route', () => {
    const robot = face([[12, 0.4], [18, -0.4]]).jouer(0.2)
    reparue(eclipser(robot))
    expect(robot.relever().some(({ nom }) => nom === 'touché')).toBe(false)
    expect(robot.jeu.corps.z).toBeGreaterThan(30)
    expect(lui(robot).debout).toBe(true)
  })

  it('sans sa barre, elle ne part pas', () => {
    const robot = new Robot(terrainVague()).jouer(0.2)
    robot.jeu.presser('saut')
    robot.jouer(0.25)
    robot.jeu.pouvoirs.resteDeVol = 0
    expect(eclipser(robot).jeu.mouvement).not.toBe('éclipse')
  })

  it('le sol lui rend sa barre peu à peu', () => {
    const robot = reparue(eclipser(new Robot(terrainVague()).jouer(0.2))).jouer(0.2)
    expect(reste(robot)).toBeGreaterThan(0)
    expect(reste(robot)).toBeLessThan(plein(robot) * 0.6)
    expect(reste(robot.jouer(1.3))).toBe(plein(robot))
  })

  it('L1 gardé avec R1 : sa propulsion ordinaire', () => {
    const robot = new Robot(terrainVague()).jouer(0.2)
    robot.jeu.presser('contre')
    robot.jeu.garder('contre', true)
    robot.jouer(0.05).jeu.presser('propulsion')
    expect(robot.jouer(0.05).jeu.mouvement).toBe('propulsion')
  })
})
