import { describe, expect, it } from 'vitest'
import { maniere } from '../../src/persos/deuxieme/simulation/voiture'
import { PAS } from '../../src/simulation/horloge'
import { MODELES } from '../../src/simulation/rue/modeles'
import type { Poursuite } from '../../src/simulation/rue/poursuite'
import type { Voiture } from '../../src/simulation/rue/voitures'
import { enX, enZ } from '../../src/ville/grand-quartier/plan'
import { salleEssai } from '../../src/ville/salle-essai'
import { Robot } from './robots'

const ville = salleEssai()

/** Une voiture volée, lancée dans une ligne droite. */
function lancer(): { robot: Robot; poursuite: Poursuite; voiture: Voiture } {
  const robot = new Robot(ville)
  const { jeu } = robot
  const { hasards, poursuite } = jeu.rue!
  jeu.corps.placer(enX(-85), 0.2, enZ(20), 0)
  for (let i = 0; i < 40 / PAS && !hasards.enCours; i++) {
    robot.pas()
    hasards.oublier()
    if (i > 3 / PAS && poursuite.commencer(jeu)) hasards.enCours = poursuite
  }
  const voiture = poursuite.voiture!
  for (let i = 0; i < 30 / PAS; i++) {
    jeu.corps.placer(voiture.x + 20, 30, voiture.z, 0)
    robot.pas()
    const { place, vitesse, travers, decale, trajet: { virage, points } } = voiture
    if (vitesse > 11 && Math.abs(travers) < 0.05 && Math.abs(decale) < 0.2 && virage && place < virage[0] - 30 && points.length > 0) break
  }
  expect(voiture.vitesse).toBeGreaterThan(11)
  return { robot, poursuite, voiture }
}

/** La pose à tant de mètres devant la voiture, et tant à sa gauche. */
function poser({ robot, voiture }: ReturnType<typeof lancer>, devant: number, cote: number): void {
  const [sin, cos] = [Math.sin(voiture.cap), Math.cos(voiture.cap)]
  const vers = voiture.cap + (devant > 0 ? Math.PI : 0)
  robot.jeu.corps.placer(voiture.x + sin * devant + cos * cote, 0, voiture.z + cos * devant - sin * cote, vers)
  robot.jeu.regarder(vers, 0)
}

const attendre = ({ robot }: ReturnType<typeof lancer>, duree: number, regarder: () => void = () => {}): void => {
  for (let i = 0; i < duree / PAS; i++) {
    robot.pas()
    regarder()
  }
}

describe('elle arrête une voiture', () => {
  it('de face : elle se place devant, recule avec elle sans jamais la traverser, et l’arrête net', () => {
    const scene = lancer()
    const { robot: { jeu }, voiture, poursuite } = scene
    poser(scene, 15, 1.5)
    jeu.presser('arreter')
    let [dedans, pousse] = [0, 0]
    attendre(scene, 2.6, () => {
      const [dx, dz] = [jeu.corps.x - voiture.x, jeu.corps.z - voiture.z]
      if (jeu.pouvoirs.prise?.phase === 'pousse') pousse++
      if (Math.abs(dx * Math.sin(voiture.cap) + dz * Math.cos(voiture.cap)) < MODELES[voiture.modele].long / 2 && Math.abs(dx * Math.cos(voiture.cap) - dz * Math.sin(voiture.cap)) < 0.9) dedans++
    })
    expect(pousse * PAS).toBeGreaterThan(0.5)
    expect(dedans).toBe(0)
    expect(voiture.vitesse).toBe(0)
    expect(poursuite.sortis).toBe(true)
    expect(jeu.pouvoirs.prise).toBeNull()
    expect(jeu.corps.auSol).toBe(true)
  })

  it('d’en haut : elle saute sur le capot, crève le moteur, et retombe devant, sur ses pieds', () => {
    const scene = lancer()
    const { robot: { jeu }, voiture, poursuite } = scene
    poser(scene, -6, 0)
    jeu.corps.y = 6
    jeu.corps.quitterLeSol()
    expect(maniere(jeu)).toBe('moteur')
    jeu.presser('arreter')
    const phases = new Set<string>()
    attendre(scene, 3.2, () => {
      if (jeu.pouvoirs.prise) phases.add(jeu.pouvoirs.prise.phase)
    })
    expect([...phases]).toEqual(['vole', 'accroche', 'saute', 'reçoit'])
    expect(voiture.ouvert).toBe(true)
    expect(voiture.vitesse).toBe(0)
    expect(poursuite.sortis).toBe(true)
    expect(jeu.corps.y).toBeLessThan(0.5)
  })

  it('rester sur le toit ne suffit plus ; la touche, et elle va droit au moteur', () => {
    const scene = lancer()
    const { robot: { jeu }, voiture } = scene
    const { recul, toit } = MODELES[voiture.modele]
    jeu.corps.placer(voiture.x - Math.sin(voiture.cap) * recul, toit + 0.02, voiture.z - Math.cos(voiture.cap) * recul, voiture.cap)
    attendre(scene, 1.5)
    expect(voiture.fuite!.arretee).toBe(false)
    expect(jeu.corps.y).toBeGreaterThan(1)
    expect(maniere(jeu)).toBe('moteur')
    // À la manette, la touche est celle des pieds.
    jeu.presser('pieds')
    attendre(scene, 1)
    expect(voiture.ouvert).toBe(true)
  })

  it('derrière : elle bondit, la retient et l’immobilise', () => {
    const scene = lancer()
    const { robot: { jeu }, voiture, poursuite } = scene
    poser(scene, -8, 0)
    expect(maniere(jeu)).toBe('arriere')
    jeu.presser('arreter')
    const phases = new Set<string>()
    attendre(scene, 3, () => {
      if (jeu.pouvoirs.prise) phases.add(jeu.pouvoirs.prise.phase)
    })
    expect([...phases]).toEqual(['vole', 'pousse', 'arrête'])
    expect(voiture.vitesse).toBe(0)
    expect(poursuite.sortis).toBe(true)
    expect(jeu.corps.auSol).toBe(true)
  })

  it('sur le côté : un coup dans le flanc, et elle part en tête-à-queue', () => {
    const scene = lancer()
    const { robot: { jeu }, voiture, poursuite } = scene
    poser(scene, 0, 5)
    expect(maniere(jeu)).toBe('flanc')
    jeu.presser('arreter')
    let travers = 0
    attendre(scene, 3, () => (travers = Math.max(travers, Math.abs(voiture.travers))))
    expect(travers).toBeGreaterThan(0.6)
    expect(voiture.vitesse).toBe(0)
    expect(poursuite.sortis).toBe(true)
    expect(jeu.corps.auSol).toBe(true)
  })

  it('loin de tout, rien ne s’affiche et ses touches font ce qu’elles ont toujours fait', () => {
    const scene = lancer()
    const { robot: { jeu }, voiture } = scene
    poser(scene, -40, 0)
    expect(maniere(jeu)).toBeNull()
    expect(jeu.presser('arreter')).toBe(false)
    jeu.presser('contre')
    jeu.presser('propulsion')
    attendre(scene, 0.3)
    expect(jeu.pouvoirs.prise).toBeNull()
    expect(voiture.fuite!.arretee).toBe(false)
  })
})
