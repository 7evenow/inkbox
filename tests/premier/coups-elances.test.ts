import { describe, expect, it } from 'vitest'
import type { Arme } from '../../src/persos/premier/simulation/combat/formes'
import type { Element } from '../../src/ville/elements'
import { armer, aTerre, calme, noms, seul, soulever } from './combattre'
import type { Robot } from './robots'

const MUR: Element = { forme: 'boite', x: 1.2, y: 0, z: 20, largeur: 1, hauteur: 14, profondeur: 60, matiere: 'mur' }

/** Il tombe, à cette hauteur au-dessus du sol. */
function enLAir(robot: Robot, hauteur: number): Robot {
  robot.corps.placer(0, hauteur, 0, 0)
  robot.corps.quitterLeSol()
  robot.jouer(0.03)
  expect(robot.corps.auSol).toBe(false)
  robot.relever()
  return robot
}

/** Presse la touche une fois, et attend que ce coup-là touche. Rend son nom et le temps passé. */
function frapper(robot: Robot, attaque: 'rapide' | 'arme' = 'rapide'): { coup: string; temps: number } {
  const { combat, combat: { frappe: avant } } = robot.jeu.pouvoirs
  robot.jeu.presser(attaque === 'arme' ? 'arme' : 'frappe')
  const temps = robot.jusqua(() => combat.frappe !== avant && combat.frappe.touche, 3)
  return { coup: combat.frappe.coup.nom, temps }
}

describe('en chute, il s’écrase sur le sol', () => {
  it('tous ceux qui sont autour volent, puis se relèvent', () => {
    const robot = enLAir(calme([[1.5], [-1.5], [0.5, 2], [0, 9]]), 5)
    const { coup, temps } = frapper(robot)
    expect(coup).toBe('Chute poing')
    expect(temps).toBeLessThan(0.45)
    expect(noms(robot)).toContain('sol écrasé')
    expect(robot.corps.auSol).toBe(true)
    robot.jouer(0.4)
    expect(aTerre(robot)).toEqual([0, 1, 2])
    robot.jouer(5)
    expect(aTerre(robot)).toEqual([])
  })

  it('il rejoint quelqu’un qui n’est pas juste dessous', () => {
    const robot = enLAir(calme([[5]]), 5)
    frapper(robot)
    expect(Math.hypot(robot.corps.x - seul(robot).x, robot.corps.z - seul(robot).z)).toBeLessThan(1.5)
    robot.jouer(0.4)
    expect(aTerre(robot)).toEqual([0])
  })

  it('de très haut, ils ne se relèvent pas, et lui n’a rien', () => {
    const robot = enLAir(calme([[1.5], [0, 2]]), 20)
    frapper(robot)
    const vus: string[] = []
    robot.jouer(1.2, () => vus.push(robot.jeu.mouvement))
    expect(vus).not.toContain('jambes brisées')
    expect(seul(robot).debout).toBe(false)
  })

  it('sans personne, il frappe le sol et repart', () => {
    const robot = enLAir(calme([]), 5)
    expect(frapper(robot).coup).toBe('Chute poing')
    expect(noms(robot)).toContain('sol écrasé')
    expect(robot.corps.vitesse).toBeLessThan(0.1)
    robot.jeu.diriger(0, 1)
    robot.jusqua(() => robot.jeu.mouvement === 'course', 0.8)
  })

  it('chaque arme a la sienne', () => {
    for (const [arme, attendu] of [['lame', 'Chute lame'], ['tentacules', 'Chute massue']] as const satisfies readonly (readonly [Arme, string])[]) {
      expect(frapper(enLAir(armer(calme([[2]]), arme), 5), 'arme').coup).toBe(attendu)
    }
  })

  it('trop bas, ou face à quelqu’un en l’air, il frappe comme d’habitude', () => {
    expect(frapper(enLAir(calme([[2]]), 1.2)).coup).not.toBe('Chute poing')
    const robot = calme([[2]])
    soulever(robot)
    robot.jouer(0.1)
    robot.corps.placer(0, 3.2, 0, 0)
    robot.corps.quitterLeSol()
    expect(seul(robot).enLAir).toBe(true)
    expect(frapper(robot).coup).not.toBe('Chute poing')
  })
})

describe('depuis un mur', () => {
  it('il se détend, et arrive le pied en avant sur celui d’en bas', () => {
    const robot = calme([[22, -6]], MUR)
    robot.corps.placer(0, 0, 0, 0)
    robot.corps.filer(0, 11)
    robot.jeu.diriger(0.4, 1)
    robot.jeu.presser('saut')
    robot.jeu.ordres.sautGarde = true
    robot.jusqua(() => robot.jeu.mouvement === 'course murale', 3)
    robot.jusqua(() => robot.corps.z > 12, 2)
    expect(robot.jeu.mouvement).toBe('course murale')
    const { coup, temps } = frapper(robot)
    expect(coup).toBe('Mur pied')
    expect(temps).toBeLessThan(0.7)
    expect(seul(robot).etat).toBe('encaisse')
    robot.jeu.diriger(0, 0)
    expect(frapper(robot).coup).not.toBe('Mur pied')
  })
})

describe('en glissade', () => {
  it('il fauche ceux qui sont devant, et continue sur eux en l’air', () => {
    const robot = calme([[14], [14.5, 1.2]])
    robot.corps.filer(0, 11)
    robot.jeu.diriger(0, 1)
    robot.jouer(0.3)
    robot.jeu.ordres.glisseGarde = true
    robot.jeu.presser('glisse')
    robot.jusqua(() => robot.jeu.mouvement === 'glissade', 1)
    robot.jusqua(() => robot.corps.z > 8.5, 2)
    expect(frapper(robot).coup).toBe('Glisse fauche')
    robot.jeu.ordres.glisseGarde = false
    robot.jouer(0.15)
    expect(robot.jeu.adversaires.mannequins.map(({ enLAir }) => enLAir)).toEqual([true, true])
    expect(frapper(robot).coup).toMatch(/^Air/)
  })
})

describe('en course d’encre', () => {
  it('il percute le groupe, qui vole puis se relève', () => {
    const robot = calme([[24], [24.5, 1.3], [24.5, -1.3]])
    robot.jeu.diriger(0, 1)
    robot.jeu.pouvoirs.gardes.encre = true
    robot.jusqua(() => robot.corps.z > 14, 3)
    expect(robot.jeu.mouvement).toBe('course d’encre')
    const { coup, temps } = frapper(robot)
    expect(coup).toBe('Encre belier')
    expect(temps).toBeLessThan(0.6)
    robot.jeu.pouvoirs.gardes.encre = false
    robot.jeu.diriger(0, 0)
    robot.jouer(0.4)
    expect(aTerre(robot)).toEqual([0, 1, 2])
    robot.jouer(5)
    expect(aTerre(robot)).toEqual([])
  })
})
