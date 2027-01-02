import { describe, expect, it } from 'vitest'
import { salleEssai } from '../../src/ville/salle-essai'
import { Robot, terrainVague } from './robots'

const DT = 1 / 120
function courir(robot: Robot, temps = 1): Robot {
  robot.jeu.diriger(0, 1)
  return robot.jouer(temps)
}
/** En l'air, lancée vers z à cette vitesse. */
function lancer(vite: number, haut = 60): Robot {
  const robot = new Robot(terrainVague())
  robot.corps.placer(0, haut, 0, 0)
  robot.corps.quitterLeSol()
  robot.corps.filer(0, vite)
  return robot.jouer(0.2)
}
function esquiver(robot: Robot, angle: number | null): string {
  if (angle === null) robot.jeu.diriger(0, 0)
  else robot.jeu.diriger(Math.sin(angle), Math.cos(angle))
  robot.jeu.presser('glisse')
  robot.pas()
  expect(robot.jeu.mouvement).toBe('esquive libre')
  return robot.jeu.pouvoirs.libre!.geste.nom
}
const finir = (robot: Robot) => robot.jusqua(() => robot.jeu.mouvement !== 'esquive libre', 1)

describe('son esquive, sans personne', () => {
  it('de côté, au sol : sept fois sur dix en glissant, trois fois sur dix en se jetant', () => {
    const robot = new Robot(terrainVague())
    robot.jouer(0.3)
    let glissees = 0
    for (let n = 0; n < 1000; n++) {
      robot.jeu.diriger(0, 0)
      robot.corps.placer(0, 0, 0, 0)
      robot.jouer(0.16)
      if (esquiver(robot, n % 2 ? Math.PI / 2 : -Math.PI / 2) === 'Esquive glissee') glissees++
      robot.jeu.diriger(0, 0)
      finir(robot)
    }
    expect(glissees).toBeGreaterThan(650)
    expect(glissees).toBeLessThan(750)
  })

  it('en l’air, elle ne glisse jamais', () => {
    for (let n = 0; n < 60; n++) expect(esquiver(lancer(12), n % 2 ? Math.PI / 2 : -Math.PI / 2)).toBe('Esquive sautee')
  })

  it.each([['devant', 0, 'Esquive lancee'], ['derrière', Math.PI, 'Esquive arriere'], ['sans rien pousser', null, 'Esquive arriere']] as const)('%s, au sol et en l’air', (_, angle, nom) => {
    const auSol = new Robot(terrainVague())
    auSol.jouer(0.3)
    expect(esquiver(auSol, angle)).toBe(nom)
    expect(esquiver(courir(new Robot(terrainVague())), angle)).toBe(nom)
    expect(esquiver(lancer(20), angle)).toBe(nom)
  })

  it('elle a déjà commencé à tourner quand il appuie : c’est encore de côté', () => {
    const robot = courir(new Robot(terrainVague()))
    robot.jeu.diriger(1, 0)
    robot.jouer(0.1)
    expect(['Esquive glissee', 'Esquive sautee']).toContain(esquiver(robot, Math.PI / 2))
  })

  it('en plein vol, garde son élan, part de côté, et reprend son vol', () => {
    const robot = lancer(30)
    robot.jeu.garder('charge', true)
    robot.jeu.presser('charge')
    robot.jeu.diriger(0, 1)
    robot.jeu.regarder(0, 0)
    robot.jouer(0.5)
    expect(robot.jeu.mouvement).toBe('vol')
    const { x, y } = robot.corps
    const vite = robot.corps.vitesse
    esquiver(robot, Math.PI / 2)
    finir(robot)
    robot.jeu.diriger(0, 1)
    robot.jouer(0.05)
    expect(robot.jeu.mouvement).toBe('vol')
    expect(robot.corps.x - x).toBeGreaterThan(4)
    expect(robot.corps.x - x).toBeLessThan(7)
    expect(Math.abs(robot.corps.y - y)).toBeLessThan(1.5)
    expect(robot.corps.vitesse).toBeGreaterThan(vite * 0.93)
    expect(robot.corps.vitesse).toBeLessThan(vite * 1.05)
  })

  it('d’esquive en esquive, elle n’accélère pas et finit toujours par retomber', () => {
    const robot = lancer(20, 40)
    let record = 0
    for (let t = 0; t < 6 && !robot.corps.auSol; t += DT) {
      robot.jeu.diriger(0, 1)
      if (robot.jeu.glisseDemandee <= 0) robot.jeu.presser('glisse')
      robot.pas()
      if (robot.jeu.pouvoirs.libre?.place === 0 || robot.jeu.mouvement === 'chute') record = Math.max(record, robot.corps.vitesse)
      if (robot.jeu.pouvoirs.libre) expect(Math.hypot(robot.jeu.pouvoirs.libre.vx, robot.jeu.pouvoirs.libre.vz)).toBeLessThan(20.5)
    }
    expect(record).toBeLessThan(21)
    expect(robot.corps.auSol).toBe(true)
  })

  it('sous quelque chose de trop bas, la même touche la fait encore passer en glissant', () => {
    const robot = new Robot(salleEssai())
    robot.corps.placer(-15, 0, -8, 0)
    robot.jeu.diriger(0, 1)
    robot.jusqua(() => robot.corps.z > -1.5)
    robot.jeu.presser('glisse')
    robot.jeu.garder('glisse', true)
    robot.pas()
    expect(robot.jeu.mouvement).toBe('glissade')
    robot.jusqua(() => robot.corps.z > 7.5, 3)
    expect(robot.corps.y).toBe(0)
  })

  it('accrochée à un bord, elle le lâche sans esquiver', () => {
    const robot = new Robot(terrainVague())
    robot.jeu.lancer('suspendu')
    robot.corps.y = 5
    robot.corps.quitterLeSol()
    robot.jeu.presser('glisse')
    expect(robot.jeu.glisseDemandee).toBeLessThanOrEqual(0)
  })
})
