import { describe, expect, it } from 'vitest'
import type { Mannequin } from '../src/simulation/adversaires/mannequin'
import { BAS, DEPART, ENTREE, ENTREPOT, GARAGE, GROUPES, GUET, HAUT, PASSAGE, RAMPE } from '../src/ville/quartier'
import { salleEssai } from '../src/ville/salle-essai'
import { taper } from './combattre'
import { Robot } from './robots'

const VILLE = salleEssai()
const milieu = ([de, a]: readonly [number, number]): number => (de + a) / 2

/** Un robot posé là, tourné vers ce point, et qui y court si on veut. */
function robotEn(x: number, y: number, z: number, vers: readonly [number, number], court = true, ville = VILLE): Robot {
  const robot = new Robot(ville)
  const [dx, dz] = [vers[0] - x, vers[1] - z]
  const loin = Math.hypot(dx, dz)
  robot.corps.placer(x, y, z, Math.atan2(dx, dz))
  robot.jeu.regarder(Math.atan2(dx, dz), 0)
  if (court) robot.jeu.diriger(dx / loin, dz / loin)
  return robot
}

const groupe = ({ jeu }: Robot, numero: number): Mannequin[] => jeu.adversaires.mannequins.filter(({ depart }) => depart.groupe === numero)

describe('le quartier des combats', () => {
  it('ses groupes vont de un à huit, et chacun tient debout à sa place, au sol ou sur son toit', () => {
    expect(GROUPES.map(({ nombre }) => nombre)).toEqual([1, 2, 3, 3, 4, 6, 8])
    for (const [numero, { x, y, z, nombre, large }] of GROUPES.entries()) {
      const robot = robotEn(x, y, z - large - 4, [x, z], false)
      const siens = groupe(robot, numero)
      const places = siens.map((lui) => [lui.x, lui.z])
      robot.jouer(3)
      expect(siens).toHaveLength(nombre)
      expect(siens.every(({ etat }) => etat === 'garde')).toBe(true)
      for (const [n, lui] of siens.entries()) {
        expect(lui.y).toBeCloseTo(y, 5)
        expect(Math.hypot(lui.x - places[n]![0]!, lui.z - places[n]![1]!), `groupe ${numero}, le ${n}`).toBeLessThan(0.05)
      }
    }
  })

  it('on y entre en courant, par la gauche de la fresque', () => {
    const x = milieu([ENTREE.de, ENTREE.a])
    const robot = robotEn(x, 0, 50, [x, 80])
    robot.jusqua(() => robot.corps.z > 70, 4)
    expect(robot.corps.y).toBe(0)
  })

  it('battu, un groupe le reste tant qu’il est là, et se reforme quand il est loin', () => {
    const { x, y, z } = GROUPES[1]!
    const robot = robotEn(x, y, z - 4, [x, z], false)
    const siens = groupe(robot, 1)
    for (const lui of siens) Object.assign(lui, { etat: 'défait', depuis: 0 })
    robot.jouer(8)
    expect(siens.every(({ etat }) => etat === 'défait')).toBe(true)
    robot.corps.placer(0, 0, 10, 0)
    robot.jouer(3)
    expect(siens.every(({ etat }) => etat === 'garde')).toBe(true)
  })

  it('le dernier coup de grâce est celui du groupe, même s’il en reste ailleurs', () => {
    const { x, y, z } = GROUPES[0]!
    const robot = robotEn(x, y, z - 2, [x, z], false)
    robot.reglages.adversaires.parade = robot.reglages.adversaires.attaque = 0
    const vus: boolean[] = []
    const relever = robot.jeu.relever.bind(robot.jeu)
    robot.jeu.relever = () => {
      const evenements = relever()
      for (const vu of evenements) if (vu.nom === 'coup de grâce') vus.push(vu.dernier)
      return evenements
    }
    taper(robot, 5)
    robot.jouer(1)
    robot.relever()
    expect(vus).toEqual([true])
  })

  it('le retour au départ le laisse dans le quartier s’il y est', () => {
    const robot = robotEn(0, 0, 100, [0, 110], false)
    robot.jeu.revenir()
    expect([robot.corps.x, robot.corps.z]).toEqual([DEPART.x, DEPART.z])
    robot.corps.placer(0, 0, 10, 0)
    robot.jeu.revenir()
    expect(robot.corps.z).toBe(VILLE.depart.z)
  })

  it('chaque toit se rejoint en courant : une rampe, des gouttières, ou d’un bond', () => {
    const essais = [
      { nom: 'rampe', toit: RAMPE, depuis: [-20.9, 88], vers: [-20.9, 105] },
      { nom: 'haut', toit: HAUT, depuis: [-5, 76], vers: [-20, 76] },
      { nom: 'entrepôt', toit: ENTREPOT, depuis: [-4.6, 120], vers: [-20, 120] },
      { nom: 'passage', toit: PASSAGE, depuis: [14, 111], vers: [25, 111] },
      { nom: 'guet', toit: GUET, depuis: [24, 74], vers: [24, 90] },
      { nom: 'bas', toit: BAS, depuis: [8, 92], vers: [8, 75] },
      { nom: 'garage', toit: GARAGE, depuis: [8, 110], vers: [8, 125] },
    ] as const
    for (const { nom, toit, depuis: [x, z], vers } of essais) {
      const robot = robotEn(x, 0, z, vers, true, { ...VILLE, mannequins: [] })
      const { corps, jeu } = robot
      robot.jouer(6, () => {
        // Au pied d'un mur, il saute. En haut, il s'arrête.
        if (corps.auSol && corps.y > toit.haut - 0.05) jeu.diriger(0, 0)
        else if (corps.auMur && corps.auSol) robot.presser()
      })
      expect(corps.y, `${nom} : arrêté en ${corps.x.toFixed(1)}, ${corps.z.toFixed(1)}, ${jeu.mouvement}`).toBeCloseTo(toit.haut, 1)
    }
  })
})
