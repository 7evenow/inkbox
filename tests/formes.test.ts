import { describe, expect, it } from 'vitest'
import type { Arme, Forme } from '../src/simulation/combat/formes'
import { calme, noms, seul, soulever, taper } from './combattre'
import type { Robot } from './robots'

/** Il a cette arme, rentrée, et on oublie ce qui est arrivé avant. */
function armer(robot: Robot, arme: Arme): Robot {
  robot.jeu.combat.formes.arme = arme
  robot.jeu.relever()
  return robot
}

const forme = ({ jeu }: Robot): Forme => jeu.combat.formes.actuelle
/** Ceux qui ne sont plus debout, par leur numéro. */
const aTerre = ({ jeu }: Robot): number[] => jeu.combat.mannequins.flatMap(({ surSesPieds }, n) => (surSesPieds ? [] : [n]))

/** Garde la touche de l'arme, jusqu'à ce que son coup lourd soit chargé de tant, puis la lâche. */
function charger(robot: Robot, charge: number): void {
  const { jeu, jeu: { combat: { frappe: avant } } } = robot
  jeu.demanderFrappe('arme')
  jeu.ordres.armeGardee = true
  expect(robot.jusqua(() => jeu.combat.frappe !== avant && jeu.combat.frappe.charge >= charge, 2.5)).toBeLessThan(2.5)
  jeu.ordres.armeGardee = false
}

describe('son arme', () => {
  it('sort pour frapper sans rien coûter, puis rentre quand il ne s’en sert plus', () => {
    const robot = calme([[2]])
    const pleines = robot.jeu.encre.gouttes
    taper(robot, 1, 'arme')
    expect([forme(robot), robot.jeu.encre.gouttes]).toEqual(['lame', pleines])
    expect(robot.jusqua(() => forme(robot) === 'normale', 10)).toBeCloseTo(robot.reglages.formes.duree, 0)
  })

  it('un coup rapide la fait rentrer aussitôt', () => {
    const robot = calme([[2]])
    taper(robot, 1, 'arme')
    expect(taper(robot, 1).coups).not.toContain('Lame revers')
    expect(forme(robot)).toBe('normale')
  })

  it('en changer la montre tout de suite, ou à la fin du coup en cours', () => {
    const robot = calme([[2]])
    robot.jeu.changerDArme()
    robot.jouer(0.05)
    expect(forme(robot)).toBe('tentacules')
    robot.jeu.demanderFrappe('arme')
    robot.jusqua(() => robot.jeu.mouvement === 'coup', 0.2)
    robot.jeu.changerDArme()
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
    robot.jeu.changerDArme()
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
    const places = robot.jeu.combat.mannequins.map(({ z }) => z)
    taper(robot, 1, 'arme')
    robot.jouer(0.2)
    expect(robot.jeu.combat.mannequins.map(({ z }, n) => Math.abs(z - places[n]!) > 0.1)).toEqual([true, true, false])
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
    for (let i = 0; i < combien; i++) robot.jeu.combat.enchainement.recommencer()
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
      rangs.push(...robot.jeu.relever().flatMap((evenement) => (evenement.nom === 'touché' ? [evenement.rang] : [])))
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
    robot.jeu.relever()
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
    const [traverse, suivant] = robot.jeu.combat.mannequins
    suivant!.z = robot.corps.z + 3
    robot.jeu.demanderFrappe('arme')
    robot.jusqua(() => robot.jeu.combat.frappe.cible === suivant, 0.4)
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
    robot.jeu.demanderFrappe('arme')
    expect(robot.jusqua(() => robot.jeu.combat.frappe.touche, 1)).toBeLessThan(0.2)
  })

  it('la rafale touche cinq fois, sans qu’il se remette, et le dernier coup l’envoie', () => {
    const robot = armer(calme([[3]]), 'tentacules')
    robot.jeu.combat.enchainement.recommencer()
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
    expect(robot.jeu.combat.mannequins.every(({ z }) => z > 3.1)).toBe(true)
  })

  it('entouré, un enchaînement sur deux, des pieux sortent tout autour de lui et les envoient tous en l’air', () => {
    const robot = finir(1, armer(calme([[2.5], [2.5, 1.5], [-2.5]]), 'tentacules'))
    expect(taper(robot, 4, 'arme').coups.at(-1)).toBe('Couronne')
    robot.jouer(0.3)
    expect(robot.jeu.combat.mannequins.every(({ y }) => y > 1.5)).toBe(true)
  })

  it('touche gardée, ils l’attrapent, le montent plus haut que lui et l’écrasent', () => {
    const robot = armer(calme([[3]]), 'tentacules')
    robot.jeu.demanderFrappe('arme')
    robot.jeu.ordres.armeGardee = true
    robot.jusqua(() => robot.jeu.mouvement === 'écrasement', 1)
    robot.jeu.ordres.armeGardee = false
    let haut = 0
    robot.jusqua(() => {
      haut = Math.max(haut, seul(robot).y)
      return seul(robot).etat === 'écrasé'
    }, 2)
    expect(haut).toBeGreaterThan(1.8)
    expect(seul(robot).y).toBeCloseTo(0, 1)
    robot.jusqua(() => robot.jeu.mouvement === 'course', 2)
  })

  it('l’onde emporte celui qui était à côté', () => {
    const robot = armer(calme([[3], [5.4]]), 'tentacules')
    robot.jeu.demanderFrappe('arme')
    robot.jeu.ordres.armeGardee = true
    robot.jusqua(() => robot.jeu.mouvement === 'écrasement', 1)
    robot.jeu.ordres.armeGardee = false
    robot.jusqua(() => robot.jeu.combat.prise === null, 2)
    expect(aTerre(robot)).toEqual([0, 1])
  })
})

