import { describe, expect, it } from 'vitest'
import { armer, aTerre, calme, charger, noms, seul, soulever, taper } from './combattre'
import type { Robot } from './robots'

/** Le coup lourd qui vient après tant d'autres : il le charge de tant, le lâche, et attend qu'il touche ou tombe dans le vide. */
function lourdement(robot: Robot, combien: number, charge = 1): Robot {
  apres(robot, combien)
  charger(robot, charge)
  robot.jusqua(() => robot.jeu.pouvoirs.combat.frappe.touche, 2)
  return robot
}

/** Il en a déjà donné tant avec son arme. */
function apres(robot: Robot, combien: number): Robot {
  const { enchainement, formes } = robot.jeu.pouvoirs.combat
  Object.assign(enchainement, { lourds: { normale: 0, lame: 0, tentacules: 0, [formes.arme]: combien } })
  return robot
}

/** Il les donne à la suite, chaque fois à peine chargés, et on rend leurs noms. */
function tousALaSuite(robot: Robot, combien: number): string[] {
  return Array.from({ length: combien }, () => {
    charger(robot, 0.3)
    robot.jusqua(() => robot.jeu.pouvoirs.combat.frappe.touche, 2)
    const { nom } = robot.jeu.pouvoirs.combat.frappe.coup
    robot.jeu.adversaires.mannequins.forEach((mannequin) => mannequin.revenir())
    robot.jouer(2)
    robot.corps.placer(0, 0, 0, 0)
    return nom
  })
}

describe('la touche de l’arme gardée', () => {
  it('le premier coup part dès l’appui, puis il retient le lourd jusqu’à ce qu’il lâche', () => {
    const robot = calme([[2]])
    charger(robot, 0.5)
    expect(noms(robot).filter((nom) => nom === 'coup' || nom === 'touché')).toEqual(['coup', 'touché', 'coup'])
    expect(robot.jeu.pouvoirs.combat.frappe.touche).toBe(false)
    robot.jusqua(() => robot.jeu.pouvoirs.combat.frappe.touche, 1)
    robot.jouer(0.2)
    // Pas chargé à fond : il recule loin, mais reste debout.
    expect([seul(robot).surSesPieds, seul(robot).etat]).toEqual([true, 'encaisse'])
  })

  it('chargée à fond, elle les emporte tous, même couverts', () => {
    const robot = calme([[2], [2.4, 1.4], [2.4, -1.4]])
    charger(robot, 1)
    expect(noms(robot)).toContain('chargé')
    for (const mannequin of robot.jeu.adversaires.mannequins) mannequin.seCouvrir()
    robot.jusqua(() => robot.jeu.pouvoirs.combat.frappe.touche, 1)
    robot.jouer(0.4)
    expect(aTerre(robot)).toEqual([0, 1, 2])
  })

  it('sans charger à fond, elle ouvre une garde', () => {
    const robot = calme([[2]])
    charger(robot, 0.2)
    seul(robot).seCouvrir()
    robot.jusqua(() => robot.jeu.pouvoirs.combat.frappe.touche, 1)
    expect(seul(robot).etat).toBe('ouvert')
  })

  it('il ne la retient pas pour toujours', () => {
    const robot = calme([[2]])
    robot.jeu.presser('arme')
    robot.jeu.pouvoirs.gardes.arme = true
    robot.jusqua(() => robot.jeu.pouvoirs.combat.frappe.charge > 0, 2)
    expect(robot.jusqua(() => robot.jeu.pouvoirs.combat.frappe.touche, 3)).toBeLessThan(2)
    // Le même appui n'en lance pas un second.
    robot.jouer(2)
    expect(robot.jeu.mouvement).toBe('course')
  })

  it('une esquive annule la charge', () => {
    const robot = calme([[2]])
    charger(robot, 0.3)
    robot.jeu.pouvoirs.gardes.arme = true
    robot.jeu.presser('glisse')
    robot.jouer(0.1)
    expect([robot.jeu.mouvement, seul(robot).vise]).toEqual(['esquive', false])
  })
})

