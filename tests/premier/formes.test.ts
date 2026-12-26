import { describe, expect, it } from 'vitest'
import type { Forme } from '../../src/persos/premier/simulation/combat/formes'
import { armer, aTerre, calme, noms, seul, soulever, taper } from './combattre'
import type { Robot } from './robots'

const forme = ({ jeu }: Robot): Forme => jeu.pouvoirs.combat.formes.actuelle
describe('son arme', () => {
  it('sort pour frapper sans rien coûter, puis rentre quand il ne s’en sert plus', () => {
    const robot = calme([[2]])
    const pleines = robot.jeu.pouvoirs.encre.gouttes
    taper(robot, 1, 'arme')
    expect([forme(robot), robot.jeu.pouvoirs.encre.gouttes]).toEqual(['lame', pleines])
    expect(robot.jusqua(() => forme(robot) === 'normale', 10)).toBeCloseTo(robot.jeu.pouvoirs.reglages.formes.duree, 0)
  })

  it('un coup rapide la fait rentrer aussitôt', () => {
    const robot = calme([[2]])
    taper(robot, 1, 'arme')
    expect(taper(robot, 1).coups).not.toContain('Lame revers')
    expect(forme(robot)).toBe('normale')
  })

  it('en changer la montre tout de suite, ou à la fin du coup en cours', () => {
    const robot = calme([[2]])
    robot.jeu.presser('changer')
    robot.jouer(0.05)
    expect(forme(robot)).toBe('tentacules')
    robot.jeu.presser('arme')
    robot.jusqua(() => robot.jeu.mouvement === 'coup', 0.2)
    robot.jeu.presser('changer')
    robot.jouer(0.1)
    expect([robot.jeu.mouvement, forme(robot)]).toEqual(['coup', 'tentacules'])
    robot.jusqua(() => robot.jeu.mouvement !== 'coup', 2)
    robot.jouer(0.05)
    expect(forme(robot)).toBe('lame')
  })
})

describe('mélanger les deux touches', () => {
  it.each([
    ['lame', 'Lame fendoir'],
    ['tentacules', 'Pieux'],
  ] as const)('%s : trois coups rapides, et elle finit', (arme, fin) => {
    const robot = armer(calme([[2]]), arme)
    taper(robot, 3)
    expect(taper(robot, 1, 'arme').coups).toEqual([fin])
  })

  it('deux coups de lame, puis les poings continuent et finissent', () => {
    const robot = calme([[2]])
    expect(taper(robot, 2, 'arme').touches).toEqual(['Lame taille', 'Lame revers'])
    expect(taper(robot, 2).touches).toEqual(['Crochet', 'Genou'])
    taper(robot, 1)
    expect(robot.jusqua(() => !seul(robot).surSesPieds, 0.5)).toBeLessThan(0.5)
  })

  it('changer d’arme en plein enchaînement ne le casse pas', () => {
    const robot = calme([[2]])
    taper(robot, 3, 'arme')
    robot.jeu.presser('changer')
    expect(taper(robot, 1, 'arme').coups).toEqual(['Pieux'])
  })
})

describe('la lame', () => {
  it('taille, revers, vrille, puis il l’abat sur lui', () => {
    const robot = calme([[2.5]])
    const { coups, touches } = taper(robot, 4, 'arme')
    expect(coups).toEqual(['Lame taille', 'Lame revers', 'Lame vrille', 'Lame fendoir'])
    expect(touches).toEqual(coups)
    expect(robot.jusqua(() => seul(robot).etat === 'écrasé', 2)).toBeLessThan(0.1)
  })

  it('fauche tous ceux qui sont devant lui, pas celui de derrière', () => {
    const robot = calme([[2], [2.2, 1], [-2.5]])
    const places = robot.jeu.adversaires.mannequins.map(({ z }) => z)
    taper(robot, 1, 'arme')
    robot.jouer(0.2)
    expect(robot.jeu.adversaires.mannequins.map(({ z }, n) => Math.abs(z - places[n]!) > 0.1)).toEqual([true, true, false])
  })

  it('entouré, il fait un grand tour et les envoie tous au loin', () => {
    const robot = calme([[2], [2, 1.2], [2, -1.2]])
    expect(taper(robot, 4, 'arme').coups.at(-1)).toBe('Lame moisson')
    robot.jouer(0.1)
    expect(aTerre(robot)).toHaveLength(3)
  })
})

