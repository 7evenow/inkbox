import { describe, expect, it } from 'vitest'
import { EN_LAIR, FINS, SUITES } from '../../src/persos/premier/simulation/combat/coups'
import { PARFAITE, TRAVERSE } from '../../src/persos/premier/simulation/combat/esquive'
import type { Element } from '../../src/ville/elements'
import { salleEssai } from '../../src/ville/salle-essai'
import { calme, face, noms, rythme, seul, soulever, taper } from './combattre'
import { Robot } from './robots'

describe('le combat', () => {
  it('file vers le mannequin et enchaîne quatre coups, puis le finit d’un salto', () => {
    const robot = face([[3]])
    const { coups, touches } = taper(robot, 5)
    expect(coups).toEqual(['Gauche', 'Direct', 'Crochet', 'Genou', 'Salto marteau'])
    expect(touches).toEqual(coups)
    expect(robot.jusqua(() => seul(robot).etat === 'écrasé', 2)).toBeLessThan(0.1)
  })

  it('l’atteint vite, même de loin, et s’arrête à portée de poing', () => {
    const robot = face([[6.5]])
    robot.jeu.presser('frappe')
    expect(robot.jusqua(() => robot.jeu.pouvoirs.combat.frappe.touche && robot.jeu.mouvement === 'coup', 1)).toBeLessThan(0.3)
    expect(robot.jeu.pouvoirs.combat.frappe.coup.nom).toBe('Genou saute')
    expect(seul(robot).z - robot.corps.z).toBeCloseTo(0.83, 1)
  })

  it('tombé juste sous le bord où est l’autre, il passe par-dessus, jamais à travers', () => {
    const toit: Element = { forme: 'boite', x: 0, y: 0, z: 6, largeur: 8, hauteur: 3, profondeur: 8, matiere: 'mur' }
    const robot = calme([[5]], toit)
    const { jeu, corps } = robot
    seul(robot).y = 3
    corps.placer(0, 2.72, 0.5, 0)
    corps.quitterLeSol()
    jeu.presser('frappe')
    robot.jusqua(() => {
      if (corps.z > 2.1) expect(corps.y).toBeGreaterThan(2.99)
      return jeu.mouvement === 'coup' && jeu.pouvoirs.combat.frappe.touche
    }, 1)
    expect(corps.z).toBeGreaterThan(3)
  })

  it('quand il a attendu, il recommence avec une autre suite', () => {
    const robot = calme([[2]])
    expect(taper(robot, 3).coups).toEqual(['Gauche', 'Direct', 'Crochet'])
    robot.jouer(1.5)
    expect(taper(robot, 3).coups).toEqual(['Gauche', 'Direct', 'Revers'])
  })

  it('six enchaînements avant de revoir le même, et pas un temps mort', () => {
    const vus = [0, 1, 2, 3, 4, 5].map((combien) => {
      const robot = calme([[2]])
      for (let i = 0; i < combien; i++) robot.jeu.pouvoirs.combat.enchainement.recommencer()
      const vu = taper(robot, combien === 2 || combien > 3 ? 3 : 4).touches
      return [...new Set(vu)].join(' ')
    })
    expect(vus).toEqual([
      'Gauche Direct Crochet Genou',
      'Gauche Direct Revers Haut',
      'Direct Foie Rafale',
      'Gauche Direct Crochet Talon',
      'Direct Revers Pied',
      'Gauche Direct Roue',
    ])
  })

  it('le premier coup part tout de suite, et aucun enchaînement ne ralentit', () => {
    for (const [combien, suite] of SUITES.entries()) {
      const robot = calme([[2]])
      for (let i = 0; i < combien; i++) robot.jeu.pouvoirs.combat.enchainement.recommencer()
      const [premier, ...suivants] = rythme(robot, [...suite, FINS[0]!])
      const fin = suivants.pop()
      expect(premier).toBeLessThan(0.15)
      expect(Math.max(...suivants), suite.map(({ nom }) => nom).join(' ')).toBeLessThan(0.41)
      expect(fin).toBeLessThan(0.55)
    }
  })

  it('en l’air, il frappe au même rythme qu’au sol', () => {
    for (const [n, suite] of EN_LAIR.entries()) {
      const robot = calme([[2]])
      Object.assign(robot.jeu.pouvoirs.combat.enchainement, { envol: n - 1 })
      soulever(robot)
      const [premier, ...suivants] = rythme(robot, suite)
      expect(premier).toBeLessThan(0.45)
      expect(Math.max(...suivants), suite.map(({ nom }) => nom).join(' ')).toBeLessThan(0.39)
    }
  })

  it('la rafale : cinq coups de poing sans qu’il se remette, et un dernier qui l’envoie', () => {
    const robot = calme([[2]])
    for (let i = 0; i < 2; i++) robot.jeu.pouvoirs.combat.enchainement.recommencer()
    expect(taper(robot, 3).touches.at(-1)).toBe('Rafale')
    const [etats, ou] = [new Set<string>(), seul(robot).z]
    let encore = 0
    robot.jusqua(() => {
      etats.add(seul(robot).etat)
      encore += noms(robot).filter((nom) => nom === 'touché').length
      return robot.jeu.mouvement !== 'coup'
    }, 2)
    expect([encore, [...etats]]).toEqual([5, ['encaisse']])
    expect(seul(robot).z).toBeGreaterThan(ou + 0.6)
  })

  it('varie les fins', () => {
    const robot = calme([[2]])
    // Le troisième enchaînement n'a que trois coups, dont une rafale.
    const fins = [5, 5, 4, 5].map((appuis) => {
      const { coups } = taper(robot, appuis)
      robot.jusqua(() => seul(robot).etat === 'défait', 3)
      robot.jusqua(() => seul(robot).etat === 'garde', 5)
      robot.corps.placer(0, 0, 0, 0)
      return coups.at(-1)
    })
    expect(fins).toEqual(['Salto marteau', 'Retourne', 'Boulet', 'Appui'])
  })

  it('écrasé sur place, l’autre y reste ; envoyé au loin, il roule', () => {
    const robot = calme([[2]])
    const fins = [1, 2].map(() => {
      taper(robot, 5)
      robot.jusqua(() => seul(robot).etat === 'écrasé', 3)
      const { z, roule } = seul(robot)
      robot.jusqua(() => seul(robot).etat === 'défait', 3)
      const glisse = seul(robot).z - z
      robot.jusqua(() => seul(robot).etat === 'garde', 5)
      robot.corps.placer(0, 0, 0, 0)
      return [roule, glisse > 1]
    })
    expect(fins).toEqual([[false, false], [true, true]])
  })

  it('frappe du coude celui qui est dans son dos', () => {
    const robot = calme([[2], [-1.6]])
    robot.jeu.diriger(0, -1)
    robot.jeu.presser('frappe')
    robot.pas()
    expect(robot.jeu.pouvoirs.combat.frappe.coup.nom).toBe('Coude')
    expect(robot.jeu.pouvoirs.combat.frappe.cible).toBe(robot.jeu.adversaires.mannequins[1])
    robot.jeu.diriger(0, 0)
    robot.jusqua(() => robot.jeu.adversaires.mannequins[1]!.etat === 'encaisse', 1)
  })

  it('entouré, il finit par un balayage qui les fait tous tomber', () => {
    const robot = calme([[2], [2.4, 1.3]])
    expect(taper(robot, 5).touches.at(-1)).toBe('Balayage')
    expect(robot.jeu.adversaires.mannequins.map(({ etat }) => etat)).toEqual(['fauché', 'fauché'])
    robot.jusqua(() => robot.jeu.adversaires.mannequins.every(({ etat }) => etat === 'écrasé'), 1)
  })

  it('entouré, une fois sur deux, il tourne sur les mains : ils volent tous', () => {
    const robot = calme([[2], [2.4, 1.3]])
    Object.assign(robot.jeu.pouvoirs.combat.enchainement, { fin: 1 })
    expect(taper(robot, 5).touches.at(-1)).toBe('Tornade')
    robot.jouer(0.15)
    expect(robot.jeu.adversaires.mannequins.map(({ etat, enLAir }) => [etat, enLAir])).toEqual([['projeté', true], ['projeté', true]])
  })

  it('un mur derrière l’autre : il l’y pousse, et l’autre glisse jusqu’au sol', () => {
    const mur: Element = { forme: 'boite', x: 0, y: 0, z: 6.5, largeur: 8, hauteur: 4, profondeur: 1, matiere: 'mur' }
    const robot = calme([[2]], mur)
    expect(taper(robot, 5).touches.at(-1)).toBe('Repousse')
    robot.jusqua(() => seul(robot).etat === 'plaqué', 1)
    robot.jusqua(() => seul(robot).etat === 'défait', 1.5)
    expect(seul(robot).y).toBeCloseTo(0, 2)
    expect(6 - seul(robot).z).toBeCloseTo(0.24, 1)
  })

  it('un autre plus loin : il finit au fouet, et les jette l’un sur l’autre', () => {
    const robot = calme([[2], [2, 6]])
    expect(taper(robot, 4).touches).toHaveLength(4)
    robot.jeu.presser('frappe')
    robot.jusqua(() => robot.jeu.mouvement === 'lasso', 1)
    const [lance, autre] = robot.jeu.adversaires.mannequins
    robot.jusqua(() => lance!.lance, 1.2)
    robot.jusqua(() => autre!.etat === 'projeté', 0.6)
    robot.jusqua(() => robot.jeu.mouvement === 'course', 0.6)
    robot.jusqua(() => lance!.etat === 'écrasé' || lance!.etat === 'défait', 1)
    robot.jusqua(() => autre!.etat === 'écrasé' || autre!.etat === 'défait', 1)
  })

  it('touche gardée, l’envoie en l’air, l’y suit, et l’écrase au sol', () => {
    const robot = face([[2]])
    soulever(robot)
    robot.jouer(0.35)
    expect(robot.corps.y).toBeGreaterThan(1.2)
    expect(seul(robot).y).toBeGreaterThan(1.8)
    expect(taper(robot, 4).touches).toEqual(['Air direct', 'Air revers', 'Air fleche', 'Marteau'])
    robot.jusqua(() => seul(robot).etat === 'écrasé', 1)
    robot.jusqua(() => robot.corps.auSol, 1)
  })

  it('la fois d’après, il tourne en l’air les jambes ouvertes, puis l’écrase du talon', () => {
    const robot = calme([[2]])
    Object.assign(robot.jeu.pouvoirs.combat.enchainement, { envol: 0 })
    soulever(robot)
    const { coups, touches } = taper(robot, 3)
    expect(coups).toEqual(['Air pied', 'Air helice', 'Air talon'])
    expect(touches.filter((nom) => nom === 'Air helice')).toHaveLength(3)
    robot.jusqua(() => seul(robot).etat === 'écrasé', 1)
  })

  it('un appui bref n’envoie personne en l’air', () => {
    const robot = face([[2]])
    robot.jeu.presser('frappe')
    robot.jeu.pouvoirs.gardes.frappe = true
    robot.jouer(0.12)
    robot.jeu.pouvoirs.gardes.frappe = false
    robot.jouer(0.8)
    expect(seul(robot).y).toBe(0)
  })

  it('frappe là où il pousse, plutôt que le plus proche', () => {
    const robot = face([[3], [0, 4]])
    robot.jeu.diriger(1, 0)
    robot.jeu.presser('frappe')
    robot.jouer(0.05)
    expect(robot.jeu.pouvoirs.combat.frappe.cible).toBe(robot.jeu.adversaires.mannequins[1])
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
    robot.jeu.presser('dash')
    robot.pas()
    expect(robot.jeu.mouvement).toBe('dash')
  })

  it('défait, un mannequin se reforme à sa place', () => {
    const robot = calme([[2]])
    taper(robot, 5)
    robot.jusqua(() => seul(robot).etat === 'défait', 3)
    robot.jusqua(() => seul(robot).etat === 'garde', 5)
    expect([seul(robot).x, seul(robot).y, seul(robot).z]).toEqual([0, 0, 2])
  })

  it('les trois du départ, et celui des caisses, tiennent debout à leur place', () => {
    const robot = new Robot(salleEssai())
    const mannequins = robot.jeu.adversaires.mannequins.filter(({ depart }) => depart.groupe === undefined)
    const places = mannequins.map(({ x, z }) => [x, z])
    robot.jouer(3)
    expect(mannequins).toHaveLength(4)
    expect(mannequins.map(({ x, z }) => [x, z])).toEqual(places)
    expect(mannequins.every(({ etat, y }) => etat === 'garde' && y === 0)).toBe(true)
  })
})

