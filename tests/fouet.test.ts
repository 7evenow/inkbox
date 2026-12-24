import { describe, expect, it } from 'vitest'
import { chercherUnBord } from '../src/simulation/pouvoirs/bord'
import type { Boite, Element } from '../src/ville/elements'
import { salleEssai } from '../src/ville/salle-essai'
import { Robot, terrainVague } from './robots'

/** Un immeuble qui commence à cette distance devant lui. */
const immeuble = (devant: number, haut: number): Boite => ({
  forme: 'boite', x: 0, y: 0, z: devant + 10, largeur: 20, hauteur: haut, profondeur: 20, matiere: 'mur',
})

/** Un robot qui court vers +z et regarde un point. */
function devant(vitesse: number, hausse: number, ...elements: Element[]): Robot {
  const robot = new Robot(terrainVague(...elements))
  const { corps, jeu } = robot
  corps.placer(0, 0, 0, 0)
  corps.vz = vitesse
  jeu.diriger(0, vitesse > 0 ? 1 : 0)
  jeu.regarder(0, hausse)
  return robot
}

function fouetter({ jeu }: Robot): void {
  jeu.demanderFouet()
  jeu.pas()
  expect(jeu.mouvement).toBe('fouet')
}

/** Presse Espace quand il lui reste ce temps à parcourir. */
function presserA(robot: Robot, reste: number): void {
  robot.jusqua(() => robot.jeu.fouet.reste < reste, 3)
  robot.jeu.demanderSaut()
  robot.jeu.ordres.sautGarde = true
}

describe('le fouet', () => {
  it('l’emmène sur le bord qu’il regarde, debout et en courant', () => {
    for (const [loin, haut] of [[8, 3], [12, 9], [16, 14], [6, 12]] as const) {
      const robot = devant(8, Math.atan2(haut - 1.4, loin), immeuble(loin, haut))
      const { corps, jeu } = robot
      fouetter(robot)
      const duree = robot.jusqua(() => corps.auSol, 3)
      expect(duree).toBeLessThan(1.3)
      expect(corps.y, `bord à ${loin} m, haut de ${haut} m`).toBeCloseTo(haut, 2)
      expect(corps.z).toBeGreaterThan(loin)
      expect(corps.vitesse).toBeGreaterThan(7.5)
      robot.jouer(0.4)
      expect(jeu.mouvement).toBe('course')
      expect(jeu.encre.gouttes).toBe(2)
    }
  })

  it('Espace au bon moment le propulse, juste avant comme juste après', () => {
    for (const reste of [0.12, 0.03, null]) {
      const robot = devant(8, 0.55, immeuble(12, 9))
      const { corps, jeu } = robot
      fouetter(robot)
      if (reste !== null) presserA(robot, reste)
      else {
        robot.jusqua(() => jeu.mouvement !== 'fouet')
        robot.jouer(0.07)
        jeu.demanderSaut()
      }
      robot.jusqua(() => jeu.relever().some(({ nom }) => nom === 'propulsion'), 1)
      expect(corps.vitesse).toBeGreaterThan(16)
      const depart = corps.y
      robot.jusqua(() => corps.vy <= 0, 3)
      expect(corps.y - depart).toBeGreaterThan(3.5)
      expect(jeu.sautsEnLAir).toBe(1)
    }
  })

  it('trop tôt, Espace ne le propulse pas, et ne le punit pas', () => {
    const robot = devant(8, 0.55, immeuble(14, 9))
    fouetter(robot)
    presserA(robot, 0.3)
    robot.jusqua(() => robot.corps.auSol, 3)
    expect(robot.corps.y).toBeCloseTo(9, 2)
    expect(robot.corps.vitesse).toBeGreaterThan(7.5)
    expect(robot.jeu.relever().some(({ nom }) => nom === 'propulsion')).toBe(false)
  })

  it('attrape une barre, et s’y balance', () => {
    const robot = devant(0, 0.4, { forme: 'barre', x: 0, y: 6, z: 10, longueur: 4, rayon: 0.05, matiere: 'corail' })
    fouetter(robot)
    robot.jusqua(() => robot.jeu.mouvement === 'barre', 2)
  })

  it('ne traverse pas les murs, et ne part pas s’il n’y a rien', () => {
    const cache = devant(0, 0.3, immeuble(18, 6), { ...immeuble(6, 30), profondeur: 1, z: 6 })
    expect(chercherUnBord(cache.jeu)?.y ?? 30).not.toBe(6)
    const vide = devant(0, 0)
    vide.jeu.demanderFouet()
    expect(vide.jeu.relever().at(-1)).toEqual({ nom: 'fouet', genre: 'ratée' })
    vide.jouer(0.3)
    expect(vide.jeu.mouvement).toBe('course')
  })

  it('Maj le lâche en route', () => {
    const robot = devant(8, 0.55, immeuble(14, 9))
    fouetter(robot)
    robot.jouer(0.2)
    robot.jeu.ordres.glisseGarde = true
    robot.pas()
    expect(['envol', 'chute']).toContain(robot.jeu.mouvement)
  })

  it('trouve un bord depuis presque partout dans la salle d’essai', () => {
    const robot = new Robot(salleEssai())
    const { corps, jeu } = robot
    let trouves = 0
    for (let i = 0; i < 48; i++) {
      corps.placer([-20, 0, 12][i % 3]!, 0, [-15, 5, 25, 45][Math.floor(i / 3) % 4]!, 0)
      jeu.regarder((Math.floor(i / 12) * Math.PI) / 2, 0.1)
      if (chercherUnBord(jeu)) trouves++
    }
    expect(trouves).toBeGreaterThan(30)
  })
})