describe('la lame change à chaque fois', () => {
  /** Joue l'enchaînement qui vient après tant d'autres. */
  const apres = (combien: number, robot = calme([[2.5]])): Robot => {
    for (let i = 0; i < combien; i++) robot.jeu.pouvoirs.combat.enchainement.recommencer()
    return robot
  }

  it('quatre enchaînements, qui se suivent', () => {
    const debuts = [0, 1, 2, 3].map((combien) => taper(apres(combien), 3, 'arme').touches)
    expect(debuts).toEqual([
      ['Lame taille', 'Lame revers', 'Lame vrille'],
      ['Lame taille', 'Lame remonte', 'Lame hachure'],
      ['Lame estoc', 'Lame revers', 'Lame vrille'],
      ['Lame estoc', 'Lame remonte', 'Lame hachure'],
    ])
  })

  it('les hachures le coupent cinq fois sans qu’il se remette', () => {
    const robot = apres(1)
    taper(robot, 3, 'arme')
    const rangs: number[] = []
    robot.jusqua(() => {
      rangs.push(...robot.relever().flatMap((evenement) => (evenement.nom === 'touché' ? [evenement.rang] : [])))
      return robot.jeu.mouvement !== 'coup'
    }, 2)
    expect(rangs).toEqual([1, 2, 3, 4])
  })

  it('en l’air aussi', () => {
    const robot = calme([[2]])
    for (const suite of [['Lame air taille', 'Lame air vrille', 'Lame plongeon'], ['Lame air taille', 'Lame air roue', 'Lame plongeon']]) {
      soulever(robot)
      expect(taper(robot, 3, 'arme').coups).toEqual(suite)
      robot.jouer(2)
      seul(robot).revenir()
      robot.corps.placer(0, 0, 0, 0)
    }
  })
})

describe('le trait qui traverse', () => {
  /** Il a déjà fini quelqu'un d'un fendoir : la fois d'après, il traverse. */
  function traverser(robot: Robot): string[] {
    taper(robot, 4, 'arme')
    robot.jouer(1.6)
    seul(robot).revenir()
    robot.corps.placer(0, 0, 0, 0)
    robot.relever()
    return taper(robot, 4, 'arme').coups
  }

  it('le met de l’autre côté, et l’autre ne s’ouvre qu’après un silence', () => {
    const robot = calme([[2.5]])
    expect(traverser(robot).at(-1)).toBe('Lame eclair')
    expect(robot.corps.z).toBeGreaterThan(seul(robot).z + 1.8)
    expect([seul(robot).etat, seul(robot).debout]).toEqual(['tranché', false])
    expect(robot.jusqua(() => noms(robot).includes('mannequin ouvert'), 2)).toBeGreaterThan(0.4)
    expect(seul(robot).etat).toBe('projeté')
    expect(robot.jusqua(() => seul(robot).etat === 'écrasé', 2)).toBeLessThan(1.2)
  })

  it('il peut déjà frapper quelqu’un d’autre avant que l’autre s’ouvre', () => {
    const robot = calme([[2.5], [12]])
    traverser(robot)
    const [traverse, suivant] = robot.jeu.adversaires.mannequins
    suivant!.z = robot.corps.z + 3
    robot.jeu.presser('arme')
    robot.jusqua(() => robot.jeu.pouvoirs.combat.frappe.cible === suivant, 0.4)
    expect(traverse!.etat).toBe('tranché')
    robot.jusqua(() => traverse!.etat === 'projeté', 1)
  })

  it('un mur juste derrière l’autre : il l’abat sur lui à la place', () => {
    const robot = calme([[2.5]], { forme: 'boite', x: 0, y: 0, z: 5.4, largeur: 6, hauteur: 4, profondeur: 1, matiere: 'mur' })
    expect(traverser(robot).at(-1)).toBe('Lame fendoir')
  })
})

describe('de loin, avec la lame', () => {
  it('il arrive derrière sa pointe, puis enchaîne', () => {
    const robot = calme([[6]])
    expect(taper(robot, 2, 'arme').touches).toEqual(['Lame ruee', 'Lame revers'])
  })
})

