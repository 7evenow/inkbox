import { describe, expect, it } from 'vitest'
import { TRAITRE } from '../../src/persos/premier/simulation/boss'
import { boite } from '../../src/ville/formes'
import { salleEssai } from '../../src/ville/salle-essai'
import { faceALaBande } from './face-a-face'
import { Robot } from './robots'

/** Elle, face à lui, à huit mètres. Il la toise encore : rien ne la presse. */
function defier(): Robot {
  const robot = new Robot(salleEssai())
  robot.jeu.defier(TRAITRE)
  robot.jeu.relever()
  viser(robot)
  robot.jouer(0.3)
  robot.relever()
  return robot
}

function viser({ jeu, corps }: Robot): void {
  const { boss } = jeu.boss!
  jeu.regarder(Math.atan2(boss.x - corps.x, boss.z - corps.z), 0)
}

const part = (robot: Robot): number => robot.jeu.pouvoirs.resteDeVol / robot.jeu.pouvoirs.reglages.vol.duree
const perdu = (robot: Robot): number => robot.jeu.boss!.boss.pvMax - robot.jeu.boss!.boss.pv

function toucher(robot: Robot): void {
  robot.jeu.presser('tir')
  robot.jeu.garder('tir', true)
  robot.jouer(0.05)
  robot.jeu.garder('tir', false)
}