describe('les coups lourds de la lame', () => {
  const [GUILLOTINE, CROISSANT, GEYSER] = [0, 1, 2]

  it('jamais deux fois de suite le même', () => {
    const robot = calme([[2]])
    expect(tousALaSuite(robot, 4)).toEqual(['Lame guillotine', 'Lame croissant', 'Lame geyser', 'Lame guillotine'])
  })

  it('même lâché tout de suite, il se ramasse d’abord', () => {
    const robot = calme([[2]])
    charger(robot, 0.01)
    expect(robot.jusqua(() => !robot.jeu.pouvoirs.combat.frappe.retenu, 1)).toBeGreaterThan(0.12)
    expect(robot.jeu.pouvoirs.combat.frappe.touche).toBe(false)
  })

  it('tant qu’il le retient, il reste sur place et peut encore changer de cible', () => {
    const robot = calme([[2], [0, 3]])
    charger(robot, 0.4)
    robot.jeu.pouvoirs.gardes.arme = true
    const { x, z } = robot.corps
    Object.assign(robot.jeu.ordres, { x: 1, z: 0, force: 1 })
    robot.jouer(0.3)
    expect(Math.hypot(robot.corps.x - x, robot.corps.z - z)).toBeLessThan(0.3)
    expect(robot.jeu.adversaires.mannequins.map(({ vise }) => vise)).toEqual([false, true])
    expect(robot.corps.cap).toBeGreaterThan(1)
  })

  it('le croissant file tout droit, traverse tous ceux qui sont devant lui, et laisse les autres', () => {
    const robot = lourdement(calme([[2], [7], [12, 1], [9, 5]]), CROISSANT)
    robot.jouer(0.6)
    expect(robot.jeu.adversaires.mannequins.map(({ etat }) => etat === 'tranché')).toEqual([true, true, true, false])
    robot.jouer(1)
    expect(aTerre(robot)).toEqual([0, 1, 2])
    expect(robot.jeu.pouvoirs.combat.ondes.enRoute).toEqual([])
  })

  it('il s’arrête au premier mur', () => {
    const robot = lourdement(calme([[2], [9]], { forme: 'boite', x: 0, y: 0, z: 6, largeur: 8, hauteur: 4, profondeur: 1, matiere: 'mur' }), CROISSANT)
    robot.jouer(0.6)
    const arret = robot.relever().find((vu) => vu.nom === 'onde arrêtée')
    expect(arret).toMatchObject({ nz: -1 })
    expect(arret && 'z' in arret && arret.z).toBeCloseTo(5.5, 1)
    expect(robot.jeu.adversaires.mannequins[1]!.etat).not.toBe('tranché')
  })

  it('lâché tôt, il ouvre la garde de ceux qu’il atteint. Chargé à fond, rien ne l’arrête', () => {
    for (const [charge, etat] of [[0.3, 'ouvert'], [1, 'tranché']] as const) {
      const robot = calme([[2], [7]])
      apres(robot, CROISSANT)
      charger(robot, charge)
      const loin = robot.jeu.adversaires.mannequins[1]!
      loin.seCouvrir()
      robot.jusqua(() => loin.etat !== 'couvert', 2)
      expect(loin.etat).toBe(etat)
    }
  })

  it('le geyser soulève toute la rangée, et la suite se joue là-haut', () => {
    const robot = lourdement(calme([[2], [5], [8]]), GEYSER)
    robot.jouer(0.45)
    expect(robot.jeu.adversaires.mannequins.every(({ enLAir, y }) => enLAir && y > 1)).toBe(true)
    robot.relever()
    expect(taper(robot, 1, 'arme').touches).toEqual(['Lame air taille'])
  })

  it('le geyser suit le sol et ne passe pas le bord d’un toit', () => {
    const robot = calme([[2], [6]], { forme: 'boite', x: 0, y: 0, z: 0, largeur: 8, hauteur: 5, profondeur: 8, matiere: 'beton' })
    robot.corps.placer(0, 5, 0, 0)
    seul(robot).y = 5
    lourdement(robot, GEYSER)
    robot.jouer(0.6)
    expect(robot.jeu.adversaires.mannequins.map(({ surSesPieds }) => surSesPieds)).toEqual([false, true])
    expect(robot.jeu.pouvoirs.combat.ondes.enRoute).toEqual([])
  })

  it('de loin, il ne fonce pas : c’est l’encre qui fait le chemin', () => {
    for (const [loin, combien, nom] of [[10, GUILLOTINE, 'Lame croissant'], [10, GEYSER, 'Lame croissant'], [7.8, GEYSER, 'Lame geyser']] as const) {
      const robot = calme([[loin, 0.5]])
      robot.jeu.pouvoirs.reglages.combat.portee = 5
      lourdement(robot, combien)
      expect(robot.jeu.pouvoirs.combat.frappe.coup.nom).toBe(nom)
      expect(robot.corps.z).toBeLessThan(2.5)
      robot.jouer(0.6)
      expect(seul(robot).surSesPieds && seul(robot).etat !== 'tranché').toBe(false)
    }
  })

  it('repartir au départ efface l’onde en route', () => {
    const robot = lourdement(calme([[2], [12]]), CROISSANT)
    robot.jouer(0.1)
    expect(robot.jeu.pouvoirs.combat.ondes.enRoute).toHaveLength(1)
    robot.jeu.revenir()
    expect(robot.jeu.pouvoirs.combat.ondes.enRoute).toEqual([])
  })
})

