import { describe, expect, it } from 'vitest'
import { chercherUnBord } from '../../src/persos/premier/simulation/pouvoirs/bord'
import { bloc } from '../../src/ville/formes'
import { Robot, terrainVague } from './robots'

/** Il court vers +z, et regarde dans cette direction. En radians, positif vers le haut. */
function lance(robot = new Robot(), hausse = 0): Robot {
  robot.jeu.diriger(0, 1)
  robot.jeu.regarder(0, hausse)
  robot.jouer(1.5)
  return robot
}

function tracer({ jeu }: Robot): void {
  jeu.pouvoirs.gardes.rail = true
  jeu.presser('rail')
  jeu.pas()
  expect(jeu.mouvement).toBe('rail')
}

describe('le rail d’encre', () => {
  it('coûte une goutte, l’emmène tout droit au-dessus du sol, et finit au bout de sa longueur', () => {
    const robot = lance()
    const { corps, jeu, jeu: { pouvoirs: { reglages } } } = robot
    const { z } = corps
    tracer(robot)
    expect(jeu.pouvoirs.encre.gouttes).toBe(reglages.pouvoirs.gouttes - 1)
    robot.jouer(0.5)
    expect(corps.y).toBeGreaterThan(0.3)
    expect(corps.y).toBeLessThan(0.6)
    expect(corps.vitesse).toBeCloseTo(reglages.pouvoirs.railVitesse, 0)
    robot.jusqua(() => jeu.mouvement !== 'rail', 4)
    expect(corps.z - z).toBeGreaterThan(reglages.pouvoirs.rail - 1)
    expect(corps.z - z).toBeLessThan(reglages.pouvoirs.rail + 1)
    expect(corps.vitesse).toBeGreaterThan(14)
  })

  it('monte et descend avec le regard : plus lent en montant, plus rapide en descendant', () => {
    const robot = lance(new Robot(), 0.7)
    const { corps, jeu } = robot
    tracer(robot)
    robot.jouer(1)
    expect(corps.y).toBeGreaterThan(5)
    const montee = jeu.pouvoirs.rail.allure
    expect(montee).toBeLessThan(12.5)
    jeu.regarder(0, -0.8)
    robot.jouer(0.6)
    expect(jeu.pouvoirs.rail.allure).toBeGreaterThan(montee + 5)
  })

  it('se courbe vers là où il pousse, sans à-coup', () => {
    const robot = lance()
    const { corps, jeu } = robot
    tracer(robot)
    robot.jouer(0.2)
    jeu.diriger(1, 0)
    let { direction } = corps
    robot.jouer(0.9, () => {
      expect(Math.abs(corps.direction - direction)).toBeLessThan(0.04)
      direction = corps.direction
    })
    expect(corps.direction).toBeCloseTo(Math.PI / 2, 1)
    expect(corps.vitesse).toBeGreaterThan(14)
  })

  it('change une chute en vitesse, sans roulade à l’arrivée', () => {
    const robot = new Robot(terrainVague(...bloc(0, 0, 10, 20, 10)))
    const { corps, jeu } = robot
    corps.placer(0, 20, 4, 0)
    jeu.diriger(0, 1)
    jeu.regarder(0, 0)
    robot.jusqua(() => corps.y < 8, 4)
    expect(corps.vy).toBeLessThan(-20)
    tracer(robot)
    robot.jouer(0.5)
    expect(corps.y).toBeGreaterThan(0.2)
    expect(corps.vitesse).toBeGreaterThan(19)
    jeu.pouvoirs.gardes.rail = false
    robot.relever()
    robot.jusqua(() => corps.auSol, 3)
    expect(robot.relever().some(({ nom }) => nom === 'roulade')).toBe(false)
  })

  it('s’arrête dès que la touche est lâchée, sans rien perdre de son élan', () => {
    const robot = lance(new Robot(), 0.6)
    const { corps, jeu } = robot
    tracer(robot)
    robot.jouer(0.7)
    const avant = Math.hypot(corps.vitesse, corps.vy)
    jeu.pouvoirs.gardes.rail = false
    robot.pas()
    robot.pas()
    expect(jeu.mouvement).toBe('envol')
    expect(Math.hypot(corps.vitesse, corps.vy)).toBeGreaterThan(avant - 1)
  })

  it('le laisse sauter, puis sauter encore, puis dasher', () => {
    const robot = lance()
    const { corps, jeu } = robot
    tracer(robot)
    robot.jouer(0.5)
    jeu.presser('saut')
    robot.pas()
    expect(jeu.mouvement).toBe('envol')
    expect(corps.vy).toBeGreaterThan(8)
    // La touche encore gardée ne relance pas un rail toute seule.
    robot.jouer(0.4)
    expect(jeu.mouvement).toBe('envol')
    jeu.presser('saut')
    robot.pas()
    expect(jeu.mouvement).toBe('second saut')
    robot.jouer(0.2)
    jeu.presser('dash')
    robot.pas()
    expect(jeu.mouvement).toBe('dash')
  })

  it('laisse le fouet et le dash l’interrompre', () => {
    const dashe = lance()
    tracer(dashe)
    dashe.jouer(0.3)
    dashe.jeu.presser('dash')
    dashe.pas()
    expect(dashe.jeu.mouvement).toBe('dash')

    const fouette = lance(new Robot(terrainVague(...bloc(0, 60, 20, 8, 10))), 0.2)
    tracer(fouette)
    fouette.jusqua(() => chercherUnBord(fouette.jeu) !== null, 2)
    fouette.jeu.presser('fouet')
    fouette.pas()
    expect(fouette.jeu.mouvement).toBe('fouet')
  })

  it('longe un mur pris de biais, et lâche celui qu’il prend de face', () => {
    const biais = new Robot(terrainVague(...bloc(8, 40, 10, 20, 80)))
    lance(biais)
    biais.jeu.diriger(0.5, 0.87)
    tracer(biais)
    biais.jouer(1.2)
    expect(biais.jeu.mouvement).toBe('rail')
    expect(biais.corps.x).toBeLessThan(3)
    expect(biais.corps.vz).toBeGreaterThan(8)

    const face = lance(new Robot(terrainVague(...bloc(0, 40, 20, 20, 20))))
    tracer(face)
    face.jusqua(() => face.jeu.mouvement !== 'rail', 3)
    expect(face.corps.z).toBeGreaterThan(29)
    expect(face.corps.z).toBeLessThan(30)
  })

  it('passe par-dessus les obstacles bas sans ralentir', () => {
    for (const haut of [0.6, 1.2, 1.7]) {
      const robot = lance(new Robot(terrainVague(...bloc(0, 30, 8, haut, 3))))
      tracer(robot)
      let lent = Infinity
      robot.jouer(1.4, () => (lent = Math.min(lent, Math.hypot(robot.corps.vitesse, robot.corps.vy))))
      expect(robot.jeu.mouvement, `obstacle de ${haut} m`).toBe('rail')
      expect(robot.corps.z).toBeGreaterThan(33)
      expect(lent).toBeGreaterThan(11)
    }
  })

  it('ne part pas sans encre, et le dit', () => {
    const robot = lance()
    const { jeu } = robot
    jeu.pouvoirs.encre.gouttes = 0
    robot.relever()
    jeu.pouvoirs.gardes.rail = true
    jeu.presser('rail')
    jeu.pas()
    expect(jeu.mouvement).toBe('course')
    expect(robot.relever().some(({ nom }) => nom === 'à sec')).toBe(true)
  })
})
