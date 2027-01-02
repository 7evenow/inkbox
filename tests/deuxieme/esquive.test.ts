import { describe, expect, it } from 'vitest'
import { leCoup } from '../../src/persos/deuxieme/simulation/combat/coups'
import { PASSE } from '../../src/persos/deuxieme/simulation/combat/esquive'
import type { Evenement } from '../../src/persos/deuxieme/simulation/evenements'
import { attaquer, face, faceALaBande, lui, marteler } from './face-a-face'
import type { Robot } from './robots'

const [DEVANT, DERRIERE, A_GAUCHE, A_DROITE] = [[0, 1], [0, -1], [1, 0], [-1, 0]] as const
type Route = readonly [x: number, z: number]

/** Il pousse par là, et appuie. Rend son geste. */
function esquiver(robot: Robot, [x, z]: Route = [0, 0]): { nom: string; aDroite: boolean } {
  const { jeu } = robot
  jeu.diriger(x, z)
  jeu.presser('glisse')
  robot.pas()
  jeu.diriger(0, 0)
  expect(jeu.mouvement).toBe('esquive')
  const { geste: { nom }, aDroite } = jeu.pouvoirs.combat.esquive!
  return { nom, aDroite }
}

/** Jusqu'à la fin de son geste, sans rien demander. Rend ce qui s'est passé. */
function finir(robot: Robot): Evenement[] {
  const vus: Evenement[] = []
  robot.jusqua(() => (vus.push(...robot.relever()), robot.jeu.mouvement !== 'esquive'), 2)
  return vus
}

const touchee = (vus: readonly Evenement[]): boolean => vus.some((vu) => vu.nom === 'attaque' && vu.touche)
const loinDeLui = (robot: Robot): number => Math.hypot(lui(robot).x - robot.corps.x, lui(robot).z - robot.corps.z)
/** Elle le regarde, à peu près. */
const enFace = ({ corps, ...robot }: Robot): boolean => {
  const autre = lui(robot as Robot)
  return Math.cos(Math.atan2(autre.x - corps.x, autre.z - corps.z) - corps.cap) > 0.9
}

