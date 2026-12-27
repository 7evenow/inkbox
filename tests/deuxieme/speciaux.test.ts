import { describe, expect, it } from 'vitest'
import { hasard } from '../../src/commun/maths'
import { RAYON } from '../../src/simulation/corps'
import type { Boite } from '../../src/ville/elements'
import { salleEssai } from '../../src/ville/salle-essai'
import { face, lui } from './face-a-face'
import { Robot, terrainVague } from './robots'

const mur = (forme: Partial<Boite>): Boite => ({ forme: 'boite', x: 0, y: 0, z: 40, largeur: 60, hauteur: 18, profondeur: 30, matiere: 'mur', ...forme })

/** L1 gardé, puis R2 : à peine, ou jusqu'à ce qu'elle parte toute seule. */
function eclipser(robot: Robot, aFond = true): Robot {
  const { jeu } = robot
  jeu.presser('contre')
  jeu.garder('contre', true)
  robot.jouer(0.05)
  jeu.presser('charge')
  jeu.garder('charge', true)
  robot.jouer(aFond ? 0.4 : 0.02)
  jeu.garder('charge', false)
  jeu.garder('contre', false)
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
  it('le temps ralentit, puis elle est 80 m plus loin, et sa barre est vide', () => {
    const robot = new Robot(terrainVague()).jouer(0.2)
    const { corps } = robot.jeu
    const { z } = corps
    eclipser(robot)
    expect(robot.jeu.mouvement).toBe('éclipse')
    expect(reste(robot)).toBe(0)
    reparue(robot)
    expect(corps.z - z).toBeGreaterThan(75)
    expect(corps.z - z).toBeLessThan(90)
    expect(corps.auSol).toBe(true)
    const noms = robot.relever().map(({ nom }) => nom)
    expect(noms).toContain('ralenti')
    expect(noms).toContain('revoilà')
  })

  it('plus il garde R2, plus elle va loin', () => {
    const loin = [0.02, 0.2, 0.4].map((garde) => {
      const robot = new Robot(terrainVague()).jouer(0.2)
      robot.jeu.garder('contre', true)
      robot.jeu.presser('charge')
      robot.jeu.garder('charge', true)
      robot.jouer(garde).jeu.garder('charge', false)
      return reparue(robot).jeu.corps.z
    })
    expect(loin[0]).toBeGreaterThan(18)
    expect(loin[0]).toBeLessThan(35)
    expect(loin[1]! - loin[0]!).toBeGreaterThan(10)
    expect(loin[2]! - loin[1]!).toBeGreaterThan(10)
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

  it('un immeuble la gêne : elle passe au-dessus, reste en l’air, et a de quoi voler', () => {
    const robot = reparue(eclipser(new Robot(terrainVague(mur({}))).jouer(0.2)))
    const { corps } = robot.jeu
    expect(corps.y).toBeGreaterThan(18)
    expect(corps.y).toBeLessThan(26)
    expect(corps.z).toBeGreaterThan(75)
    expect(robot.jeu.mouvement).toBe('envol')
    expect(reste(robot)).toBeGreaterThan(0)
    expect(reste(robot)).toBeLessThan(plein(robot) * 0.35)
  })

  it('va toujours tout droit, même au coin d’un immeuble', () => {
    const robot = new Robot(terrainVague(mur({ x: 9, largeur: 20, hauteur: 60, profondeur: 14 }))).jouer(0.2)
    const { corps } = robot.jeu
    eclipser(robot)
    let ecart = 0
    robot.jusqua(() => ((ecart = Math.max(ecart, Math.abs(corps.x))), robot.jeu.mouvement !== 'éclipse'), 2)
    expect(ecart).toBeLessThan(0.05)
    expect(corps.z).toBeGreaterThan(75)
    expect(corps.y).toBeGreaterThan(58)
  })

  it('un muret : elle l’enjambe, et retrouve le sol', () => {
    const robot = reparue(eclipser(new Robot(terrainVague(mur({ hauteur: 1.2, profondeur: 1 }))).jouer(0.2)))
    expect(robot.jeu.corps.auSol).toBe(true)
    expect(robot.jeu.corps.z).toBeGreaterThan(75)
  })

  it('sous un toit, face au mur, elle s’arrête devant, et garde sa barre', () => {
    const toit = mur({ y: 4, z: 0, largeur: 100, hauteur: 1, profondeur: 100 })
    const robot = reparue(eclipser(new Robot(terrainVague(mur({ z: 8, hauteur: 4, profondeur: 2, largeur: 100 }), toit)).jouer(0.2)))
    expect(robot.jeu.corps.z).toBeLessThan(7)
    expect(reste(robot.jouer(0.05))).toBe(plein(robot))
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
