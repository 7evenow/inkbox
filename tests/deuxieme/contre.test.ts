import { describe, expect, it } from 'vitest'
import type { Coup } from '../../src/persos/deuxieme/simulation/combat/coups'
import { D_UN_COUP_D_EPAULE, D_UNE_CLAQUE, POING_CONTRE_POING, SANS_REGARDER } from '../../src/persos/deuxieme/simulation/combat/coups-de-contre'
import type { Mannequin } from '../../src/simulation/adversaires/mannequin'
import { PAS } from '../../src/simulation/horloge'
import { attaquer, face, faceALaBande, lui } from './face-a-face'
import type { Robot } from './robots'

const noms = (robot: Robot): string[] => robot.relever().map(({ nom }) => nom)
const seDefendent = (robot: Robot): Robot => {
  Object.assign(robot.reglages.adversaires, { attaque: 1.2, parade: 25 })
  return robot
}

/** Elle contre celui qui l'attaque quand son coup est à `reste` d'arriver, et va au bout. Rend le geste choisi. */
function contrer(robot: Robot, qui: Mannequin = lui(robot), reste = 0.22): Coup {
  const { jeu, jeu: { pouvoirs: { combat } } } = robot
  attaquer(robot, 0.8, qui)
  robot.jusqua(() => qui.avantLeCoup <= reste, 1)
  jeu.presser('contre')
  robot.pas()
  expect(jeu.mouvement).toBe('coup')
  const choisi = combat.frappe!.coup
  expect(choisi.contre).toBeDefined()
  const vus: string[] = []
  robot.jusqua(() => (vus.push(...noms(robot)), jeu.mouvement !== 'coup'), 3)
  expect(vus).toContain('contre')
  expect(vus).toContain('touché')
  expect(vus).not.toContain('coup de grâce')
  return choisi
}

