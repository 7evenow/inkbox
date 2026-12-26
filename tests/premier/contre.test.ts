import { describe, expect, it } from 'vitest'
import type { Arme, Forme } from '../../src/persos/premier/simulation/combat/formes'
import { RIPOSTES } from '../../src/persos/premier/simulation/combat/ripostes'
import { AU_TAPIS, RELEVE } from '../../src/simulation/adversaires/mannequin'
import { armer, calme, face, noms, seul, taper } from './combattre'
import type { Robot } from './robots'

/** Il le provoque d'un coup, puis attend sans frapper que le sien soit à ce temps d'arriver. */
function attendre(robot: Robot, reste: number): void {
  taper(robot, 1)
  robot.jusqua(() => robot.jeu.adversaires.menace.reste <= reste, 8)
  robot.relever()
}

describe('le contre', () => {
  it.each([0.31, 0.2, 0.05])('pile dans le jaune, à %s s du coup : il le dévie, et le met au sol sans le tuer', (reste) => {
    const robot = face([[2]])
    attendre(robot, reste)
    robot.jeu.presser('contre')
    robot.pas()
    expect(robot.jeu.mouvement).toBe('contre')
    robot.jusqua(() => seul(robot).etat === 'ouvert', 0.4)
    robot.jusqua(() => seul(robot).etat === 'écrasé', 1.5)
    const vus = noms(robot)
    expect(vus).toContain('contre')
    expect(vus).not.toContain('coup de grâce')
    expect(seul(robot).fini).toBe(false)
    // Sonné sur le dos, puis il se relève, et se remet en garde.
    expect(robot.jusqua(() => seul(robot).etat === 'garde', 4)).toBeCloseTo(AU_TAPIS + RELEVE, 1)
    expect(robot.jeu.adversaires.menace.attaquant).toBe(null)
  })

  it('le geste arrive en même temps que le coup', () => {
    const robot = face([[2]])
    attendre(robot, 0.3)
    robot.jeu.presser('contre')
    expect(robot.jusqua(() => noms(robot).includes('contre'), 1)).toBeCloseTo(0.3, 1)
  })

  it.each(['lame', 'tentacules'] as Arme[])('avec son arme, %s : il riposte avec elle', (arme) => {
    const robot = face([[2]])
    robot.jeu.pouvoirs.combat.formes.arme = arme
    taper(robot, 1, 'arme')
    robot.jusqua(() => robot.jeu.adversaires.menace.reste <= 0.2, 8)
    robot.relever()
    robot.jeu.presser('contre')
    robot.pas()
    expect(robot.jeu.pouvoirs.combat.contre.forme).toBe(arme)
    robot.jusqua(() => robot.jeu.mouvement === 'coup', 1)
    expect(robot.jeu.pouvoirs.combat.style).toBe(arme)
    robot.jusqua(() => noms(robot).includes('touché'), 2)
  })

  /** Il contre celui qui l'attaque, et rend le nom de sa riposte une fois qu'elle a fini. */
  function riposter(robot: Robot, lui = seul(robot)): string {
    const { jeu, jeu: { adversaires, pouvoirs: { combat } } } = robot
    adversaires.menace.attaquant = lui
    lui.attaquer(0.8)
    robot.jusqua(() => lui.avantLeCoup <= 0.25, 1)
    jeu.presser('contre')
    robot.jusqua(() => jeu.mouvement === 'coup', 1)
    const { nom } = combat.frappe.coup
    const vus: string[] = []
    robot.jusqua(() => {
      vus.push(...noms(robot))
      return jeu.mouvement !== 'coup'
    }, 3)
    expect(vus).toContain('touché')
    expect(vus).not.toContain('coup de grâce')
    expect(jeu.adversaires.mannequins.every(({ fini }) => !fini)).toBe(true)
    return nom
  }
  const pret = (places: Parameters<typeof calme>[0], forme: Forme): Robot => {
    const robot = calme(places)
    if (forme === 'normale') return robot
    robot.jeu.pouvoirs.combat.attaque = 'arme'
    return armer(robot, forme)
  }

  it.each(['normale', 'lame', 'tentacules'] as Forme[])('%s : la situation choisit la riposte, et aucune ne tue', (forme) => {
    const [dos, devant, autour] = RIPOSTES[forme].map(({ nom }) => nom)
    expect(riposter(pret([[2]], forme))).toBe(devant)
    expect(riposter(pret([[-2]], forme))).toBe(dos)
    const entoure = pret([[2], [-1, 1.7], [-1, -1.7]], forme)
    expect(riposter(entoure)).toBe(autour)
    // Celle-là les a tous eus.
    expect(entoure.jeu.adversaires.mannequins.every(({ etat }) => etat !== 'garde')).toBe(true)
  })

  it.each(['normale', 'lame', 'tentacules'] as Forme[])('%s : jamais deux fois la même de suite, et les trois y passent', (forme) => {
    const robot = pret([[2]], forme)
    const vues = Array.from({ length: 6 }, () => {
      const lui = seul(robot)
      lui.revenir()
      robot.corps.placer(0, 0, 0, 0)
      robot.jouer(0.6)
      return riposter(robot)
    })
    for (let i = 1; i < vues.length; i++) expect(vues[i]).not.toBe(vues[i - 1])
    expect(new Set(vues).size).toBe(3)
  })

  it('contrer en boucle, sans jamais frapper, n’en tue aucun', () => {
    const robot = face([[2], [-1, 1.7], [-1, -1.7]])
    attendre(robot, 0.2)
    let contres = 0
    robot.jusqua(() => {
      const { menace } = robot.jeu.adversaires
      if (menace.reste <= 0.2 && robot.jeu.mouvement !== 'contre') robot.jeu.presser('contre')
      const vus = noms(robot)
      expect(vus).not.toContain('coup de grâce')
      contres += vus.filter((nom) => nom === 'contre').length
      return contres >= 5
    }, 60)
    expect(contres).toBe(5)
  })

  it('trop tôt, le signe encore blanc : il se couvre, et le coup s’arrête sur sa garde', () => {
    const robot = face([[2]])
    attendre(robot, 0.6)
    robot.jeu.pouvoirs.gardes.contre = true
    robot.jeu.presser('contre')
    robot.pas()
    expect(robot.jeu.mouvement).toBe('garde')
    robot.jusqua(() => noms(robot).includes('bloqué'), 1)
    expect(robot.jeu.mouvement).toBe('garde')
  })

  it('en plein enchaînement sur un autre, il contre celui qui attaque', () => {
    const robot = face([[1.8], [-2.2]])
    let attaquant = null
    robot.jusqua(() => {
      if (robot.jeu.mouvement !== 'coup') robot.jeu.presser('frappe')
      const { menace } = robot.jeu.adversaires
      const { frappe } = robot.jeu.pouvoirs.combat
      attaquant = menace.attaquant
      return attaquant !== null && menace.reste < 0.3 && robot.jeu.mouvement === 'coup' && frappe.cible !== attaquant
    }, 20)
    robot.jeu.presser('contre')
    robot.pas()
    expect(robot.jeu.mouvement).toBe('contre')
    expect(robot.jeu.pouvoirs.combat.contre.lui).toBe(attaquant)
  })

  it('de trop loin, il va au-devant du coup, et à peine en l’air, il redescend le dévier', () => {
    for (const [recul, haut] of [[4, 0], [0, 0.7]] as const) {
      const robot = face([[2]])
      attendre(robot, 0.3)
      const { x, z } = seul(robot)
      robot.corps.placer(x, haut, z - 2 - recul, 0)
      if (haut > 0) robot.corps.quitterLeSol()
      robot.jeu.presser('contre')
      robot.jusqua(() => noms(robot).includes('contre'), 0.5)
      expect(Math.hypot(seul(robot).x - robot.corps.x, seul(robot).z - robot.corps.z)).toBeLessThan(3)
    }
  })

  it.each(['rapide', 'arme'] as const)('frapper dans le jaune, %s, ne contre jamais', (attaque) => {
    const robot = face([[2]])
    attendre(robot, 0.2)
    robot.jeu.presser(attaque === 'arme' ? 'arme' : 'frappe')
    robot.pas()
    expect(robot.jeu.mouvement).toBe('coup')
  })

  it.each([0.08, 0.15, 0.25, 0.4])('marteler la touche toutes les %s s ne contre jamais', (rythme) => {
    const robot = face([[2], [-2], [0, 2.5]])
    let depuis = 0
    robot.jouer(20, () => {
      depuis += 1 / 120
      if (depuis < rythme) return
      depuis = 0
      robot.jeu.presser('contre')
      if (robot.jeu.adversaires.menace.attaquant === null) robot.jeu.presser('frappe')
    })
    const vus = noms(robot)
    expect(vus).toContain('menace')
    expect(vus).not.toContain('contre')
  })

  it('réglé à zéro, il n’y a pas de contre', () => {
    const robot = face([[2], [-2]])
    attendre(robot, 0.2)
    robot.jeu.pouvoirs.reglages.combat.contre = 0
    robot.jeu.presser('contre')
    robot.pas()
    expect(robot.jeu.mouvement).toBe('garde')
  })
})
