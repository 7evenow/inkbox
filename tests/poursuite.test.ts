import { describe, expect, it } from 'vitest'
import { PAS } from '../src/simulation/horloge'
import { Pouvoirs } from '../src/simulation/pouvoirs'
import { GABARIT, MODELES } from '../src/simulation/rue/modeles'
import type { Rue } from '../src/simulation/rue/rue'
import type { Voiture } from '../src/simulation/rue/voitures'
import { enX, enZ } from '../src/ville/grand-quartier/plan'
import { salleEssai } from '../src/ville/salle-essai'
import { RobotDe } from './robots'

const ville = salleEssai()

/** Quelqu'un qui sait se battre, sans rien d'autre. */
class Costaud extends Pouvoirs {
  override get seBat(): boolean {
    return true
  }
}

/** Une voiture vient de prendre la fuite. */
function lancer(u: number, v: number, pouvoirs = new Costaud()): { robot: RobotDe; rue: Rue; voiture: Voiture } {
  const robot = new RobotDe(pouvoirs, ville)
  const { jeu } = robot
  const rue = jeu.rue!
  jeu.corps.placer(enX(u), 0.2, enZ(v), 0)
  for (let i = 0; i < 40 / PAS && !rue.hasards.enCours; i++) {
    robot.pas()
    rue.hasards.oublier()
    if (i > 3 / PAS && rue.poursuite.commencer(jeu)) rue.hasards.enCours = rue.poursuite
  }
  expect(rue.hasards.enCours).toBe(rue.poursuite)
  return { robot, rue, voiture: rue.poursuite.voiture! }
}

const monter = ({ robot, voiture }: ReturnType<typeof lancer>): void => robot.jeu.corps.placer(voiture.x - Math.sin(voiture.cap) * MODELES[voiture.modele].recul, MODELES[voiture.modele].toit + 0.02, voiture.z - Math.cos(voiture.cap) * MODELES[voiture.modele].recul, voiture.cap)

/** Deux voitures se touchent-elles ? Les coins de l'une sont dans l'autre. */
const touche = (un: Voiture, autre: Voiture): boolean => {
  const coins = (v: Voiture): [number, number][] => [[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0]].map(([a, b]) => {
    const [l, p] = [(a! * MODELES[v.modele].large) / 2, (b! * MODELES[v.modele].long) / 2]
    return [v.x + Math.cos(v.cap) * l + Math.sin(v.cap) * p, v.z - Math.sin(v.cap) * l + Math.cos(v.cap) * p]
  })
  const dans = (v: Voiture, [x, z]: [number, number]): boolean => {
    const [dx, dz] = [x - v.x, z - v.z]
    return Math.abs(dx * Math.cos(v.cap) - dz * Math.sin(v.cap)) < MODELES[v.modele].large / 2 && Math.abs(dx * Math.sin(v.cap) + dz * Math.cos(v.cap)) < MODELES[v.modele].long / 2
  }
  return coins(un).some((coin) => dans(autre, coin)) || coins(autre).some((coin) => dans(un, coin))
}

describe('une course-poursuite', () => {
  it.each([[-85, 20], [-255, 100], [-262, -100], [-160, -20]])('en %s, %s : elle fonce, grille les feux, et ne percute ni voiture ni passant', (u, v) => {
    const { robot, rue, voiture } = lancer(u, v)
    let [contacts, renverses, chemin, lente, vite] = [0, 0, 0, 0, 0]
    // Il la suit de loin, d'en haut.
    for (let i = 0; i < 60 / PAS && rue.poursuite.voiture === voiture && voiture.fuite && !voiture.fuite.arretee; i++) {
      robot.jeu.corps.placer(voiture.x + 25, 30, voiture.z, 0)
      robot.pas()
      chemin += voiture.vitesse * PAS
      vite = Math.max(vite, voiture.vitesse)
      if (voiture.vitesse < 1) lente += PAS
      for (const autre of rue.voitures.toutes) if (autre !== voiture && autre.attente <= 0 && touche(voiture, autre)) contacts++
      const [sin, cos] = [Math.sin(voiture.cap), Math.cos(voiture.cap)]
      for (const { x, z } of rue.passants.tous) {
        const [dx, dz] = [x - voiture.x, z - voiture.z]
        if (Math.abs(dx * sin + dz * cos) < GABARIT.long / 2 && Math.abs(dx * cos - dz * sin) < GABARIT.large / 2) renverses++
      }
    }
    expect(contacts).toBe(0)
    expect(renverses).toBe(0)
    expect(vite).toBeGreaterThan(12)
    expect(chemin).toBeGreaterThan(120)
    expect(lente).toBeLessThan(12)
  })

  it('accroché dessus, il la fait piler en travers ; ils en sortent et s’en prennent à lui', () => {
    const scene = lancer(-85, 20)
    const { robot, rue: { poursuite, hasards }, voiture } = scene
    expect(robot.jeu.relever().some(({ nom }) => nom === 'crissement')).toBe(true)
    let temps = 0
    for (; temps < 12 && !poursuite.sortis; temps += PAS) {
      if (!voiture.fuite!.arretee) monter(scene)
      robot.pas()
    }
    expect(temps).toBeGreaterThan(1.5)
    expect(temps).toBeLessThan(6)
    expect(voiture.vitesse).toBeLessThan(0.1)
    expect(Math.abs(voiture.travers)).toBeGreaterThan(0.2)
    const eux = robot.jeu.adversaires.mannequins.filter(({ depart, fini }) => depart.surgit === 'braquage' && !fini)
    expect(eux).toHaveLength(3)
    expect(robot.jeu.adversaires.menace.enColere).toBe(true)
    for (const lui of eux) lui.recevoir({ genre: 'eclate' } as never, 1, 0, 0, 0)
    robot.jeu.relever()
    robot.pas()
    robot.pas()
    expect(robot.jeu.relever().some(({ nom }) => nom === 'secouru')).toBe(true)
    expect(hasards.enCours).toBeNull()
    // Plus tard, elle repart comme une voiture ordinaire.
    for (let i = 0; i < 30 / PAS; i++) robot.pas()
    expect(voiture.fuite).toBeNull()
    expect(Math.abs(voiture.decale)).toBeLessThan(0.2)
  })

  it('devant quelqu’un qui ne sait pas se battre, ils détalent', () => {
    const scene = lancer(-85, 20, new Pouvoirs())
    for (let i = 0; i < 12 / PAS && !scene.rue.poursuite.sortis; i++) {
      if (!scene.voiture.fuite!.arretee) monter(scene)
      scene.robot.pas()
    }
    expect(scene.rue.poursuite.sortis).toBe(true)
    expect(scene.robot.jeu.adversaires.menace.enColere).toBe(false)
    expect(scene.robot.jeu.adversaires.mannequins.filter(({ depart, fuit }) => depart.surgit === 'braquage' && fuit)).toHaveLength(3)
  })

  it('s’il la laisse filer, elle se fond dans la circulation', () => {
    const { robot, rue: { poursuite }, voiture } = lancer(-85, 20)
    robot.jeu.corps.placer(enX(-20), 0.2, enZ(0), 0)
    for (let i = 0; i < 200 / PAS && poursuite.voiture; i++) robot.pas()
    expect(poursuite.voiture).toBeNull()
    expect(voiture.fuite === null || voiture.fuite.reste < Infinity).toBe(true)
  })
})
