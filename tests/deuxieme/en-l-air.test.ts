import { expect, it } from 'vitest'
import { LOURDS } from '../../src/persos/deuxieme/simulation/combat/coups'
import { AU_SOL, LE_TRAVAILLE, VA_LE_CHERCHER } from '../../src/persos/deuxieme/simulation/combat/coups-en-l-air'
import type { Evenement } from '../../src/persos/deuxieme/simulation/evenements'
import { appuyer, face, faceALaBande, lui, marteler } from './face-a-face'
import type { Robot } from './robots'

const LES_DEUX = [['poings'], ['pieds']] as const

/** Elle vient de l'envoyer en l'air. */
function envoye(robot = face([[1.4]])): Robot {
  appuyer(robot, 'poings')
  expect(lui(robot).etat).toBe('suspendu')
  return robot
}

it.each([[['poings']], [['pieds']], [['poings', 'pieds']], [['pieds', 'poings', 'poings']]] as const)('l’envoie en l’air, le rejoint, l’y travaille avec %j sans jamais ralentir, et le renvoie au sol', (touches) => {
  const robot = envoye()
  const vus = marteler(robot, touches, 3)
  const [ici, la] = [robot.corps, lui(robot)]
  expect(ici.auSol).toBe(false)
  expect(la.y).toBeGreaterThan(2)
  vus.push(...marteler(robot, [touches[3 % touches.length]!], 1))
  expect(vus.map(({ coup }) => coup.coup)).toEqual([VA_LE_CHERCHER, ...LE_TRAVAILLE, AU_SOL].map((un, i) => un[touches[i % touches.length]!]))
  // Ses genoux touchent deux fois avant le vrai coup.
  for (const { temps, coup } of vus.slice(1)) {
    expect(temps).toBeGreaterThan(0.3)
    expect(temps).toBeLessThan(coup.coup.avant ? 0.7 : 0.46)
  }
  robot.jusqua(() => la.etat === 'écrasé', 0.8)
  expect(la.fini).toBe(true)
  robot.jusqua(() => ici.auSol, 2)
})

it.each(LES_DEUX)('là-haut, avec les %s, le touche toujours à la bonne place', (touche) => {
  const robot = envoye()
  for (const { [touche]: coup } of [VA_LE_CHERCHER, ...LE_TRAVAILLE]) {
    const { corps } = robot
    marteler(robot, [touche], 1)
    expect(Math.hypot(lui(robot).x - corps.x, lui(robot).z - corps.z)).toBeCloseTo(coup.distance, 0)
    expect(corps.y - lui(robot).y).toBeCloseTo(coup.enLAir!.dessus, 0)
  }
})

it.each(LES_DEUX)('là-haut, un appui un peu plus long sur %s le renvoie au sol tout de suite', (touche) => {
  const robot = envoye()
  marteler(robot, ['poings'], 1)
  expect(appuyer(robot, touche).coup).toBe(AU_SOL[touche])
})

it('à pieds joints, descend sur lui jusqu’au sol, qui saute sous eux', () => {
  const robot = envoye()
  const { corps, jeu } = robot
  marteler(robot, ['pieds'], 4)
  jeu.pouvoirs.combat.demande = 0
  const evenements: Evenement[] = []
  robot.jusqua(() => {
    evenements.push(...robot.relever())
    if (!corps.auSol) expect(corps.y).toBeGreaterThan(lui(robot).y)
    return evenements.some((un) => un.nom === 'explosion' && un.genre === 'talon')
  }, 1)
  expect(corps.auSol).toBe(true)
  expect(lui(robot).etat).toBe('écrasé')
})

it('sans personne dessous, retombe quand même sur ses pieds', () => {
  const robot = envoye()
  const { corps, jeu } = robot
  marteler(robot, ['pieds'], 4)
  jeu.pouvoirs.combat.demande = 0
  lui(robot).disparaitre()
  robot.jusqua(() => corps.auSol, 1.5)
  robot.jusqua(() => jeu.mouvement === 'course', 1)
})

it('avec R1, rattrape au vol celui qu’elle vient d’envoyer valser, et continue là-haut', () => {
  const robot = face([[1.4]])
  const { jeu } = robot
  expect(appuyer(robot, 'pieds').coup).toBe(LOURDS.pieds)
  robot.jouer(0.25)
  expect(robot.propulser().jeu.mouvement).toBe('bond')
  jeu.presser('pieds')
  robot.jusqua(() => jeu.mouvement === 'coup', 0.6)
  expect(lui(robot).enLAir).toBe(true)
  const [un] = marteler(robot, ['pieds'], 1)
  expect(un!.coup.coup).toBe(LE_TRAVAILLE[0]!.pieds)
})

it('laissé là-haut, il retombe. Quelqu’un de la bande se relève, sauf s’il n’a plus rien', () => {
  const robot = envoye(faceALaBande())
  robot.jusqua(() => lui(robot).etat === 'écrasé', 3)
  expect(lui(robot).seReleve).toBe(true)
  const autre = envoye(faceALaBande())
  lui(autre).vie = 0
  const [fin] = marteler(autre, ['poings'], 1)
  expect(fin!.coup.coup).toBe(AU_SOL.poings)
  expect(lui(autre).vaincu).toBe(true)
})
