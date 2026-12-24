import { describe, expect, it } from 'vitest'
import type { Mannequin } from '../src/simulation/combat/mannequin'
import type { Evenement } from '../src/simulation/jeu'
import type { Element } from '../src/ville/elements'
import { salleEssai } from '../src/ville/salle-essai'
import { Robot, terrainVague } from './robots'

/** Un robot tourné vers +z, et des mannequins posés là, en mètres devant lui et à sa gauche. */
function face(places: readonly (readonly [devant: number, gauche?: number])[], ...elements: Element[]): Robot {
  const robot = new Robot({ ...terrainVague(...elements), mannequins: places.map(([z, x = 0]) => ({ x, y: 0, z, cap: 180 })) })
  robot.corps.placer(0, 0, 0, 0)
  robot.jeu.regarder(0, 0)
  return robot
}

/** Presse la touche, attend que le coup soit fini, et rend les coups donnés et ce qu'ils ont touché. */
function taper(robot: Robot, fois: number): { coups: string[]; touches: string[] } {
  const { jeu } = robot
  const vus: Evenement[] = []
  for (let i = 0; i < fois; i++) {
    jeu.demanderFrappe()
    const avant = vus.length
    robot.jusqua(() => {
      vus.push(...jeu.relever())
      return vus.slice(avant).some(({ nom }) => nom === 'coup')
    }, 1.5)
    robot.jusqua(() => {
      vus.push(...jeu.relever())
      return jeu.combat.frappe.touche && jeu.combat.frappe.arret <= 0
    }, 1.5)
  }
  return {
    coups: vus.flatMap((vu) => (vu.nom === 'coup' ? [vu.coup] : [])),
    touches: vus.flatMap((vu) => (vu.nom === 'touché' ? [vu.coup] : [])),
  }
}

/** Garde la touche assez longtemps pour l'uppercut, et attend qu'il touche. */
function soulever(robot: Robot): void {
  const { jeu } = robot
  jeu.demanderFrappe()
  jeu.ordres.frappeGardee = true
  robot.jusqua(() => jeu.combat.frappe.coup.nom === 'Uppercut' && jeu.combat.frappe.touche, 1.5)
  jeu.ordres.frappeGardee = false
  jeu.relever()
}

const seul = ({ jeu }: Robot): Mannequin => jeu.combat.mannequins[0]!