describe('ses explosions à distance', () => {
  it('un appui bref en jette une petite, sans la camper, et ça se paie sur sa réserve de vol', () => {
    const robot = defier()
    toucher(robot)
    robot.jouer(0.15)
    expect(robot.jeu.mouvement).not.toBe('tir')
    expect(part(robot)).toBeCloseTo(0.8, 1)
    robot.jouer(0.4)
    expect(robot.relever().some((vu) => vu.nom === 'tir éclate' && vu.touche)).toBe(true)
    // Moins qu'un coup au corps à corps sur sa garde.
    expect(perdu(robot)).toBeCloseTo(0.5)
  })

  it('gardée, elle la campe, et la grosse part quand elle lâche', () => {
    const robot = defier()
    robot.jeu.presser('tir')
    robot.jeu.garder('tir', true)
    robot.jeu.diriger(1, 0)
    robot.jouer(0.4)
    expect(robot.jeu.mouvement).toBe('tir')
    const { x, z } = robot.corps
    robot.jouer(0.8)
    expect(Math.hypot(robot.corps.x - x, robot.corps.z - z)).toBeLessThan(0.1)
    expect(perdu(robot)).toBe(0)
    robot.jeu.garder('tir', false)
    robot.jeu.diriger(0, 0)
    robot.jouer(0.6)
    expect(perdu(robot)).toBeCloseTo(1.5)
    expect(part(robot)).toBeLessThan(0.55)
    expect(robot.jeu.mouvement).not.toBe('tir')
  })

  it('vise d’elle-même qui est en face, même si la caméra regarde un peu à côté', () => {
    const robot = defier()
    const { boss } = robot.jeu.boss!
    robot.jeu.regarder(Math.atan2(boss.x - robot.corps.x, boss.z - robot.corps.z) + 1, 0)
    toucher(robot)
    robot.jouer(0.6)
    expect(robot.relever().some((vu) => vu.nom === 'tir éclate' && vu.touche)).toBe(true)
  })

  it('dans son dos et hors du regard, personne n’est visé : elle part droit devant', () => {
    const robot = defier()
    const { boss } = robot.jeu.boss!
    const dos = Math.atan2(boss.x - robot.corps.x, boss.z - robot.corps.z) + Math.PI
    robot.jeu.regarder(dos, 0)
    robot.corps.cap = dos
    toucher(robot)
    robot.jouer(1)
    expect(robot.relever().some((vu) => vu.nom === 'tir éclate' && vu.touche)).toBe(false)
  })

  it('après un tir, sa réserve revient bien moins vite : on ne mitraille pas de loin', () => {
    const robot = defier()
    for (let i = 0; i < 4; i++) {
      viser(robot)
      toucher(robot)
      robot.jouer(0.25)
    }
    expect(part(robot)).toBeLessThan(0.4)
    robot.jeu.vie.revenir()
    let attente = 0
    for (; part(robot) < 1 && attente < 20; attente += 0.5) {
      robot.jeu.vie.revenir()
      robot.jouer(0.5)
    }
    expect(attente).toBeGreaterThan(3)
    expect(attente).toBeLessThan(10)
  })

  it.each([0, 6])('Triangle bref tire, et gardé charge une grosse, à %i m du sol, sans rien payer', (haut) => {
    for (const tenu of [0.05, 1]) {
      const robot = new Robot(salleEssai())
      const { jeu, corps } = robot
      if (haut) {
        corps.quitterLeSol()
        corps.y += haut
      }
      robot.jouer(0.05)
      robot.relever()
      const reste = jeu.pouvoirs.resteDeVol
      jeu.presser('pieds')
      jeu.garder('pieds', true)
      robot.jouer(tenu)
      expect(jeu.mouvement === 'tir').toBe(tenu > 0.5)
      if (haut) expect(corps.auSol).toBe(false)
      jeu.garder('pieds', false)
      // Elle finit son tour avant de tirer.
      robot.jouer(0.4)
      const tirs = robot.relever().flatMap((vu) => (vu.nom === 'tir' ? [vu.gros] : []))
      expect(tirs).toEqual([tenu > 0.5])
      expect(jeu.pouvoirs.resteDeVol).toBe(reste)
      robot.jouer(2.5)
      expect(corps.auSol).toBe(true)
      expect(jeu.mouvement).toBe('course')
    }
  })

  it('un tir ne tue que celui qui n’a plus de vie, et alors il est projeté', () => {
    const robot = faceALaBande([[6]])
    robot.jeu.pouvoirs.reglages.combat.boxe = 1
    const { jeu, corps } = robot
    const lui = jeu.adversaires.mannequins[0]!
    const tirer = (vie: number): string[] => {
      lui.arriver(corps.x, corps.y, corps.z + 6, Math.PI)
      lui.vie = vie
      jeu.regarder(0, 0)
      jeu.presser('pieds')
      jeu.garder('pieds', false)
      const vus = new Set<string>()
      for (let i = 0; i < 90; i++) {
        robot.pas()
        vus.add(lui.etat)
      }
      return [...vus]
    }
    expect(tirer(5)).not.toContain('projeté')
    expect(lui.vie).toBe(4)
    expect(tirer(0)).toContain('projeté')
    expect(lui.vaincu).toBe(true)
  })

  it('une grosse projette tout le monde autour de son impact et écarte qui elle frôle, une petite ne fait que bousculer le plus proche', () => {
    const places = [[0, 8], [1.2, 8.4], [-2, 9.3], [2.8, 6.8], [1.6, 1.8], [0, 20]] as const
    for (const gros of [true, false]) {
      const robot = faceALaBande(places.map(([, z]) => [z]))
      robot.jeu.pouvoirs.reglages.combat.boxe = 1
      const { jeu, corps } = robot
      const eux = jeu.adversaires.mannequins
      eux.forEach((lui, i) => {
        lui.arriver(corps.x + places[i]![0], corps.y, corps.z + places[i]![1], Math.PI)
        lui.vie = 11
      })
      jeu.regarder(0, 0)
      jeu.presser('pieds')
      jeu.garder('pieds', gros)
      if (gros) robot.jouer(1)
      jeu.garder('pieds', false)
      const vus = eux.map(() => new Set<string>())
      const avant = corps.z
      for (let i = 0; i < 70; i++) {
        robot.pas()
        eux.forEach(({ etat }, n) => vus[n]!.add(etat))
      }
      expect(vus.map((lui) => lui.has('projeté'))).toEqual(gros ? [true, true, true, true, false, false] : places.map(() => false))
      expect(vus.map((lui) => lui.has('encaisse'))).toEqual(gros ? [false, false, false, false, true, false] : [true, true, false, false, false, false])
      // Le gros la repousse.
      expect(avant - corps.z > 0.4).toBe(gros)
    }
  })

  it('un mur protège de la grosse ceux qui sont derrière', () => {
    const robot = faceALaBande([[9]], boite([0, 0, 6], [8, 3, 0.4], 'mur'))
    robot.jeu.pouvoirs.reglages.combat.boxe = 1
    const lui = robot.jeu.adversaires.mannequins[0]!
    lui.vie = 11
    robot.jeu.presser('pieds')
    robot.jeu.garder('pieds', true)
    robot.jouer(1)
    robot.jeu.garder('pieds', false)
    robot.jouer(0.6)
    expect(robot.relever().some((vu) => vu.nom === 'tir éclate' && vu.gros && !vu.touche)).toBe(true)
    expect(lui.vie).toBe(11)
  })

  it('la réserve vide, plus rien ne part', () => {
    const robot = defier()
    robot.jeu.pouvoirs.resteDeVol = 0
    // En l'air, le sol ne lui rend rien avant l'appui.
    robot.corps.quitterLeSol()
    robot.corps.y += 3
    robot.jeu.presser('tir')
    robot.pas()
    expect(robot.relever().map((vu) => vu.nom)).toContain('rien à exploser')
    expect(robot.jeu.pouvoirs.tirs.volants).toHaveLength(0)
  })
})