/** Il frappe une fois, recule d'un pas, et attend qu'on l'attaque. Le mannequin se prépare. */
function provoquer(robot: Robot): void {
  taper(robot, 1)
  robot.relever()
  robot.jusqua(() => robot.jeu.adversaires.menace.attaquant !== null, 6)
}

describe('la défense', () => {
  it('personne ne l’attaque tant qu’il n’a pas frappé, ni longtemps après', () => {
    const robot = face([[2]])
    robot.jouer(8)
    expect(noms(robot)).not.toContain('menace')
    robot.reglages.adversaires.attaque = 0
    taper(robot, 1)
    robot.jouer(8)
    expect(noms(robot)).not.toContain('menace')
  })

  it('un signe, puis le coup : immobile, il est touché et recule', () => {
    const robot = face([[2]])
    provoquer(robot)
    const avant = robot.jusqua(() => robot.jeu.mouvement === 'encaisser', 2)
    expect(avant).toBeCloseTo(robot.reglages.adversaires.signe, 1)
    const { z } = robot.corps
    robot.jusqua(() => robot.jeu.mouvement === 'course', 1)
    expect(z - robot.corps.z).toBeGreaterThan(0.8)
  })

  it('chacune de ses attaques est différente de la précédente', () => {
    const robot = face([[2]])
    taper(robot, 1)
    const vues = new Set<number>()
    robot.jouer(9, () => {
      if (seul(robot).etat === 'attaque') vues.add(seul(robot).attaque)
    })
    expect([...vues].slice(0, 3)).toEqual([1, 2, 3])
  })

  it('un seul attaque à la fois, même au milieu des trois', () => {
    const robot = face([[2], [-2], [0, 2]])
    taper(robot, 1)
    robot.jouer(9, () => {
      expect(robot.jeu.adversaires.mannequins.filter(({ avantLeCoup }) => avantLeCoup < Infinity).length).toBeLessThan(2)
    })
    expect(noms(robot).filter((nom) => nom === 'menace').length).toBeGreaterThan(2)
  })

  it.each([
    ['en arrière', 0, 0],
    ['à gauche', 1, 0],
    ['à droite', -1, 0],
    ['dans son dos', 0, 1],
  ])('esquive %s : rien ne le touche', (_, x, z) => {
    const robot = face([[2]])
    provoquer(robot)
    const lui = seul(robot)
    robot.jusqua(() => lui.avantLeCoup < 0.2, 2)
    robot.jeu.diriger(x, z)
    robot.jeu.presser('glisse')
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

  it('l’esquive ordinaire est brève, il ne le quitte pas des yeux, et l’autre frappe là où il était', () => {
    for (const [x, z] of [[0, 0], [1, 0], [-1, 0], [0, 1]] as const) {
      const robot = face([[2]])
      provoquer(robot)
      const lui = seul(robot)
      robot.jusqua(() => lui.avantLeCoup < 0.45, 2)
      robot.jeu.diriger(x, z)
      robot.jeu.presser('glisse')
      robot.pas()
      expect(robot.jeu.pouvoirs.combat.esquive.parfaite).toBe(false)
      robot.jeu.diriger(0, 0)
      let ecart = 0
      const duree = robot.jusqua(() => {
        // Le temps de se retourner quand il passe dans son dos.
        if (z === 0) ecart = Math.max(ecart, Math.abs(Math.sin(robot.corps.cap - Math.atan2(lui.x - robot.corps.x, lui.z - robot.corps.z))))
        return robot.jeu.mouvement !== 'esquive'
      }, 1)
      expect(duree).toBeLessThan(0.52)
      expect(ecart).toBeLessThan(0.3)
      robot.jusqua(() => lui.etat === 'garde', 1.5)
      expect(robot.relever().some((vu) => vu.nom === 'touché' || (vu.nom === 'attaque' && vu.touche))).toBe(false)
    }
  })

  it('dans l’esquive parfaite, le coup le traverse toujours au même moment du salto', () => {
    for (const quand of [0.32, 0.25, 0.15, 0.05]) {
      const robot = face([[2]])
      provoquer(robot)
      const lui = seul(robot)
      robot.jusqua(() => lui.avantLeCoup <= quand, 2)
      robot.jeu.presser('glisse')
      robot.jusqua(() => robot.relever().some(({ nom }) => nom === 'attaque'), 1)
      expect(robot.jeu.pouvoirs.combat.esquive.place * PARFAITE).toBeCloseTo(TRAVERSE, 1)
      // Il est encore là où le poing passe.
      expect(Math.hypot(robot.corps.x - lui.x, robot.corps.z - lui.z)).toBeLessThan(1.5)
    }
  })

  it('après une esquive parfaite, le coup de celui qu’il a trompé ne porte jamais', () => {
    const touches: string[] = []
    for (const quand of [0.32, 0.3, 0.28, 0.25, 0.15, 0.05]) {
      for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        for (const devant of [1.6, 2, 3, 4]) {
          const robot = face([[2]])
          provoquer(robot)
          const lui = seul(robot)
          robot.corps.placer(lui.x, 0, lui.z - devant, 0)
          robot.jusqua(() => lui.avantLeCoup <= quand, 2)
          // Il garde la direction : l'esquive finie, il court déjà quand le coup part.
          robot.jeu.diriger(x, z)
          robot.jeu.presser('glisse')
          robot.jusqua(() => lui.etat !== 'attaque', 1.5)
          if (robot.relever().some((vu) => vu.nom === 'attaque' && vu.touche)) touches.push(`${quand} s, vers ${x} ${z}, à ${devant} m`)
          expect(lui.etat).toBe('sonné')
        }
      }
    }
    expect(touches).toEqual([])
  })

  it('en colère, il se couvre : le coup s’arrête sur ses bras', () => {
    const robot = calme([[2]])
    taper(robot, 1)
    robot.jouer(1)
    robot.reglages.adversaires.parade = 100
    expect(taper(robot, 3).touches).toEqual([])
    expect(seul(robot).etat).toBe('couvert')
    expect(noms(robot)).not.toContain('mannequin écrasé')
    robot.jouer(2)
    expect(seul(robot).etat).toBe('garde')
  })

  it('à force de parer, il riposte', () => {
    const robot = calme([[2]])
    taper(robot, 1)
    robot.jouer(1)
    Object.assign(robot.reglages.adversaires, { parade: 100, attaque: 8 })
    taper(robot, 3)
    robot.jusqua(() => robot.jeu.adversaires.menace.attaquant === seul(robot), 0.5)
  })

  it('le coup gardé ouvre sa garde sans le soulever, et le suivant le finit', () => {
    const robot = calme([[2]])
    taper(robot, 1)
    robot.jouer(1)
    robot.reglages.adversaires.parade = 100
    soulever(robot)
    expect(seul(robot).etat).toBe('ouvert')
    robot.jouer(0.3)
    expect([seul(robot).y, robot.corps.y]).toEqual([0, 0])
    expect(taper(robot, 1).touches).toEqual(['Salto marteau'])
  })

  it('au dernier moment, l’autre reste sonné, et le coup suivant l’envoie au loin', () => {
    const robot = face([[2]])
    provoquer(robot)
    robot.jusqua(() => seul(robot).avantLeCoup < 0.25, 2)
    robot.jeu.presser('glisse')
    robot.jusqua(() => seul(robot).etat === 'sonné', 1)
    robot.jusqua(() => robot.jeu.mouvement === 'course', 1)
    expect(taper(robot, 1).touches).toEqual(['Salto marteau'])
  })

  it('après une esquive parfaite, il vise celui qui est sonné, même si un autre est plus près', () => {
    const robot = face([[2], [-1.5]])
    taper(robot, 1)
    robot.jusqua(() => robot.jeu.adversaires.menace.reste < 0.25, 6)
    const { attaquant } = robot.jeu.adversaires.menace
    robot.jeu.presser('glisse')
    robot.jusqua(() => attaquant!.etat === 'sonné', 1)
    robot.jusqua(() => robot.jeu.mouvement === 'course', 1)
    robot.jeu.presser('frappe')
    robot.pas()
    expect(robot.jeu.pouvoirs.combat.frappe.cible).toBe(attaquant)
  })

  it('deux mannequins ne restent pas l’un dans l’autre', () => {
    const robot = face([[4], [4]])
    robot.jeu.adversaires.mannequins[1]!.x += 0.2
    robot.jouer(1)
    const [un, autre] = robot.jeu.adversaires.mannequins
    expect(Math.hypot(un!.x - autre!.x, un!.z - autre!.z)).toBeGreaterThan(1)
  })

  it('trop tôt, l’esquive ne le sonne pas', () => {
    const robot = face([[2]])
    provoquer(robot)
    robot.jeu.presser('glisse')
    robot.jouer(1.2)
    expect(seul(robot).etat).not.toBe('sonné')
  })

  it('un coup interrompt celui qui se prépare', () => {
    const robot = face([[2]])
    provoquer(robot)
    expect(taper(robot, 1).touches).toHaveLength(1)
    robot.jouer(0.2)
    expect(robot.jeu.adversaires.menace.attaquant).toBe(null)
  })

  it('loin de tout combat, Ctrl reste la glissade', () => {
    const robot = face([[20]])
    robot.jeu.diriger(0, -1)
    robot.jouer(1)
    robot.jeu.presser('glisse')
    robot.pas()
    expect(robot.jeu.mouvement).toBe('glissade')
  })
})