describe('le combat', () => {
  it('file vers le mannequin et enchaîne trois coups, le dernier l’envoie au loin', () => {
    const robot = face([[5]])
    const { coups, touches } = taper(robot, 3)
    expect(coups).toEqual(['Direct', 'Crochet', 'Retourne'])
    expect(touches).toEqual(coups)
    const parti = seul(robot).z
    robot.jusqua(() => seul(robot).etat === 'écrasé', 2)
    expect(seul(robot).z - parti).toBeGreaterThan(3)
  })

  it('l’atteint vite, même de loin, et s’arrête à portée de poing', () => {
    const robot = face([[6.5]])
    robot.jeu.demanderFrappe()
    expect(robot.jusqua(() => robot.jeu.combat.frappe.touche && robot.jeu.mouvement === 'coup', 1)).toBeLessThan(0.3)
    expect(seul(robot).z - robot.corps.z).toBeCloseTo(1.23, 1)
  })

  it('reprend au premier coup quand il a attendu', () => {
    const robot = face([[2]])
    robot.reglages.combat.attaque = 0
    expect(taper(robot, 1).coups).toEqual(['Direct'])
    robot.jouer(1.5)
    expect(taper(robot, 1).coups).toEqual(['Direct'])
  })

  it('touche gardée, l’envoie en l’air, l’y suit, et l’écrase au sol', () => {
    const robot = face([[2]])
    soulever(robot)
    robot.jouer(0.35)
    expect(robot.corps.y).toBeGreaterThan(1.2)
    expect(seul(robot).y).toBeGreaterThan(1.8)
    expect(taper(robot, 3).touches).toEqual(['Air direct', 'Air pied', 'Marteau'])
    robot.jusqua(() => seul(robot).etat === 'écrasé', 1)
    robot.jusqua(() => robot.corps.auSol, 1)
  })

  it('un appui bref n’envoie personne en l’air', () => {
    const robot = face([[2]])
    robot.jeu.demanderFrappe()
    robot.jeu.ordres.frappeGardee = true
    robot.jouer(0.12)
    robot.jeu.ordres.frappeGardee = false
    robot.jouer(0.8)
    expect(seul(robot).y).toBe(0)
  })

  it('frappe là où il pousse, plutôt que le plus proche', () => {
    const robot = face([[3], [0, 4]])
    robot.jeu.diriger(1, 0)
    robot.jeu.demanderFrappe()
    robot.jouer(0.05)
    expect(robot.jeu.combat.frappe.cible).toBe(robot.jeu.combat.mannequins[1])
  })

  it('ne frappe personne à travers un mur, et garde son élan dans le vide', () => {
    const mur: Element = { forme: 'boite', x: 0, y: 0, z: 2.5, largeur: 6, hauteur: 3, profondeur: 0.5, matiere: 'mur' }
    const cache = face([[4]], mur)
    expect(taper(cache, 1).touches).toEqual([])
    const lance = face([])
    lance.corps.vz = 9
    lance.jeu.diriger(0, 1)
    taper(lance, 1)
    expect(lance.corps.vitesse).toBeGreaterThan(3)
    expect(lance.corps.auSol).toBe(true)
  })

  it('peut couper son coup par un saut ou un dash, et retrouve son second saut en touchant', () => {
    const robot = face([[2]])
    robot.jeu.sautsEnLAir = 0
    taper(robot, 1)
    expect(robot.jeu.sautsEnLAir).toBe(1)
    robot.jeu.diriger(0, -1)
    robot.jeu.demanderDash()
    robot.pas()
    expect(robot.jeu.mouvement).toBe('dash')
  })

  it('son fouet ramène un mannequin devant lui, prêt à être frappé', () => {
    const robot = face([[12]])
    robot.jeu.demanderFouet()
    robot.pas()
    expect(robot.jeu.mouvement).toBe('attraper')
    robot.jusqua(() => robot.jeu.mouvement !== 'attraper', 1)
    expect(robot.jeu.relever().some(({ nom }) => nom === 'mannequin écrasé')).toBe(false)
    expect(seul(robot).z - robot.corps.z).toBeCloseTo(1.35, 1)
    expect(taper(robot, 1).touches).toEqual(['Direct'])
  })

  it('défait, un mannequin se reforme à sa place', () => {
    const robot = face([[2]])
    taper(robot, 3)
    robot.jusqua(() => seul(robot).etat === 'défait', 3)
    robot.jusqua(() => seul(robot).etat === 'garde', 5)
    expect([seul(robot).x, seul(robot).y, seul(robot).z]).toEqual([0, 0, 2])
  })

  it('les trois de la salle d’essai tiennent debout à leur place', () => {
    const robot = new Robot(salleEssai())
    const { mannequins } = robot.jeu.combat
    const places = mannequins.map(({ x, z }) => [x, z])
    robot.jouer(3)
    expect(mannequins).toHaveLength(3)
    expect(mannequins.map(({ x, z }) => [x, z])).toEqual(places)
    expect(mannequins.every(({ etat, y }) => etat === 'garde' && y === 0)).toBe(true)
  })
})

/** Il frappe une fois, recule d'un pas, et attend qu'on l'attaque. Le mannequin se prépare. */
function provoquer(robot: Robot): void {
  taper(robot, 1)
  robot.jeu.relever()
  robot.jusqua(() => robot.jeu.combat.menace.attaquant !== null, 6)
}

const noms = ({ jeu }: Robot): string[] => jeu.relever().map(({ nom }) => nom)

