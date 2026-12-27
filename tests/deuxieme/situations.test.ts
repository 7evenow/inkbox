import { expect, it } from 'vitest'
import { CONTRE_UN_MUR, DANS_SON_DOS, DE_LOIN, ENTOUREE } from '../../src/persos/deuxieme/simulation/combat/coups-de-situation'
import type { Evenement } from '../../src/persos/deuxieme/simulation/evenements'
import type { Element } from '../../src/ville/elements'
import { face, lui, marteler } from './face-a-face'
import type { Robot } from './robots'

const LES_DEUX = [['poings'], ['pieds']] as const
const MUR: Element = { forme: 'boite', x: 0, y: 0, z: 4.6, largeur: 20, hauteur: 6, profondeur: 2, matiere: 'mur' }

/** Le premier ne tient plus que par miracle : le prochain coup le finit. */
function aBout(robot: Robot): Robot {
  lui(robot).vie = 0
  return robot
}

it.each(LES_DEUX)('de loin, avec les %s, une explosion la jette sur lui', (touche) => {
  const robot = face([[5.5]])
  const evenements: Evenement[] = []
  robot.jeu.presser(touche)
  const temps = robot.jusqua(() => {
    evenements.push(...robot.relever())
    return evenements.some((un) => un.nom === 'touché' && !un.leger)
  }, 1)
  expect(temps).toBeLessThan(0.5)
  expect(evenements.find(({ nom }) => nom === 'touché')).toMatchObject({ coup: DE_LOIN[touche] })
  expect(evenements).toContainEqual(expect.objectContaining({ nom: 'explosion', genre: 'jet' }))
  expect(lui(robot).z - robot.corps.z).toBeCloseTo(DE_LOIN[touche].distance, 1)
})

it.each(LES_DEUX)('à deux pas, avec les %s, elle frappe tout de suite', (touche) => {
  const [un] = marteler(face([[2.4]]), [touche], 1)
  expect(un!.coup.coup).not.toBe(DE_LOIN[touche])
})

it.each(LES_DEUX)('dans son dos, avec les %s, elle le frappe sans se retourner, puis lui fait face', (touche) => {
  const robot = face([[-1.3]])
  robot.jeu.regarder(Math.PI, 0)
  const [un] = marteler(robot, [touche], 1)
  expect(un!.coup.coup).toBe(DANS_SON_DOS[touche])
  expect(Math.cos(robot.corps.cap)).toBeGreaterThan(0.9)
  robot.jouer(0.6)
  expect(Math.cos(robot.corps.cap)).toBeLessThan(-0.9)
  expect(lui(robot).z).toBeLessThan(-1.3)
})

it.each(LES_DEUX)('contre un mur, avec les %s, elle l’y écrase, puis le finit', (touche) => {
  const robot = aBout(face([[1.4]], MUR))
  const evenements: Evenement[] = []
  robot.jeu.presser(touche)
  robot.jusqua(() => {
    evenements.push(...robot.relever())
    return lui(robot).fini
  }, 2)
  const coup = CONTRE_UN_MUR[touche]
  const suite = evenements.filter(({ nom }) => nom === 'touché' || nom === 'mannequin écrasé')
  expect(suite.slice(0, 3)).toMatchObject([{ nom: 'touché', coup }, { nom: 'mannequin écrasé', mur: true }, { nom: 'touché', coup }])
})

it('se débarrasse de trois d’affilée, d’une explosion à l’autre', () => {
  const robot = aBout(face([[1.4], [2.4, 2], [3.6, -1]]))
  const coups = marteler(robot, ['poings'], 3).map(({ coup }) => coup.coup.nom)
  expect(coups).toEqual([ENTOUREE.poings.nom, ENTOUREE.poings.puis!.nom, 'Ecrase'])
  expect([0, 1, 2].map((n) => lui(robot, n).surSesPieds)).toEqual([false, false, false])
})

it('de son talon, fait sauter le sol sous tous ceux qui sont autour', () => {
  const robot = aBout(face([[1.4], [1.8, 2.4], [1.2, -2.4], [9]]))
  const [fin] = marteler(robot, ['pieds'], 1)
  expect(fin!.coup.coup).toBe(ENTOUREE.pieds)
  expect([0, 1, 2, 3].map((n) => lui(robot, n).etat === 'projeté')).toEqual([true, true, true, false])
})

it.each(LES_DEUX)('d’un seul coup avec les %s, finit celui dont la garde est ouverte', (touche) => {
  const robot = face([[1.4]])
  lui(robot).seCouvrir()
  lui(robot).parer(0, 1, 0, true)
  expect(lui(robot).sansDefense).toBe(true)
  marteler(robot, [touche], 1)
  expect(lui(robot).fini).toBe(true)
})