describe('son contre', () => {
  it.each([0.31, 0.2, 0.05])('pile dans le jaune, à %s s du coup : elle l’arrête, l’envoie valser, et ne le tue pas', (reste) => {
    const robot = face([[2]])
    contrer(robot, lui(robot), reste)
    expect(lui(robot).seReleve).toBe(true)
    robot.jusqua(() => lui(robot).etat === 'garde', 6)
    expect(robot.jeu.adversaires.menace.attaquant).toBe(null)
  })

  it.each([0.3, 0.2, 0.12])('son geste rencontre le coup pile quand il arrive, pressé %s s avant', (reste) => {
    const robot = face([[2]])
    attaquer(robot, 0.8)
    robot.jusqua(() => lui(robot).avantLeCoup <= reste, 1)
    robot.jeu.presser('contre')
    expect(robot.jusqua(() => noms(robot).includes('contre'), 1)).toBeCloseTo(reste, 1)
    // Ils sont à la bonne distance l'un de l'autre.
    const { frappe } = robot.jeu.pouvoirs.combat
    expect(Math.hypot(lui(robot).x - robot.corps.x, lui(robot).z - robot.corps.z)).toBeCloseTo(frappe!.coup.contre!.loin, 0)
  })

  it('la situation choisit : dans son dos, entourée, ou seule face à lui', () => {
    expect(contrer(face([[-2]]))).toBe(SANS_REGARDER)
    expect(contrer(face([[2]]))).toBe(POING_CONTRE_POING)
    const entouree = face([[2], [-0.6, 1.9], [-0.6, -1.9]])
    expect(contrer(entouree)).toBe(D_UNE_CLAQUE)
    // Celui-là les a tous eus.
    expect(entouree.jeu.adversaires.mannequins.every(({ surSesPieds }) => !surSesPieds)).toBe(true)
  })

  it.each([
    ['seule face à lui', [[2]]],
    ['toujours dans son dos', [[-2]]],
  ] as const)('%s : jamais deux fois le même de suite, et les trois de face y passent', (_, places) => {
    const robot = face(places)
    const vus = Array.from({ length: 7 }, () => {
      lui(robot).revenir()
      robot.corps.placer(0, 0, 0, 0)
      robot.jouer(0.6)
      return contrer(robot)
    })
    for (let i = 1; i < vus.length; i++) expect(vus[i]).not.toBe(vus[i - 1])
    for (const un of [POING_CONTRE_POING, D_UN_COUP_D_EPAULE, D_UNE_CLAQUE]) expect(vus).toContain(un)
  })

  it('d’un coup d’épaule, il lui passe par-dessus et retombe dans son dos', () => {
    const robot = face([[2]])
    const { combat } = robot.jeu.pouvoirs
    combat.contres = [D_UN_COUP_D_EPAULE, ...combat.contres.filter((un) => un !== D_UN_COUP_D_EPAULE)]
    const { x, z } = lui(robot)
    const vers = { x: x - robot.corps.x, z: z - robot.corps.z }
    expect(contrer(robot)).toBe(D_UN_COUP_D_EPAULE)
    robot.jusqua(() => lui(robot).auSol, 3)
    expect((lui(robot).x - robot.corps.x) * vers.x + (lui(robot).z - robot.corps.z) * vers.z).toBeLessThan(0)
  })

  it('contrer en boucle, sans jamais frapper, n’en tue aucun', () => {
    const robot = seDefendent(face([[2], [-1, 1.7], [-1, -1.7]]))
    robot.jeu.adversaires.menace.reveiller(robot.jeu)
    let contres = 0
    let depuis = 1
    robot.jusqua(() => {
      const { menace } = robot.jeu.adversaires
      depuis += PAS
      // Il est loin : elle le rejoint.
      const proche = menace.plusProche(robot.jeu)
      if (menace.attaquant === null && robot.jeu.mouvement === 'course' && proche) robot.corps.placer(proche.x, 0, proche.z - 1.6, 0)
      if (menace.reste <= 0.2 && depuis > 0.6) {
        robot.jeu.presser('contre')
        depuis = 0
      }
      const vus = noms(robot)
      expect(vus).not.toContain('coup de grâce')
      contres += vus.filter((nom) => nom === 'contre').length
      return contres >= 5
    }, 60)
  })

  it('quelqu’un de la bande s’en relève aussi', () => {
    const robot = faceALaBande([[2]])
    lui(robot).prendre('combat')
    if (lui(robot).prochainImparable) lui(robot).attaque++
    contrer(robot)
    robot.jusqua(() => lui(robot).surSesPieds, 6)
  })

  it('un gros coup ne se contre pas : elle se couvre', () => {
    const robot = faceALaBande([[2]])
    lui(robot).prendre('combat')
    while (!lui(robot).prochainImparable) lui(robot).attaque++
    attaquer(robot, 0.8)
    robot.jusqua(() => lui(robot).avantLeCoup <= 0.2, 1)
    robot.jeu.presser('contre')
    robot.pas()
    expect(robot.jeu.mouvement).toBe('garde')
  })

  it('trop tôt : elle se couvre, et le coup s’arrête sur sa garde', () => {
    const robot = face([[2]])
    attaquer(robot, 0.8)
    robot.jouer(0.2)
    robot.jeu.garder('contre', true)
    robot.jeu.presser('contre')
    robot.pas()
    expect(robot.jeu.mouvement).toBe('garde')
    robot.jusqua(() => noms(robot).includes('bloqué'), 1)
  })

  it('en garde, un nouvel appui dans le jaune contre', () => {
    const robot = face([[2]])
    attaquer(robot, 1.2)
    robot.jeu.garder('contre', true)
    robot.jeu.presser('contre')
    robot.jusqua(() => lui(robot).avantLeCoup <= 0.2, 2)
    expect(robot.jeu.mouvement).toBe('garde')
    robot.jeu.presser('contre')
    robot.pas()
    expect(robot.jeu.mouvement).toBe('coup')
  })

  it('en plein enchaînement sur un autre, elle contre celui qui attaque', () => {
    const robot = face([[1.4], [-2.2]])
    const derriere = lui(robot, 1)
    robot.jeu.presser('poings')
    robot.pas()
    expect(robot.jeu.pouvoirs.combat.frappe!.cible).toBe(lui(robot))
    attaquer(robot, 0.3, derriere)
    robot.pas()
    robot.jeu.presser('contre')
    robot.pas()
    const { frappe } = robot.jeu.pouvoirs.combat
    expect(frappe!.cible).toBe(derriere)
    expect(frappe!.coup).toBe(SANS_REGARDER)
  })

  it('de trop loin, elle va au-devant du coup, et à peine en l’air, elle redescend l’arrêter', () => {
    for (const [recul, haut] of [[4, 0], [0, 0.7]] as const) {
      const robot = face([[2]])
      attaquer(robot, 0.8)
      robot.jusqua(() => lui(robot).avantLeCoup <= 0.3, 1)
      robot.corps.placer(0, haut, -recul, 0)
      if (haut > 0) robot.corps.quitterLeSol()
      robot.jeu.presser('contre')
      robot.jusqua(() => noms(robot).includes('contre'), 0.5)
      expect(Math.hypot(lui(robot).x - robot.corps.x, lui(robot).z - robot.corps.z)).toBeLessThan(3)
    }
  })

  it('pendant qu’elle contre, le coup d’un autre ne l’arrête pas', () => {
    const robot = face([[2], [-1.2, 0.8]])
    const { jeu } = robot
    attaquer(robot, 0.8)
    robot.jusqua(() => lui(robot).avantLeCoup <= 0.2, 1)
    jeu.presser('contre')
    robot.jusqua(() => noms(robot).includes('contre'), 0.5)
    attaquer(robot, 0.05, lui(robot, 1))
    const vus: string[] = []
    robot.jusqua(() => (vus.push(...noms(robot)), vus.includes('touché')), 1)
    expect(jeu.mouvement).toBe('coup')
  })

  it.each(['poings', 'pieds'] as const)('frapper dans le jaune, des %s, ne contre jamais', (attaque) => {
    const robot = face([[2]])
    attaquer(robot, 0.8)
    robot.jusqua(() => lui(robot).avantLeCoup <= 0.2, 1)
    robot.jeu.presser(attaque)
    robot.pas()
    expect(robot.jeu.pouvoirs.combat.frappe!.coup.contre).toBeUndefined()
  })

  it.each([0.08, 0.15, 0.25, 0.4])('marteler la touche toutes les %s s ne contre jamais', (rythme) => {
    const robot = seDefendent(face([[2], [-2], [0, 2.5]]))
    robot.jeu.adversaires.menace.reveiller(robot.jeu)
    let depuis = 0
    robot.jouer(20, () => {
      depuis += PAS
      if (depuis < rythme) return
      depuis = 0
      robot.jeu.presser('contre')
      if (robot.jeu.adversaires.menace.attaquant === null) robot.jeu.presser('poings')
    })
    const vus = noms(robot)
    expect(vus).toContain('menace')
    expect(vus).not.toContain('contre')
  })

  it('réglé à zéro, il n’y a pas de contre', () => {
    const robot = face([[2]])
    robot.jeu.pouvoirs.reglages.combat.contre = 0
    attaquer(robot, 0.8)
    robot.jusqua(() => lui(robot).avantLeCoup <= 0.2, 1)
    robot.jeu.presser('contre')
    robot.pas()
    expect(robot.jeu.mouvement).toBe('garde')
  })
})
