import { describe, expect, it } from 'vitest'
import type { Element } from '../../src/ville/elements'
import { salleEssai } from '../../src/ville/salle-essai'
import { AXE_SORTIE, BORD, DEUXIEME, PANNEAU, PREMIER, TROISIEME, X } from '../../src/ville/toits'
import { Robot } from './robots'
import { Joueur, PASSAGES } from './toits'

/** Ce qui l'aide au milieu des vides : les barres de la grue, et le panneau. */
const prise = ({ forme, role, x, z }: Element): boolean =>
  x > BORD && role !== 'decor' && (forme === 'barre' || (z > PANNEAU.de && z < PANNEAU.a))

describe('de toit en toit', () => {
  it('le tour se fait d’une traite, même avec des gestes imprécis', () => {
    const ville = salleEssai()
    const rates: string[] = []
    for (let numero = 1; numero <= 60; numero++) {
      const joueur = new Joueur(ville, numero)
      joueur.corps.placer(12, 0, AXE_SORTIE, Math.PI / 2)
      try {
        for (const passer of PASSAGES) passer(joueur)
      } catch (erreur) {
        rates.push(`${numero} : ${(erreur as Error).message}`)
      }
    }
    expect(rates.length, rates.join('\n')).toBeLessThanOrEqual(4)
  })

  it('sans les prises ni planer, aucun saut suivi de deux dashs ne suffit', () => {
    const entiere = salleEssai()
    const ville = { ...entiere, elements: entiere.elements.filter((element) => !prise(element)) }
    expect(ville.elements.length).toBe(entiere.elements.length - 6)
    for (const [depart, arrivee] of [[PREMIER, DEUXIEME], [DEUXIEME, TROISIEME]] as const) {
      for (let premier = 0.05; premier < 1.3; premier += 0.15) {
        for (let second = premier + 0.27; second < 2.1; second += 0.15) {
          const robot = new Robot(ville)
          const { corps, jeu } = robot
          jeu.pouvoirs.reglages.planer.duree = 0
          corps.placer(X, depart.haut, depart.a - 9, 0)
          jeu.diriger(0, 1)
          robot.jusqua(() => corps.z > depart.a - 0.1)
          jeu.presser('saut')
          jeu.ordres.sautGarde = true
          robot.jouer(premier)
          jeu.presser('dash')
          robot.jouer(second - premier)
          jeu.presser('dash')
          robot.relever()
          robot.jusqua(() => robot.relever().some(({ nom }) => nom === 'retour') || (corps.auSol && corps.y > arrivee.haut - 0.5))
          expect(corps.y, `dashs à ${premier.toFixed(2)} et ${second.toFixed(2)} s`).toBe(depart.haut)
        }
      }
    }
  })

  it('sans planer, le dash est indispensable pour quitter la terrasse, et il lui reste toujours de l’encre pour le faire', () => {
    const essai = (avecDash: boolean): Robot => {
      const robot = new Robot(salleEssai())
      const { corps, jeu } = robot
      jeu.pouvoirs.reglages.planer.duree = 0
      corps.placer(12, 0, AXE_SORTIE, Math.PI / 2)
      jeu.pouvoirs.encre.depenser(9)
      jeu.diriger(1, 0)
      robot.jusqua(() => corps.x > 34.4)
      jeu.presser('saut')
      jeu.ordres.sautGarde = true
      robot.jouer(0.5)
      if (avecDash) jeu.presser('dash')
      robot.jusqua(() => corps.auSol || corps.y < -5)
      return robot
    }
    expect(essai(false).corps.y).toBeLessThan(-5)
    expect(essai(true).corps.y).toBeCloseTo(PREMIER.haut, 1)
  })

  it('une chute le ramène sur le dernier toit, la réserve pleine', () => {
    const robot = new Robot(salleEssai())
    const { corps, jeu } = robot
    corps.placer(X, DEUXIEME.haut, DEUXIEME.de + 3, 0)
    jeu.pouvoirs.encre.depenser(2)
    jeu.diriger(0, 1)
    robot.relever()
    robot.jusqua(() => robot.relever().some(({ nom }) => nom === 'retour'))
    expect([corps.x, corps.y]).toEqual([X, DEUXIEME.haut])
    expect(corps.z).toBeLessThan(DEUXIEME.a)
    expect(jeu.pouvoirs.encre.gouttes).toBe(2)
    // R le ramène toujours au départ.
    jeu.revenir()
    expect([corps.x, corps.y, corps.z]).toEqual([0, 0, -14])
  })
})