describe('la défense', () => {
  it('personne ne l’attaque tant qu’il n’a pas frappé, ni longtemps après', () => {
    const robot = face([[2]])
    robot.jouer(8)
    expect(noms(robot)).not.toContain('menace')
    robot.reglages.combat.attaque = 0
    taper(robot, 1)
    robot.jouer(8)
    expect(noms(robot)).not.toContain('menace')
  })

  it('un signe, puis le coup : immobile, il est touché et recule', () => {
    const robot = face([[2]])
    provoquer(robot)
    const avant = robot.jusqua(() => robot.jeu.mouvement === 'encaisser', 2)
    expect(avant).toBeCloseTo(robot.reglages.combat.signe, 1)
    const { z } = robot.corps
    robot.jusqua(() => robot.jeu.mouvement === 'course', 1)
    expect(z - robot.corps.z).toBeGreaterThan(0.8)
  })

  it('un seul attaque à la fois, même au milieu des trois', () => {
    const robot = face([[2], [-2], [0, 2]])
    taper(robot, 1)
    robot.jouer(9, () => {
      expect(robot.jeu.combat.mannequins.filter(({ avantLeCoup }) => avantLeCoup < Infinity).length).toBeLessThan(2)
    })
    expect(noms(robot).filter((nom) => nom === 'menace').length).toBeGreaterThan(2)
  })

  it.each([
    ['en arrière', 0, 0],
    ['à gauche', 1, 0],
    ['à droite', -1, 0],
    ['par-dessus lui', 0, 1],
  ])('esquive %s : rien ne le touche', (_, x, z) => {
    const robot = face([[2]])
    provoquer(robot)
    const lui = seul(robot)
    robot.jusqua(() => lui.avantLeCoup < 0.2, 2)
    robot.jeu.diriger(x, z)
    robot.jeu.demanderGlisse()
    robot.pas()
    expect(robot.jeu.mouvement).toBe('esquive')
    robot.jeu.diriger(0, 0)
    const depart = { ...robot.corps }
    robot.jusqua(() => robot.jeu.mouvement !== 'esquive', 1)
    expect(robot.corps.auSol).toBe(true)
    expect(noms(robot)).not.toContain('touché')
    expect(robot.jeu.mouvement).toBe('course')
    expect(Math.hypot(robot.corps.x - depart.x, robot.corps.z - depart.z)).toBeGreaterThan(2)
    // Passé derrière lui, il lui refait face.
    if (z > 0) expect(Math.sin(robot.corps.cap - lui.cap)).toBeCloseTo(0, 0)
  })

  it('au dernier moment, l’autre reste sonné, et le coup suivant l’envoie au loin', () => {
    const robot = face([[2]])
    provoquer(robot)
    robot.jusqua(() => seul(robot).avantLeCoup < 0.25, 2)
    robot.jeu.demanderGlisse()
    robot.jusqua(() => seul(robot).etat === 'sonné', 1)
    robot.jusqua(() => robot.jeu.mouvement === 'course', 1)
    expect(taper(robot, 1).touches).toEqual(['Retourne'])
  })

  it('après une esquive parfaite, il vise celui qui est sonné, même si un autre est plus près', () => {
    const robot = face([[2], [-1.5]])
    taper(robot, 1)
    robot.jusqua(() => robot.jeu.combat.menace.reste < 0.25, 6)
    const { attaquant } = robot.jeu.combat.menace
    robot.jeu.demanderGlisse()
    robot.jusqua(() => attaquant!.etat === 'sonné', 1)
    robot.jusqua(() => robot.jeu.mouvement === 'course', 1)
    robot.jeu.demanderFrappe()
    robot.pas()
    expect(robot.jeu.combat.frappe.cible).toBe(attaquant)
    expect(robot.jeu.combat.frappe.coup.nom).toBe('Retourne')
  })

  it('deux mannequins ne restent pas l’un dans l’autre', () => {
    const robot = face([[4], [4]])
    robot.jeu.combat.mannequins[1]!.x += 0.2
    robot.jouer(1)
    const [un, autre] = robot.jeu.combat.mannequins
    expect(Math.hypot(un!.x - autre!.x, un!.z - autre!.z)).toBeGreaterThan(1)
  })

  it('trop tôt, l’esquive ne le sonne pas', () => {
    const robot = face([[2]])
    provoquer(robot)
    robot.jeu.demanderGlisse()
    robot.jouer(1.2)
    expect(seul(robot).etat).not.toBe('sonné')
  })

  it('un coup interrompt celui qui se prépare', () => {
    const robot = face([[2]])
    provoquer(robot)
    expect(taper(robot, 1).touches).toHaveLength(1)
    robot.jouer(0.2)
    expect(robot.jeu.combat.menace.attaquant).toBe(null)
  })

  it('loin de tout combat, Ctrl reste la glissade', () => {
    const robot = face([[20]])
    robot.jeu.diriger(0, -1)
    robot.jouer(1)
    robot.jeu.demanderGlisse()
    robot.pas()
    expect(robot.jeu.mouvement).toBe('glissade')
  })
})