describe('les tentacules', () => {
  it('un bras, l’autre, puis un troisième coup qui change à chaque enchaînement', () => {
    const robot = armer(calme([[3]]), 'tentacules')
    for (const dernier of ['Claque', 'Mitraille', 'Ciseaux']) {
      expect(taper(robot, 3, 'arme').coups).toEqual(['Fouette', 'Fouette revers', dernier])
      robot.jouer(1.6)
      seul(robot).revenir()
      robot.corps.placer(0, 0, 0, 0)
    }
  })

  it('de loin, la pique d’abord', () => {
    expect(taper(armer(calme([[6]]), 'tentacules'), 3, 'arme').touches).toEqual(['Pique', 'Fouette revers', 'Claque'])
  })

  it('le premier coup claque presque aussi vite qu’un coup de poing', () => {
    const robot = armer(calme([[3]]), 'tentacules')
    robot.jeu.presser('arme')
    expect(robot.jusqua(() => robot.jeu.pouvoirs.combat.frappe.touche, 1)).toBeLessThan(0.2)
  })

  it('la rafale touche cinq fois, sans qu’il se remette, et le dernier coup l’envoie', () => {
    const robot = armer(calme([[3]]), 'tentacules')
    robot.jeu.pouvoirs.combat.enchainement.recommencer()
    expect(taper(robot, 3, 'arme').touches.at(-1)).toBe('Mitraille')
    const etats = new Set<string>()
    const encore: string[] = []
    robot.jusqua(() => {
      etats.add(seul(robot).etat)
      encore.push(...noms(robot).filter((nom) => nom === 'touché'))
      return robot.jeu.mouvement !== 'coup'
    }, 2)
    expect([encore.length, [...etats]]).toEqual([4, ['encaisse']])
  })

  it('entouré, ils tournent autour de lui et emportent aussi ceux de derrière', () => {
    const robot = armer(calme([[2.5], [2.5, 1.5], [-2.5]]), 'tentacules')
    expect(taper(robot, 4, 'arme').coups.at(-1)).toBe('Toupie')
    robot.jouer(0.1)
    expect(aTerre(robot)).toHaveLength(3)
  })

  it('piquent celui qui est loin sans que le perso ne bouge', () => {
    const robot = armer(calme([[6]]), 'tentacules')
    expect(taper(robot, 1, 'arme')).toEqual({ coups: ['Pique'], touches: ['Pique'] })
    expect(Math.abs(robot.corps.z)).toBeLessThan(0.3)
  })

  it('de près, ils fouettent d’abord, et touchent tous ceux qui sont à portée', () => {
    const robot = armer(calme([[3], [3, 1.5]]), 'tentacules')
    expect(taper(robot, 1, 'arme').touches).toEqual(['Fouette'])
    expect(noms(robot)).not.toContain('mannequin écrasé')
    robot.jouer(0.2)
    expect(robot.jeu.adversaires.mannequins.every(({ z }) => z > 3.1)).toBe(true)
  })

  it('entouré, un enchaînement sur deux, des pieux sortent tout autour de lui et les envoient tous en l’air', () => {
    const robot = finir(1, armer(calme([[2.5], [2.5, 1.5], [-2.5]]), 'tentacules'))
    expect(taper(robot, 4, 'arme').coups.at(-1)).toBe('Couronne')
    robot.jouer(0.3)
    expect(robot.jeu.adversaires.mannequins.every(({ y }) => y > 1.5)).toBe(true)
  })
})

/** Celle de ses fins qui vient après tant d'autres. */
function finir(combien: number, robot = armer(calme([[3]]), 'tentacules')): Robot {
  Object.assign(robot.jeu.pouvoirs.combat.enchainement, { fin: combien })
  return robot
}