/** Celle de ses fins qui vient après tant d'autres. */
function finir(combien: number, robot = armer(calme([[3]]), 'tentacules')): Robot {
  Object.assign(robot.jeu.combat.enchainement, { fin: combien })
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
      robot.jeu.demanderFrappe('arme')
      const debut = robot.jeu.combat.frappe
      const touche = () => robot.jeu.combat.frappe !== debut && robot.jeu.combat.frappe.touche
      expect(robot.jusqua(touche, 2)).toBeLessThan(0.8)
      robot.jeu.demanderFrappe('arme')
      const fin = robot.jeu.combat.frappe
      expect(robot.jusqua(() => robot.jeu.combat.frappe !== fin, 2)).toBeLessThan(0.5)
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
    robot.jeu.demanderFrappe('arme')
    robot.jusqua(() => robot.jeu.combat.frappe.coup.nom === 'Harpon', 1)
    const [ici, la] = [robot.corps.z, seul(robot).z]
    robot.jusqua(() => robot.jeu.combat.frappe.touche, 1)
    expect(robot.corps.z).toBeCloseTo(ici, 1)
    expect(seul(robot).z).toBeLessThan(la - 1)
    robot.jouer(0.6)
    expect(seul(robot).z).toBeGreaterThan(la + 3)
  })

  it('une esquive en plein harpon le lâche', () => {
    const robot = finir(1, armer(calme([[3], [3, 4.5]]), 'tentacules'))
    taper(robot, 3, 'arme')
    robot.jeu.demanderFrappe('arme')
    robot.jusqua(() => seul(robot).etat === 'tenu', 1)
    expect(seul(robot).etat).toBe('tenu')
    robot.jeu.demanderGlisse()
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

describe('la touche de l’arme gardée', () => {
  it('le premier coup part dès l’appui, puis il retient le lourd jusqu’à ce qu’il lâche', () => {
    const robot = calme([[2]])
    charger(robot, 0.5)
    expect(noms(robot).filter((nom) => nom === 'coup' || nom === 'touché')).toEqual(['coup', 'touché', 'coup'])
    expect(robot.jeu.combat.frappe.touche).toBe(false)
    robot.jusqua(() => robot.jeu.combat.frappe.touche, 1)
    robot.jouer(0.2)
    // Pas chargé à fond : il recule loin, mais reste debout.
    expect([seul(robot).surSesPieds, seul(robot).etat]).toEqual([true, 'encaisse'])
  })

  it('chargée à fond, elle les emporte tous, même couverts', () => {
    const robot = calme([[2], [2.4, 1.4], [2.4, -1.4]])
    charger(robot, 1)
    expect(noms(robot)).toContain('chargé')
    for (const mannequin of robot.jeu.combat.mannequins) mannequin.seCouvrir()
    robot.jusqua(() => robot.jeu.combat.frappe.touche, 1)
    robot.jouer(0.4)
    expect(aTerre(robot)).toEqual([0, 1, 2])
  })

  it('sans charger à fond, elle ouvre une garde', () => {
    const robot = calme([[2]])
    charger(robot, 0.2)
    seul(robot).seCouvrir()
    robot.jusqua(() => robot.jeu.combat.frappe.touche, 1)
    expect(seul(robot).etat).toBe('ouvert')
  })

  it('il ne la retient pas pour toujours', () => {
    const robot = calme([[2]])
    robot.jeu.demanderFrappe('arme')
    robot.jeu.ordres.armeGardee = true
    robot.jusqua(() => robot.jeu.combat.frappe.charge > 0, 2)
    expect(robot.jusqua(() => robot.jeu.combat.frappe.touche, 3)).toBeLessThan(2)
    // Le même appui n'en lance pas un second.
    robot.jouer(2)
    expect(robot.jeu.mouvement).toBe('course')
  })

  it('une esquive annule la charge', () => {
    const robot = calme([[2]])
    charger(robot, 0.3)
    robot.jeu.ordres.armeGardee = true
    robot.jeu.demanderGlisse()
    robot.jouer(0.1)
    expect([robot.jeu.mouvement, seul(robot).vise]).toEqual(['esquive', false])
  })

  it('les tentacules attrapent même celui qui se couvre, et le tiennent en l’air', () => {
    const robot = armer(calme([[3], [6.4]]), 'tentacules')
    const { jeu } = robot
    jeu.demanderFrappe('arme')
    jeu.ordres.armeGardee = true
    robot.jusqua(() => jeu.combat.frappe.touche, 1)
    seul(robot).seCouvrir()
    robot.jusqua(() => jeu.combat.frappe.charge >= 1, 3)
    expect(jeu.mouvement).toBe('écrasement')
    expect(seul(robot).y).toBeGreaterThan(1.8)
    jeu.ordres.armeGardee = false
    robot.jusqua(() => jeu.combat.prise === null, 1)
    // Chargé, le choc porte plus loin.
    expect(aTerre(robot)).toEqual([0, 1])
  })
})

/** Le coup lourd de la lame qui vient après tant d'autres : il le charge de tant, le lâche, et attend qu'il touche ou tombe dans le vide. */
function lourdement(robot: Robot, combien: number, charge = 1): Robot {
  Object.assign(robot.jeu.combat.enchainement, { lourd: combien })
  charger(robot, charge)
  robot.jusqua(() => robot.jeu.combat.frappe.touche, 2)
  return robot
}

describe('les coups lourds de la lame', () => {
  const [GUILLOTINE, CROISSANT, GEYSER] = [0, 1, 2]

  it('jamais deux fois de suite le même', () => {
    const robot = calme([[2]])
    const coups = [0, 1, 2, 3].map(() => {
      charger(robot, 0.3)
      robot.jusqua(() => robot.jeu.combat.frappe.touche, 2)
      const { nom } = robot.jeu.combat.frappe.coup
      robot.jouer(4)
      return nom
    })
    expect(coups).toEqual(['Lame guillotine', 'Lame croissant', 'Lame geyser', 'Lame guillotine'])
  })

  it('même lâché tout de suite, il se ramasse d’abord', () => {
    const robot = calme([[2]])
    charger(robot, 0.01)
    expect(robot.jusqua(() => !robot.jeu.combat.frappe.retenu, 1)).toBeGreaterThan(0.12)
    expect(robot.jeu.combat.frappe.touche).toBe(false)
  })

  it('tant qu’il le retient, il reste sur place et peut encore changer de cible', () => {
    const robot = calme([[2], [0, 3]])
    charger(robot, 0.4)
    robot.jeu.ordres.armeGardee = true
    const { x, z } = robot.corps
    Object.assign(robot.jeu.ordres, { x: 1, z: 0, force: 1 })
    robot.jouer(0.3)
    expect(Math.hypot(robot.corps.x - x, robot.corps.z - z)).toBeLessThan(0.3)
    expect(robot.jeu.combat.mannequins.map(({ vise }) => vise)).toEqual([false, true])
    expect(robot.corps.cap).toBeGreaterThan(1)
  })

  it('le croissant file tout droit, traverse tous ceux qui sont devant lui, et laisse les autres', () => {
    const robot = lourdement(calme([[2], [7], [12, 1], [9, 5]]), CROISSANT)
    robot.jouer(0.6)
    expect(robot.jeu.combat.mannequins.map(({ etat }) => etat === 'tranché')).toEqual([true, true, true, false])
    robot.jouer(1)
    expect(aTerre(robot)).toEqual([0, 1, 2])
    expect(robot.jeu.combat.ondes.enRoute).toEqual([])
  })

  it('il s’arrête au premier mur', () => {
    const robot = lourdement(calme([[2], [9]], { forme: 'boite', x: 0, y: 0, z: 6, largeur: 8, hauteur: 4, profondeur: 1, matiere: 'mur' }), CROISSANT)
    robot.jouer(0.6)
    const arret = robot.jeu.relever().find((vu) => vu.nom === 'onde arrêtée')
    expect(arret).toMatchObject({ nz: -1 })
    expect(arret && 'z' in arret && arret.z).toBeCloseTo(5.5, 1)
    expect(robot.jeu.combat.mannequins[1]!.etat).not.toBe('tranché')
  })

  it('lâché tôt, il ouvre la garde de ceux qu’il atteint. Chargé à fond, rien ne l’arrête', () => {
    for (const [charge, etat] of [[0.3, 'ouvert'], [1, 'tranché']] as const) {
      const robot = calme([[2], [7]])
      Object.assign(robot.jeu.combat.enchainement, { lourd: CROISSANT })
      charger(robot, charge)
      const loin = robot.jeu.combat.mannequins[1]!
      loin.seCouvrir()
      robot.jusqua(() => loin.etat !== 'couvert', 2)
      expect(loin.etat).toBe(etat)
    }
  })

  it('le geyser soulève toute la rangée, et la suite se joue là-haut', () => {
    const robot = lourdement(calme([[2], [5], [8]]), GEYSER)
    robot.jouer(0.45)
    expect(robot.jeu.combat.mannequins.every(({ enLAir, y }) => enLAir && y > 1)).toBe(true)
    robot.jeu.relever()
    expect(taper(robot, 1, 'arme').touches).toEqual(['Lame air taille'])
  })

  it('le geyser suit le sol et ne passe pas le bord d’un toit', () => {
    const robot = calme([[2], [6]], { forme: 'boite', x: 0, y: 0, z: 0, largeur: 8, hauteur: 5, profondeur: 8, matiere: 'beton' })
    robot.corps.placer(0, 5, 0, 0)
    seul(robot).y = 5
    lourdement(robot, GEYSER)
    robot.jouer(0.6)
    expect(robot.jeu.combat.mannequins.map(({ surSesPieds }) => surSesPieds)).toEqual([false, true])
    expect(robot.jeu.combat.ondes.enRoute).toEqual([])
  })

  it('de loin, il ne fonce pas : c’est l’encre qui fait le chemin', () => {
    for (const [loin, combien, nom] of [[10, GUILLOTINE, 'Lame croissant'], [10, GEYSER, 'Lame croissant'], [7.8, GEYSER, 'Lame geyser']] as const) {
      const robot = calme([[loin, 0.5]])
      robot.reglages.combat.portee = 5
      lourdement(robot, combien)
      expect(robot.jeu.combat.frappe.coup.nom).toBe(nom)
      expect(robot.corps.z).toBeLessThan(2.5)
      robot.jouer(0.6)
      expect(seul(robot).surSesPieds && seul(robot).etat !== 'tranché').toBe(false)
    }
  })

  it('repartir au départ efface l’onde en route', () => {
    const robot = lourdement(calme([[2], [12]]), CROISSANT)
    robot.jouer(0.1)
    expect(robot.jeu.combat.ondes.enRoute).toHaveLength(1)
    robot.jeu.revenir()
    expect(robot.jeu.combat.ondes.enRoute).toEqual([])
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
    robot.reglages.combat.parade = 100
    expect(taper(robot, 2, 'arme').touches).toEqual([])
    expect(seul(robot).etat).toBe('couvert')
  })
})