describe('son esquive', () => {
  it.each([
    ['à gauche', A_GAUCHE, 2, 'Esquive cote', false],
    ['à droite', A_DROITE, 2, 'Esquive cote', true],
    ['à gauche, d’un peu plus loin', A_GAUCHE, 3.5, 'Esquive cote', false],
    ['en arrière', DERRIERE, 2, 'Esquive recul', null],
    ['sans rien pousser, autour de lui', [0, 0], 2, 'Esquive cote', null],
    ['vers lui, dans son dos', DEVANT, 2, 'Esquive tour', null],
    ['vers celui qui est plus loin, tout droit', DEVANT, 5.5, 'Esquive avant', null],
  ] as const)('%s, énervé ou non : elle ne le quitte pas', (_, route, devant, geste, aDroite) => {
    for (const enerve of [true, false]) {
      if (!enerve && devant > 4) continue
      const robot = face([[devant]])
      if (enerve) attaquer(robot, 1.5)
      const { nom, aDroite: versLaDroite } = esquiver(robot, route)
      expect(nom).toBe(geste)
      if (aDroite !== null) expect(versLaDroite).toBe(aDroite)
      finir(robot)
      const { x, z } = robot.corps
      if (geste === 'Esquive tour') {
        expect(z).toBeGreaterThan(lui(robot).z + 1)
        expect(Math.abs(x)).toBeLessThan(0.5)
      } else if (geste === 'Esquive avant') expect(z).toBeGreaterThan(2.5)
      else if (geste === 'Esquive recul') expect(Math.hypot(x, z)).toBeCloseTo(robot.jeu.pouvoirs.reglages.combat.esquive * 0.6, 0)
      else {
        // À portée de ses coups, et à côté de lui.
        expect(loinDeLui(robot)).toBeGreaterThan(1.5)
        expect(loinDeLui(robot)).toBeLessThan(2.1)
        expect(Math.abs(x)).toBeGreaterThan(1.2)
        if (route[0] !== 0) expect(Math.sign(x)).toBe(route[0])
      }
      expect(enFace(robot)).toBe(true)
    }
  })

  it('sans rien pousser, elle évite le vide, les murs et les autres', () => {
    const mur = (x: number) => ({ forme: 'boite', x, y: 0, z: 1, largeur: 0.4, hauteur: 4, profondeur: 8, matiere: 'mur' }) as const
    for (const cote of [1, -1]) {
      const aCote = face([[2], [2 , cote * 1.9]])
      attaquer(aCote, 1.5)
      esquiver(aCote)
      finir(aCote)
      expect(Math.sign(aCote.corps.x), 'quelqu’un').toBe(-cote)
      const contreUnMur = face([[2]], mur(cote * 1.2))
      attaquer(contreUnMur, 1.5)
      esquiver(contreUnMur)
      finir(contreUnMur)
      expect(Math.sign(contreUnMur.corps.x), 'un mur').toBe(-cote)
    }
  })

  it('au dernier moment, un autre geste : l’autre frappe là où elle n’est plus, et en reste sonné', () => {
    for (const [route, geste] of [[A_GAUCHE, 'Parfaite vrille'], [DERRIERE, 'Parfaite recul'], [DEVANT, 'Parfaite par-dessus']] as const) {
      const robot = face([[2]])
      robot.jeu.vie.perdre(50)
      attaquer(robot, 0.25)
      const { points } = robot.jeu.vie
      expect(esquiver(robot, route).nom).toBe(geste)
      expect(robot.jeu.vie.points).toBeGreaterThan(points)
      const vus = [...robot.relever()]
      let sonne = false
      const temps = robot.jusqua(() => (vus.push(...robot.relever()), vus.some((vu) => vu.nom === 'attaque')), 1)
      // Quel que soit le moment de l'appui, son coup passe toujours au même moment du geste.
      expect(temps).toBeCloseTo(PASSE, 1)
      robot.jusqua(() => (sonne ||= lui(robot).etat === 'sonné'), 0.3)
      expect(sonne).toBe(true)
      vus.push(...finir(robot))
      expect(vus.filter((vu) => vu.nom === 'esquive')).toMatchObject([{ parfaite: true }])
      expect(vus.filter((vu) => vu.nom === 'laissée' || (vu.nom === 'explosion' && vu.genre === 'crâne'))).toHaveLength(1)
      expect(touchee(vus)).toBe(false)
      expect(enFace(robot)).toBe(true)
      if (geste === 'Parfaite par-dessus') expect(robot.corps.z).toBeGreaterThan(lui(robot).z + 0.9)
    }
  })

  it('par-dessus lui, elle a la main sur sa tête pile quand il frappe, d’où qu’il s’élance', () => {
    for (const devant of [1.2, 2, 3.4, 5]) {
      const robot = faceALaBande([[devant]])
      attaquer(robot, 0.3)
      esquiver(robot, DEVANT)
      robot.jusqua(() => robot.relever().some((vu) => vu.nom === 'explosion' && vu.genre === 'crâne'), 1)
      expect(loinDeLui(robot)).toBeLessThan(0.6)
    }
  })

  it('rien ne la touche, où qu’elle aille et quand qu’elle parte', () => {
    for (const route of [DEVANT, DERRIERE, A_GAUCHE, A_DROITE]) {
      for (let reste = 0.04; reste < 0.6; reste += 0.05) {
        const robot = faceALaBande([[1.6]])
        attaquer(robot, reste)
        esquiver(robot, route)
        const vus = finir(robot)
        robot.jouer(0.3)
        expect(touchee([...vus, ...robot.relever()]), `${route} ${reste.toFixed(2)}`).toBe(false)
      }
    }
  })

  it('elle l’arrache à n’importe quel moment d’un coup, et son enchaînement continue', () => {
    for (const quand of [0.05, 0.15, 0.3]) {
      const robot = face([[1.2]])
      marteler(robot, ['poings'], 1)
      robot.jeu.presser('poings')
      robot.jusqua(() => robot.jeu.pouvoirs.combat.frappe?.coup === leCoup(0, 'poings', 1), 1)
      robot.jouer(quand)
      attaquer(robot, 0.6)
      esquiver(robot, A_GAUCHE)
      finir(robot)
      robot.jeu.presser('poings')
      robot.jusqua(() => robot.jeu.mouvement === 'coup', 1)
      expect(robot.jeu.pouvoirs.combat.frappe!.coup).not.toBe(leCoup(0, 'poings', 0))
    }
  })

  it.each([
    ['un coup', 'coup', (robot: Robot) => robot.jeu.presser('poings')],
    ['un coup de pied', 'coup', (robot: Robot) => robot.jeu.presser('pieds')],
    ['une autre esquive', 'esquive', (robot: Robot) => robot.jeu.presser('glisse')],
    ['son bond vers quelqu’un', 'bond', (robot: Robot) => (robot.jeu.regarder(Math.atan2(lui(robot).x - robot.corps.x, lui(robot).z - robot.corps.z), 0), robot.jeu.presser('propulsion'))],
    ['un saut', 'saut', (robot: Robot) => robot.jeu.presser('saut')],
    ['sa course', 'course', (robot: Robot) => robot.jeu.diriger(1, 0)],
  ] as const)('%s part sans attendre la fin de son geste', (_, mouvement, demander) => {
    for (const reste of [1.5, 0.2]) {
      const robot = face([[2]])
      attaquer(robot, reste)
      // Autour de lui, elle est trop près pour un bond : un coup suffit. En reculant, non.
      esquiver(robot, mouvement === 'bond' ? DERRIERE : A_GAUCHE)
      const premiere = robot.jeu.pouvoirs.combat.esquive!
      robot.jusqua(() => premiere.place > 0.5, 1)
      const part = robot.jusqua(() => {
        demander(robot)
        return robot.jeu.pouvoirs.combat.esquive !== premiere
      }, 1)
      expect(robot.jeu.mouvement).toBe(mouvement)
      expect(part).toBeLessThan(0.36 * premiere.geste.duree)
    }
  })

  it('personne autour : la même touche la fait esquiver quand même', () => {
    const robot = face([])
    robot.jeu.diriger(0, 1)
    robot.jouer(1)
    robot.jeu.presser('glisse')
    robot.jouer(0.1)
    expect(robot.jeu.mouvement).toBe('esquive libre')
  })
})