describe('les tentacules finissent chaque fois autrement', () => {
  it('jamais deux fois de suite pareil, et un même enchaînement ne finit pas toujours pareil', () => {
    const fins = Array.from({ length: 9 }, (_, n) => taper(finir(n), 4, 'arme').coups.at(-1)!)
    expect(fins.slice(0, 3)).toEqual(['Pieux', 'Harpon', 'Echasses'])
    expect(fins.every((fin, n) => fin !== fins[n - 1])).toBe(true)
    expect(new Set([fins[0], fins[3], fins[6]]).size).toBe(3)
  })

  it('aucune ne casse le rythme : elle touche moins de trois quarts de seconde après l’appui, et il enchaîne aussitôt', () => {
    for (const n of [0, 1, 2]) {
      const robot = finir(n)
      taper(robot, 3, 'arme')
      robot.jeu.presser('arme')
      const debut = robot.jeu.pouvoirs.combat.frappe
      const touche = () => robot.jeu.pouvoirs.combat.frappe !== debut && robot.jeu.pouvoirs.combat.frappe.touche
      expect(robot.jusqua(touche, 2)).toBeLessThan(0.8)
      robot.jeu.presser('arme')
      const fin = robot.jeu.pouvoirs.combat.frappe
      expect(robot.jusqua(() => robot.jeu.pouvoirs.combat.frappe !== fin, 2)).toBeLessThan(0.5)
    }
  })

  it('les pieux ne le finissent pas : il s’envole, et la suite se joue là-haut', () => {
    const robot = finir(0)
    taper(robot, 4, 'arme')
    robot.jouer(0.25)
    expect([seul(robot).enLAir, seul(robot).y > 1.5]).toEqual([true, true])
    expect(taper(robot, 3, 'arme').touches).toEqual(['Air fouet', 'Air ciseaux', 'Massue'])
  })

  it('le harpon l’amène à lui sans qu’il avance, et sa ruade l’envoie au loin', () => {
    const robot = finir(1)
    taper(robot, 3, 'arme')
    robot.jeu.presser('arme')
    robot.jusqua(() => robot.jeu.pouvoirs.combat.frappe.coup.nom === 'Harpon', 1)
    const [ici, la] = [robot.corps.z, seul(robot).z]
    robot.jusqua(() => robot.jeu.pouvoirs.combat.frappe.touche, 1)
    expect(robot.corps.z).toBeCloseTo(ici, 1)
    expect(seul(robot).z).toBeLessThan(la - 1)
    robot.jouer(0.6)
    expect(seul(robot).z).toBeGreaterThan(la + 3)
  })

  it('une esquive en plein harpon le lâche', () => {
    const robot = finir(1, armer(calme([[3], [3, 4.5]]), 'tentacules'))
    taper(robot, 3, 'arme')
    robot.jeu.presser('arme')
    robot.jusqua(() => seul(robot).etat === 'tenu', 1)
    expect(seul(robot).etat).toBe('tenu')
    robot.jeu.presser('glisse')
    robot.jouer(0.1)
    expect([robot.jeu.mouvement, seul(robot).etat === 'tenu', seul(robot).vise]).toEqual(['esquive', false, false])
  })

  it('les échasses le portent au-dessus de l’autre, et il l’écrase', () => {
    const robot = finir(2)
    expect(taper(robot, 4, 'arme').touches.at(-1)).toBe('Echasses')
    expect(robot.jusqua(() => seul(robot).etat === 'écrasé', 1)).toBeLessThan(0.2)
    expect(robot.corps.z).toBeCloseTo(seul(robot).z, 0)
  })
})

describe('l’arme, la garde et l’air', () => {
  it.each([
    ['lame', ['Lame air taille', 'Lame air vrille', 'Lame plongeon']],
    ['tentacules', ['Air fouet', 'Air ciseaux', 'Massue']],
  ] as const)('%s : il l’envoie en l’air du poing, et la suite se joue là-haut avec elle, jusqu’au sol', (arme, suite) => {
    const robot = armer(calme([[2]]), arme)
    soulever(robot)
    expect(seul(robot).enLAir).toBe(true)
    expect(taper(robot, 3, 'arme').touches).toEqual(suite)
    expect(forme(robot)).toBe(arme)
    expect(robot.jusqua(() => seul(robot).etat === 'écrasé', 2)).toBeLessThan(1)
  })

  it.each(['lame', 'tentacules'] as const)('%s : couvert, l’autre arrête le coup', (arme) => {
    const robot = armer(calme([[2]]), arme)
    taper(robot, 1)
    robot.jouer(1)
    robot.reglages.adversaires.parade = 100
    expect(taper(robot, 2, 'arme').touches).toEqual([])
    expect(seul(robot).etat).toBe('couvert')
  })
})