describe('les coups lourds des tentacules', () => {
  const [PAUME, CYCLONE, FRONDE, ATTRAPE] = [0, 1, 2, 3]
  const auxTentacules = (...places: Parameters<typeof calme>) => armer(calme(...places), 'tentacules')
  /** Où est chacun autour de lui : devant, à sa gauche, et sa hauteur. */
  const places = ({ jeu }: Robot) => jeu.adversaires.mannequins.map(({ x, y, z }) => ({ devant: z, gauche: x, y }))

  it('chacun son tour, et le cyclone seulement quand ils sont plusieurs autour de lui', () => {
    expect(tousALaSuite(auxTentacules([[3]]), 4)).toEqual(['Paume', 'Fronde', 'Attrape', 'Paume'])
    expect(tousALaSuite(auxTentacules([[3], [0, 3], [-3]]), 5)).toEqual(['Paume', 'Cyclone', 'Fronde', 'Attrape', 'Paume'])
  })

  it('sans personne, il n’attrape rien et ne s’élance pas', () => {
    expect(new Set(tousALaSuite(auxTentacules([[60]]), 4))).toEqual(new Set(['Paume', 'Cyclone']))
  })

  it('la main géante écrase ceux qui sont dessous, et laisse les autres', () => {
    const robot = lourdement(auxTentacules([[3.2], [4.6, 1.4], [3.4, -2], [-2]]), PAUME)
    robot.jouer(0.4)
    expect(robot.jeu.adversaires.mannequins.map(({ etat }) => etat)).toEqual(['écrasé', 'écrasé', 'écrasé', 'garde'])
    // Il l'abat à distance : il n'a pas foncé dessus.
    expect(robot.corps.z).toBeLessThan(1)
  })

  it('dans le vide, elle s’abat sur le sol', () => {
    const robot = lourdement(auxTentacules([[60]]), PAUME)
    expect(noms(robot)).toContain('sol fendu')
  })

  it('la fronde recule tant qu’il la tend, puis va le chercher très loin et l’envoie voler', () => {
    const robot = apres(auxTentacules([[12]]), FRONDE)
    charger(robot, 0.05)
    const depart = robot.corps.z
    robot.jeu.pouvoirs.gardes.arme = true
    robot.jusqua(() => robot.jeu.pouvoirs.combat.frappe.charge >= 1, 2)
    expect(robot.corps.z).toBeLessThan(depart - 1.4)
    robot.jeu.pouvoirs.gardes.arme = false
    robot.jusqua(() => robot.jeu.pouvoirs.combat.frappe.touche, 1.5)
    expect(robot.corps.z).toBeGreaterThan(10)
    robot.jouer(0.6)
    expect(seul(robot).z).toBeGreaterThan(17)
    // Il repart en arrière.
    expect(robot.corps.z).toBeLessThan(11)
  })

  it('il ne recule pas dans le vide', () => {
    const robot = auxTentacules([[-1.4]], { forme: 'boite', x: 0, y: 0, z: 0, largeur: 8, hauteur: 5, profondeur: 10, matiere: 'beton' })
    robot.corps.placer(0, 5, -4.6, 0)
    seul(robot).y = 5
    apres(robot, FRONDE)
    charger(robot, 1)
    expect([robot.corps.auSol, robot.corps.y]).toEqual([true, 5])
    expect(robot.corps.z).toBeLessThan(-4.2)
  })

  it('touche gardée, il bat au sol celui qu’il tient, à droite puis à gauche, et renverse ses voisins', () => {
    const robot = apres(auxTentacules([[3], [0.5, -2.9], [0.5, 2.9]]), ATTRAPE)
    const { jeu } = robot
    jeu.presser('arme')
    jeu.pouvoirs.gardes.arme = true
    const chocs: ReturnType<typeof places>[number][] = []
    robot.jusqua(() => {
      // Ses voisins s'écrasent aussi : on ne garde que ses chocs à lui.
      if (robot.relever().some((vu) => vu.nom === 'mannequin écrasé' && vu.x === seul(robot).x) && jeu.pouvoirs.combat.prise) chocs.push(places(robot)[0]!)
      return chocs.length === 2
    }, 4)
    expect(jeu.mouvement).toBe('écrasement')
    expect(chocs.map(({ gauche }) => Math.sign(gauche))).toEqual([-1, 1])
    // Couché de tout son long, il garde l'épaisseur d'un corps au-dessus du sol.
    for (const { gauche, y } of chocs) expect([Math.abs(gauche) > 2, y < 0.2]).toEqual([true, true])
    expect(aTerre(robot)).toEqual([0, 1, 2])
    jeu.pouvoirs.gardes.arme = false
    robot.jusqua(() => jeu.pouvoirs.combat.prise === null, 1.5)
    // Il finit devant lui.
    expect(places(robot)[0]!.devant).toBeGreaterThan(2)
  })

  it('une fois lâché, il ne le reprend pas', () => {
    const robot = apres(auxTentacules([[3]]), ATTRAPE)
    charger(robot, 0.05)
    robot.jouer(0.1)
    robot.jeu.pouvoirs.gardes.arme = true
    robot.jusqua(() => robot.jeu.pouvoirs.combat.prise === null, 1)
    expect(robot.jeu.pouvoirs.combat.frappe.charge).toBeLessThan(0.1)
  })

  it('il passe au-dessus de lui avant de s’écraser, même lâché tout de suite', () => {
    const robot = apres(auxTentacules([[3], [5.4]]), ATTRAPE)
    robot.jeu.presser('arme')
    robot.jeu.pouvoirs.gardes.arme = true
    robot.jusqua(() => robot.jeu.mouvement === 'écrasement', 1)
    robot.jeu.pouvoirs.gardes.arme = false
    let haut = 0
    robot.jusqua(() => {
      haut = Math.max(haut, seul(robot).y)
      return seul(robot).etat === 'écrasé'
    }, 2)
    expect(haut).toBeGreaterThan(1.8)
    expect(seul(robot).y).toBeCloseTo(0, 1)
    // L'onde a emporté celui qui était à côté.
    expect(aTerre(robot)).toEqual([0, 1])
    robot.jusqua(() => robot.jeu.mouvement === 'course', 2)
  })

  it('ils attrapent même celui qui se couvre', () => {
    const robot = apres(auxTentacules([[3]]), ATTRAPE)
    const { jeu } = robot
    jeu.presser('arme')
    jeu.pouvoirs.gardes.arme = true
    robot.jusqua(() => jeu.pouvoirs.combat.frappe.touche, 1)
    seul(robot).seCouvrir()
    robot.jusqua(() => jeu.pouvoirs.combat.frappe.charge >= 0.25, 3)
    expect([jeu.mouvement, seul(robot).etat]).toEqual(['écrasement', 'tenu'])
    expect(seul(robot).y).toBeGreaterThan(1.8)
  })

  it('un mur arrête celui qu’il bat, il ne passe pas au travers', () => {
    const robot = apres(auxTentacules([[3]], { forme: 'boite', x: -3, y: 0, z: 0, largeur: 2, hauteur: 6, profondeur: 12, matiere: 'mur' }), ATTRAPE)
    robot.jeu.presser('arme')
    robot.jeu.pouvoirs.gardes.arme = true
    let loin = 0
    robot.jusqua(() => {
      if (robot.jeu.pouvoirs.combat.prise) loin = Math.min(loin, seul(robot).x)
      return robot.jeu.pouvoirs.combat.frappe.charge >= 0.7
    }, 4)
    expect(loin).toBeLessThan(-1)
    expect(loin).toBeGreaterThan(-2)
  })

  it('chargé à fond, le cyclone les soulève tous, puis les jette loin de lui', () => {
    const robot = lourdement(auxTentacules([[2.6], [0, 3], [0, -3], [-3]]), CYCLONE)
    robot.jouer(0.3)
    expect(places(robot).every(({ y }) => y > 0.8)).toBe(true)
    const avant = places(robot).map(({ devant, gauche }) => Math.hypot(devant - robot.corps.z, gauche - robot.corps.x))
    robot.jouer(0.9)
    places(robot).forEach(({ devant, gauche }, n) => expect(Math.hypot(devant - robot.corps.z, gauche - robot.corps.x)).toBeGreaterThan(avant[n]! + 3))
  })
})

describe('la touche rapide gardée', () => {
  it('l’envoie en l’air d’un poing, puis d’un pied, chacun son tour', () => {
    const robot = calme([[2]])
    const coups = [0, 1, 2].map(() => {
      soulever(robot)
      robot.jouer(0.4)
      expect(seul(robot).enLAir).toBe(true)
      const { nom } = robot.jeu.pouvoirs.combat.frappe.coup
      robot.jouer(3)
      seul(robot).revenir()
      robot.corps.placer(0, 0, 0, 0)
      return nom
    })
    expect(coups).toEqual(['Uppercut', 'Soleil', 'Uppercut'])
  })
})
