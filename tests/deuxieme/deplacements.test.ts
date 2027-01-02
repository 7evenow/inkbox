import { describe, expect, it } from 'vitest'
import { PAS } from '../../src/simulation/horloge'
import { Robot, terrainVague } from './robots'

/** Elle se ramasse ce temps-là avant que l'explosion la jette, en secondes. */
const SE_RAMASSE = 0.11

/** Un robot qui court déjà à fond, vers +z. */
function lance(robot = new Robot()): Robot {
  robot.jeu.diriger(0, 1)
  robot.jouer(2.2)
  robot.relever()
  return robot
}
const enLAir = (y = 40) => new Robot({ ...terrainVague(), depart: { x: 0, y, z: 0, cap: 0 } })
/** Une façade de 30 m, droit devant. */
const facade = () => new Robot(terrainVague({ forme: 'boite', x: 0, y: 0, z: 12, largeur: 60, hauteur: 30, profondeur: 8, matiere: 'mur' }))
const sommetDe = (robot: Robot): number => {
  robot.jusqua(() => robot.corps.vy <= 0)
  return robot.corps.y
}

/** Deux toits face à face. Elle court sur le premier, qui finit à z = 40. */
const toits = (loin: number, haut: number) =>
  new Robot({
    ...terrainVague(
      { forme: 'boite', x: 0, y: 0, z: 0, largeur: 20, hauteur: 20, profondeur: 80, matiere: 'mur' },
      { forme: 'boite', x: 0, y: 0, z: 40 + loin + 40, largeur: 20, hauteur: haut, profondeur: 80, matiere: 'mur' },
    ),
    depart: { x: 0, y: 20, z: 20, cap: 0 },
  })
/** Elle arrive au bout du premier toit, les yeux sur le bord de l'autre. */
function face(loin: number, haut: number): Robot {
  const robot = lance(toits(loin, haut))
  robot.jusqua(() => robot.corps.z > 36)
  robot.jeu.regarder(0, Math.atan2(haut - 21.4, 4 + loin) + 0.1)
  return robot
}

describe('la propulsion vers un bord', () => {
  it('l’y porte, plus haut comme plus bas, puis elle continue sur son élan', () => {
    for (const [loin, haut] of [[8, 20], [22, 20], [12, 30], [12, 14]] as const) {
      const robot = face(loin, haut).propulser()
      expect(robot.jeu.mouvement).toBe('vers un bord')
      robot.jouer(SE_RAMASSE)
      expect(robot.explosions).toEqual(['propulsion'])
      expect(robot.jeu.pouvoirs.elan!.bord.z).toBeCloseTo(40 + loin)
      robot.jusqua(() => robot.jeu.mouvement !== 'vers un bord', 2)
      expect(robot.corps.z).toBeCloseTo(40 + loin, -0.5)
      robot.jusqua(() => robot.corps.auSol, 1)
      expect(robot.corps.y).toBeCloseTo(haut)
      expect(robot.corps.vitesse).toBeGreaterThan(9)
    }
  })

  it('Espace au bon moment l’en fait repartir, un peu avant comme un peu après', () => {
    for (const enRetard of [false, true]) {
      const robot = face(14, 24).propulser()
      robot.jusqua(() => (enRetard ? robot.jeu.pouvoirs.depuisLeBord < 1 : robot.jeu.pouvoirs.elan!.reste < 0.3), 2)
      robot.jeu.presser('saut')
      robot.jusqua(() => robot.jeu.mouvement === 'arc', 1)
      expect(robot.explosions).toEqual(enRetard ? ['propulsion', 'retient', 'rebond'] : ['propulsion', 'rebond'])
      const { z } = robot.corps
      robot.jouer(0.8)
      expect(robot.corps.z - z).toBeGreaterThan(14)
      expect(robot.corps.y).toBeGreaterThan(27)
    }
  })

  it('la retient un instant sans l’arrêter, puis la jette d’un coup, et elle passe le bord sur son élan', () => {
    const robot = face(18, 20).propulser()
    const { z } = robot.corps
    robot.jouer(0.04)
    expect(robot.corps.z - z).toBeGreaterThan(0.2)
    expect(robot.corps.z - z).toBeLessThan(1)
    robot.jouer(0.08)
    expect(robot.corps.vitesse).toBeGreaterThan(35)
    let auPlusBas = Infinity
    robot.jusqua(() => {
      auPlusBas = Math.min(auPlusBas, robot.corps.vitesse)
      return robot.jeu.pouvoirs.elan === null
    }, 2)
    expect(auPlusBas).toBeGreaterThan(18)
    expect(robot.corps.vitesse).toBeGreaterThan(18)
  })

  it('une seule explosion la porte, même de loin, et elle arrive sur le point', () => {
    for (const loin of [12, 24, 33]) {
      const robot = face(loin, 20).propulser()
      const { bord } = robot.jeu.pouvoirs.elan!
      let [auBord, dernier] = [Infinity, 0]
      robot.jusqua(() => {
        if (robot.jeu.pouvoirs.elan !== null) auBord = Math.min(auBord, Math.hypot(robot.corps.x - bord.piedsX, robot.corps.y - bord.piedsY, robot.corps.z - bord.piedsZ))
        dernier++
        return robot.jeu.pouvoirs.elan === null
      }, 2)
      expect(dernier).toBeGreaterThan(5)
      expect(robot.explosions).toEqual(['propulsion', 'retient'])
      expect(auBord).toBeLessThan(0.7)
    }
  })

  it('en route, le joystick n’y change rien : il choisit seulement où elle repart', () => {
    for (const [x, z] of [[1, 0.45], [-1, 0.45]] as const) {
      const temoin = face(18, 20).propulser()
      const robot = face(18, 20).propulser()
      robot.jeu.diriger(x, z)
      const ecart = () => Math.hypot(robot.corps.x - temoin.corps.x, robot.corps.y - temoin.corps.y, robot.corps.z - temoin.corps.z)
      while (temoin.jeu.pouvoirs.elan !== null) {
        expect(ecart()).toBeLessThan(0.01)
        robot.pas()
        temoin.pas()
      }
      expect(robot.jeu.pouvoirs.elan).toBeNull()
      expect(robot.explosions).toEqual(['propulsion', 'retient'])
      const loin = Math.hypot(x, z)
      expect((robot.corps.vx * x + robot.corps.vz * z) / loin / robot.corps.vitesse).toBeGreaterThan(0.95)
      expect(robot.corps.vitesse).toBeGreaterThan(18)
    }
  })

  it('le joystick à l’opposé, sans Espace : elle se pose sur le bord, et n’en repart pas en arrière', () => {
    for (const [loin, haut] of [[18, 20], [14, 26], [14, 12]] as const) {
      const robot = face(loin, haut).propulser()
      robot.jeu.diriger(0, -1)
      robot.jusqua(() => robot.jeu.pouvoirs.elan === null, 2)
      robot.jusqua(() => robot.corps.auSol, 1)
      expect(robot.corps.y).toBeCloseTo(haut)
      expect(robot.corps.z).toBeGreaterThan(40 + loin)
      expect(robot.corps.z).toBeLessThan(40 + loin + 3)
    }
  })

  it('en l’air, vers un point plus bas : elle y va tout droit, même en chute, et même R2 encore tenu', () => {
    // Les deux derniers : le bord est presque à la verticale sous elle.
    for (const [tient, tombe, z] of [[false, 0, 41], [false, -20, 41], [true, 0, 41], [false, -15, 56], [true, 0, 56]] as const) {
      const robot = face(20, 8)
      Object.assign(robot.corps, { y: 30, z, auSol: false, vy: tombe })
      if (tient) {
        robot.jeu.presser('charge')
        robot.jeu.garder('charge', true)
      }
      robot.jeu.regarder(0, Math.max(-1.15, Math.atan2(8 - 31.4, 60 - z)))
      robot.propulser()
      const { bord } = robot.jeu.pouvoirs.elan!
      let [pres, lent] = [Infinity, 0]
      robot.jouer(SE_RAMASSE)
      let avant = robot.corps.y
      while (robot.jeu.mouvement === 'vers un bord') {
        robot.pas()
        pres = Math.min(pres, Math.hypot(robot.corps.y - bord.piedsY, robot.corps.z - bord.piedsZ))
        if (robot.corps.y > avant - 0.02) lent++
        avant = robot.corps.y
      }
      expect(pres).toBeLessThan(0.8)
      expect(lent).toBeLessThan(3)
    }
  })

  it('en route, seul R2 l’arrête, pour reprendre le vol', () => {
    const robot = face(24, 20).propulser()
    robot.jouer(0.25)
    robot.jeu.garder('glisse', true)
    robot.jouer(0.1)
    expect(robot.jeu.mouvement).toBe('vers un bord')
    robot.jeu.garder('glisse', false)
    robot.jeu.presser('charge')
    robot.jeu.garder('charge', true)
    robot.jouer(0.05)
    expect(robot.jeu.mouvement).toBe('vol')
    expect(robot.jeu.pouvoirs.elan).toBeNull()
  })

  it('Espace trop tôt ne compte pas, même gardé jusqu’au bout', () => {
    const robot = face(30, 20).propulser()
    const { reste, fenetre } = robot.jeu.pouvoirs.elan!
    expect(reste).toBeGreaterThan(fenetre + 0.1)
    robot.jeu.presser('saut')
    robot.jeu.garder('saut', true)
    robot.jusqua(() => robot.corps.auSol, 2)
    expect(robot.explosions).toEqual(['propulsion', 'retient'])
  })

  it('en plein vol, R1 dans le même sens ne casse pas son allure ; dans l’autre, il l’arrête d’abord', () => {
    for (const [sens, auMoins, auPlus] of [[1, 20, 40], [-1, 0, 13]] as const) {
      const robot = enLAir(60)
      robot.jeu.diriger(0, 1)
      robot.jeu.regarder(0, 0)
      robot.jeu.presser('charge')
      robot.jeu.garder('charge', true)
      robot.jouer(1)
      expect(robot.corps.vitesse).toBeGreaterThan(22)
      robot.jeu.garder('charge', false)
      robot.jeu.diriger(0, sens)
      robot.propulser()
      const allures: number[] = []
      robot.jouer(SE_RAMASSE - 0.02, () => allures.push(robot.corps.vitesse))
      expect(Math.min(...allures)).toBeGreaterThan(auMoins)
      expect(Math.max(...allures)).toBeLessThan(auPlus)
    }
  })

  it('la fenêtre du renvoi dure au moins une demi-seconde, et plus longtemps de loin', () => {
    const fenetres = [10, 20, 34].map((loin) => face(loin, 20).propulser().jeu.pouvoirs.elan!.fenetre)
    expect(Math.min(...fenetres)).toBeCloseTo(0.5)
    expect(fenetres[2]).toBeGreaterThan(0.55)
    // Un appui dès qu'elle s'ouvre compte.
    const robot = face(34, 20).propulser()
    const elan = robot.jeu.pouvoirs.elan!
    robot.jusqua(() => elan.reste < elan.fenetre - 0.01, 2)
    robot.jeu.presser('saut')
    robot.jusqua(() => robot.jeu.mouvement === 'arc', 2)
    expect(robot.explosions).toEqual(['propulsion', 'rebond'])
  })

  it('Espace tapé dans la fenêtre la renvoie vers l’avant, gardé vers le haut, avant comme après le bord', () => {
    for (const quand of [0.28, 0.15, 0.03, null])
      for (const garde of [false, true]) {
        const robot = face(18, 20).propulser()
        robot.jusqua(() => (quand === null ? robot.jeu.pouvoirs.depuisLeBord < 1 : robot.jeu.pouvoirs.elan!.reste < quand), 2)
        // Il peut regarder le ciel : seul son appui décide.
        robot.jeu.regarder(0, garde ? 0 : 1)
        robot.jeu.presser('saut')
        robot.jeu.garder('saut', true)
        robot.jouer(0.1)
        robot.jeu.garder('saut', garde)
        robot.jusqua(() => robot.jeu.mouvement === 'arc', 1)
        expect(robot.jeu.pouvoirs.renvoi!.genre === 'ciel').toBe(garde)
        const { y, z } = robot.corps
        robot.jouer(0.5)
        if (garde) expect(robot.corps.y - y).toBeGreaterThan(8)
        else expect(robot.corps.z - z).toBeGreaterThan(11)
        if (garde) expect(robot.corps.z - z).toBeLessThan(6)
        else expect(robot.corps.y - y).toBeLessThan(6)
      }
  })

  it('sans Espace, ses paumes éclatent vers l’avant au bord, une seule fois ; avec, jamais', () => {
    for (const saute of [false, true]) {
      const robot = face(18, 20).propulser()
      robot.jeu.diriger(0, 0)
      robot.jusqua(() => robot.jeu.pouvoirs.elan!.reste < 0.2, 2)
      const avant = robot.corps.vitesse
      if (saute) robot.jeu.presser('saut')
      robot.jouer(0.6)
      expect(robot.explosions.filter((genre) => genre === 'retient')).toHaveLength(saute ? 0 : 1)
      if (!saute) expect(robot.corps.vitesse).toBeLessThan(avant)
    }
  })

  it('tapé dans la fenêtre, elle repart du bord sans perdre de vitesse, là où il pousse', () => {
    for (const cote of [0, 1]) {
      const robot = face(24, 20).propulser()
      robot.jusqua(() => robot.jeu.pouvoirs.elan!.reste < 0.28, 2)
      robot.jeu.presser('saut')
      robot.jeu.diriger(cote, 1)
      let arrive = 0
      robot.jusqua(() => {
        if (robot.jeu.mouvement === 'vers un bord') arrive = robot.corps.vitesse
        return robot.jeu.mouvement === 'arc'
      }, 2)
      robot.jouer(0.06)
      expect(robot.explosions).toEqual(['propulsion', 'rebond'])
      expect(robot.corps.vitesse).toBeGreaterThan(arrive - 1)
      expect(Math.atan2(robot.corps.vx, robot.corps.vz)).toBeCloseTo(Math.atan2(cote, 1), 1)
    }
  })

  it('le bord n’est pas proposé quand quelque chose barre le chemin', () => {
    const avec = (haut: number) => {
      const robot = lance(new Robot({
        ...terrainVague(
          { forme: 'boite', x: 0, y: 0, z: 0, largeur: 20, hauteur: 20, profondeur: 80, matiere: 'mur' },
          { forme: 'boite', x: 0, y: 0, z: 98, largeur: 20, hauteur: 20, profondeur: 80, matiere: 'mur' },
          // Une grille : le regard passe entre ses barreaux, pas son corps.
          ...(haut ? [-0.5, 0.5].map((x) => ({ forme: 'boite' as const, x, y: 0, z: 49, largeur: 0.5, hauteur: haut, profondeur: 1, matiere: 'mur' as const })) : []),
        ),
        depart: { x: 0, y: 20, z: 20, cap: 0 },
      }))
      robot.jusqua(() => robot.corps.z > 36)
      robot.jeu.regarder(0, Math.atan2(20 - 21.4, 22) + 0.1)
      robot.propulser()
      return robot.jeu.pouvoirs.elan
    }
    expect(avec(0)).not.toBeNull()
    expect(avec(60)).toBeNull()
  })

  it('d’une barre, elle repart par-dessus', () => {
    const robot = new Robot({ ...terrainVague({ forme: 'barre', x: 0, y: 24, z: 20, longueur: 6, rayon: 0.05, matiere: 'encre' }), depart: { x: 0, y: 22, z: 0, cap: 0 } })
    robot.jeu.diriger(0, 1)
    robot.jeu.regarder(0, 0.1)
    robot.pas()
    robot.propulser()
    expect(robot.jeu.pouvoirs.elan?.bord.genre).toBe('barre')
    robot.jusqua(() => robot.jeu.pouvoirs.elan!.reste < 0.3, 2)
    robot.jeu.presser('saut')
    robot.jusqua(() => robot.jeu.mouvement === 'arc', 1)
    expect(robot.corps.y).toBeCloseTo(24, 0)
  })

  it('ne repart pas aussitôt arrivée', () => {
    const robot = face(14, 24).propulser()
    robot.jusqua(() => robot.jeu.mouvement !== 'vers un bord', 2)
    robot.relever()
    robot.propulser()
    expect(robot.explosions).toEqual([])
    robot.jouer(0.6).propulser().jouer(SE_RAMASSE)
    expect(robot.explosions).toEqual(['propulsion'])
  })
})

describe('la propulsion sans cible', () => {
  it('la lance du sol, loin devant', () => {
    const robot = lance()
    const { z } = robot.corps
    robot.propulser()
    expect(robot.jeu.mouvement).toBe('propulsion')
    robot.jusqua(() => robot.corps.auSol)
    expect(robot.corps.z - z).toBeGreaterThan(50)
    expect(robot.corps.z - z).toBeLessThan(80)
  })

  it('change sa route d’un coup en plein vol, même dans l’autre sens', () => {
    const robot = enLAir()
    robot.jeu.diriger(0, 1)
    robot.jouer(0.5)
    robot.jeu.diriger(0, -1)
    robot.propulser().jouer(SE_RAMASSE + 0.04)
    expect(robot.corps.vz).toBeLessThan(-18)
    expect(robot.corps.vy).toBeGreaterThan(0)
  })

  it('part là où il regarde : vers le ciel, ou vers le sol', () => {
    for (const [hausse, sens] of [[0.9, 1], [-0.9, -1]] as const) {
      const robot = enLAir()
      robot.jouer(0.1)
      robot.jeu.regarder(0, hausse)
      robot.propulser().jouer(SE_RAMASSE + 0.04)
      expect(Math.sign(robot.corps.vy)).toBe(sens)
      expect(Math.abs(robot.corps.vy)).toBeGreaterThan(8)
    }
  })

  it('vers le bas, le plané ne la retient pas, qu’il pousse ou non ; dès qu’il relève les yeux, elle plane', () => {
    for (const force of [0, 1]) {
      const robot = enLAir(120)
      robot.jeu.diriger(0, force)
      robot.jeu.regarder(0, -1)
      robot.jouer(0.3).propulser().jouer(SE_RAMASSE + 0.04)
      const { vy } = robot.corps
      expect(vy).toBeLessThan(-20)
      robot.jouer(0.8, () => expect(robot.corps.vy).toBeLessThan(vy + 0.5))
      robot.jeu.regarder(0, 0)
      robot.jouer(1)
      expect(robot.corps.vy).toBeGreaterThan(-16)
    }
  })

  it('une main puis l’autre la tournent en vol, deux fois au plus, sans la faire monter', () => {
    const robot = enLAir(80)
    robot.jeu.diriger(0, 1)
    robot.jouer(0.3).propulser().jouer(0.3)
    robot.relever()
    const { vy } = robot.corps
    robot.jeu.diriger(1, 0)
    robot.jouer(1)
    expect(robot.explosions).toEqual(['main', 'main'])
    expect(robot.corps.vx).toBeGreaterThan(10)
    expect(robot.corps.vy).toBeLessThan(vy)
  })

  it('une seule en l’air, puis le sol la rend', () => {
    const robot = enLAir(60)
    robot.jouer(0.2)
    for (let i = 0; i < 4; i++) robot.propulser().jouer(0.6)
    const faits = robot.relever()
    expect(faits.filter((fait) => fait.nom === 'explosion' && fait.genre !== 'retient')).toHaveLength(1)
    expect(faits.some(({ nom }) => nom === 'rien à exploser')).toBe(true)
    robot.jusqua(() => robot.corps.auSol, 12)
    robot.jouer(1).relever()
    robot.propulser().jouer(SE_RAMASSE)
    expect(robot.explosions).toEqual(['propulsion'])
  })
})

describe('la charge', () => {
  const charge = (robot: Robot): Robot => {
    robot.jeu.garder('charge', true)
    robot.jeu.diriger(0, 1)
    return robot
  }

  it('la jette en avant, puis elle file, toujours à la même vitesse', () => {
    const robot = charge(new Robot())
    robot.jouer(0.1)
    expect(robot.corps.vitesse).toBeGreaterThan(15)
    robot.jouer(0.9)
    const vitesses: number[] = []
    const { z } = robot.corps
    robot.jouer(2, () => vitesses.push(robot.corps.vitesse))
    expect((robot.corps.z - z) / 2).toBeCloseTo(21, 1)
    expect(Math.max(...vitesses) - Math.min(...vitesses)).toBeLessThan(0.1)
  })

  it('ses mains claquent sans jamais battre la mesure', () => {
    const robot = charge(new Robot())
    const coups: number[] = []
    robot.jouer(8, (temps) => {
      if (robot.explosions.includes('charge')) coups.push(temps)
    })
    const attentes = coups.slice(1).map((temps, i) => temps - coups[i]!)
    expect(coups.length).toBeGreaterThan(7)
    expect(Math.max(...attentes)).toBeGreaterThan(2 * Math.min(...attentes))
  })

  it('repart dans l’autre sens en deux explosions : une qui l’arrête, une qui la jette', () => {
    const robot = charge(new Robot()).jouer(1)
    robot.relever()
    robot.jeu.diriger(0, -1)
    robot.jouer(0.25)
    expect(robot.explosions.filter((genre) => genre !== 'charge')).toEqual(['frein', 'départ'])
    expect(robot.corps.vz).toBeLessThan(-15)
  })

  it('monte une façade d’un trait, et s’envole au bout', () => {
    const robot = charge(facade())
    robot.jusqua(() => robot.jeu.mouvement === 'charge murale', 2)
    robot.jusqua(() => robot.corps.y > 30, 3)
    expect(robot.explosions).toContain('mur')
    expect(robot.corps.vy).toBeGreaterThan(5)
  })

  it('pose d’abord un pied sur le mur, puis part vers le haut', () => {
    const robot = charge(facade())
    robot.jusqua(() => robot.jeu.mouvement === 'charge murale', 2)
    const { y } = robot.corps
    robot.jouer(0.08)
    expect(robot.jeu.pouvoirs.appui).toBeGreaterThan(0)
    expect(robot.corps.y).toBeCloseTo(y, 1)
    robot.jouer(0.2)
    expect(robot.explosions).toContain('appui')
    expect(robot.corps.vy).toBeGreaterThan(14)
  })

  it('un store au-dessus d’elle ne l’arrête pas', () => {
    const robot = charge(
      new Robot(
        terrainVague(
          { forme: 'boite', x: 0, y: 0, z: 12, largeur: 60, hauteur: 30, profondeur: 8, matiere: 'mur' },
          { forme: 'boite', x: 0, y: 3, z: 7.2, largeur: 12, hauteur: 0.4, profondeur: 1.6, matiere: 'mur' },
        ),
      ),
    )
    robot.jusqua(() => robot.jeu.mouvement === 'charge murale', 2)
    robot.jusqua(() => robot.corps.y > 25, 3)
  })

  it('en haut d’un obstacle moyen, une dernière explosion l’envoie en l’air', () => {
    for (const hauteur of [2.4, 3.5, 5]) {
      const robot = charge(new Robot(terrainVague({ forme: 'boite', x: 0, y: 0, z: 14, largeur: 20, hauteur, profondeur: 8, matiere: 'mur' })))
      robot.jusqua(() => robot.jeu.mouvement === 'charge murale', 2)
      robot.jusqua(() => robot.jeu.mouvement === 'envol', 2)
      expect(robot.explosions).toContain('bout')
      // Sans quoi ses jambes courraient dans le vide.
      expect(robot.corps.auSol).toBe(false)
    }
  })

  it('lâchée, elle se remet à courir', () => {
    const robot = charge(new Robot()).jouer(1)
    robot.jeu.garder('charge', false)
    robot.jouer(1)
    expect(robot.jeu.mouvement).toBe('course')
    expect(robot.corps.vitesse).toBeLessThan(14.6)
  })
})

describe('le vol', () => {
  /** Lâchée de haut, Maj gardé, elle regarde droit devant elle. */
  const vole = (y = 60) => {
    const robot = enLAir(y).jouer(0.3)
    robot.jeu.diriger(0, 1)
    robot.jeu.presser('charge')
    robot.jeu.garder('charge', true)
    robot.pas()
    expect(robot.jeu.mouvement).toBe('vol')
    return robot
  }
  const allure = ({ corps }: Robot) => Math.hypot(corps.vitesse, corps.vy)

  it('une explosion la lance, puis elle file droit, sans tomber', () => {
    const robot = vole()
    expect(robot.explosions).toEqual(['départ'])
    const { y } = robot.corps
    robot.jouer(2)
    expect(robot.corps.y).toBeCloseTo(y, 0)
    expect(robot.corps.vitesse).toBeCloseTo(23, 0)
  })

  it('va là où il regarde : vers le haut, vers le bas, et là où il pousse', () => {
    const robot = vole()
    robot.jeu.regarder(0, 0.5)
    robot.jouer(0.6)
    expect(robot.corps.vy).toBeGreaterThan(10)
    robot.jeu.regarder(0, -0.5)
    robot.jouer(0.6)
    expect(robot.corps.vy).toBeLessThan(-10)
    robot.jeu.diriger(1, 0)
    robot.jouer(1)
    expect(robot.corps.vx).toBeGreaterThan(15)
    expect(Math.abs(robot.corps.vz)).toBeLessThan(5)
  })

  it('plonger lui donne de la vitesse, qu’elle dépense pour remonter', () => {
    const robot = vole(80)
    robot.jeu.regarder(0, -0.7)
    robot.jouer(1.2)
    const plonge = allure(robot)
    const reserve = robot.jeu.pouvoirs.resteDeVol
    expect(plonge).toBeGreaterThan(33)
    robot.jeu.regarder(0, 0.6)
    robot.jouer(0.5)
    const { y } = robot.corps
    robot.jouer(0.8)
    expect(robot.corps.y).toBeGreaterThan(y + 12)
    expect(allure(robot)).toBeLessThan(plonge - 6)
    // Tant que son élan l'aide, monter lui coûte moins.
    expect(robot.jeu.pouvoirs.resteDeVol).toBeGreaterThan(reserve - 2.2)
  })

  it('ce sont ses explosions qui la portent : elle ne plane jamais longtemps, et sans elles elle tombe', () => {
    for (const hausse of [0, 0.4, -0.12]) {
      const robot = vole(90)
      robot.jeu.regarder(0, -0.7)
      robot.jouer(0.9)
      robot.jeu.regarder(0, hausse)
      let [plane, auPlus] = [0, 0]
      robot.jusqua(() => {
        plane = robot.jeu.pouvoirs.portee ? 0 : plane + PAS
        auPlus = Math.max(auPlus, plane)
        return robot.jeu.pouvoirs.resteDeVol <= 0
      }, 12)
      expect(auPlus).toBeLessThan(0.65)
      robot.pas()
      expect(robot.jeu.mouvement).not.toBe('vol')
    }
  })

  it('ne dure pas sans fin : monter vide ses mains, puis elle retombe', () => {
    const robot = vole()
    robot.jeu.regarder(0, 0.8)
    const { y } = robot.corps
    robot.jusqua(() => robot.jeu.mouvement === 'chute', 6)
    expect(robot.corps.y - y).toBeGreaterThan(18)
    expect(robot.corps.y - y).toBeLessThan(45)
    robot.jouer(1)
    expect(robot.jeu.mouvement).toBe('chute')
  })

  it('au bout d’un plongeon, rase le sol sans perdre son élan, retrouve ses forces, et repart vers le ciel', () => {
    const robot = vole(40)
    robot.jeu.regarder(0, -0.8)
    robot.jusqua(() => robot.jeu.mouvement === 'charge', 4)
    expect(robot.corps.vitesse).toBeGreaterThan(32)
    robot.jouer(0.4)
    expect(robot.corps.vitesse).toBeGreaterThan(29)
    expect(robot.jeu.pouvoirs.resteDeVol).toBeCloseTo(robot.jeu.pouvoirs.reglages.vol.duree)
    robot.jeu.regarder(0, 0.6)
    robot.jouer(0.8)
    expect(robot.jeu.mouvement).toBe('vol')
    expect(robot.corps.y).toBeGreaterThan(8)
  })

  it('un mur en face : un pied s’y pose, et elle monte', () => {
    const mur = { forme: 'boite', x: 0, y: 0, z: 40, largeur: 60, hauteur: 40, profondeur: 20, matiere: 'mur' } as const
    const robot = new Robot({ ...terrainVague(mur), depart: { x: 0, y: 24, z: 0, cap: 0 } }).jouer(0.2)
    robot.jeu.diriger(0, 1)
    robot.jeu.presser('charge')
    robot.jeu.garder('charge', true)
    robot.jusqua(() => robot.jeu.mouvement === 'charge murale', 3)
    robot.jusqua(() => robot.corps.y > 38, 3)
  })

  it('Maj lâché, elle garde son élan ; Espace en l’air reste un second saut', () => {
    const robot = vole().jouer(0.5)
    robot.jeu.presser('saut')
    robot.pas()
    expect(robot.jeu.mouvement).toBe('second saut')
    const lachee = vole().jouer(0.5)
    lachee.jeu.garder('charge', false)
    lachee.pas()
    expect(lachee.jeu.mouvement).toBe('chute')
    expect(lachee.corps.vitesse).toBeGreaterThan(20)
  })
})

describe('le super saut', () => {
  it('part en lâchant, bien plus haut que le saut, mais pas sans fin', () => {
    const simple = new Robot().garderLeSaut(0.05)
    // Sur place, elle joue d’abord tout son élan.
    simple.jouer(0.285).pas()
    expect(simple.corps.vy).toBeGreaterThan(8)
    expect(sommetDe(simple)).toBeCloseTo(1.9, 0)
    const robot = new Robot().garderLeSaut(0.8)
    expect(robot.corps.y).toBe(0)
    robot.pas()
    expect(robot.explosions).toEqual(['super saut'])
    const sommet = sommetDe(robot)
    expect(sommet).toBeGreaterThan(16)
    expect(sommet).toBeLessThan(23)
  })

  it('se charge en courant, et même en charge, sans la ralentir', () => {
    for (const enCharge of [false, true]) {
      const robot = lance()
      robot.jeu.garder('charge', enCharge)
      robot.jouer(0.8)
      robot.garderLeSaut(0.8)
      const { vitesse } = robot.corps
      expect(robot.corps.auSol).toBe(true)
      expect(vitesse).toBeGreaterThan(enCharge ? 17 : 11.5)
      // En charge, son pied frappe d'abord le sol.
      if (enCharge) robot.jouer(0.08)
      else robot.pas()
      expect(robot.jeu.mouvement).toBe('super saut')
      expect(robot.corps.vitesse).toBeCloseTo(vitesse, 0)
      expect(sommetDe(robot)).toBeGreaterThan(8)
    }
  })

  it('un muret franchi en route ne lui fait rien perdre', () => {
    const robot = new Robot(terrainVague({ forme: 'boite', x: 0, y: 0, z: 14, largeur: 20, hauteur: 0.9, profondeur: 0.6, matiere: 'mur' }))
    robot.jeu.diriger(0, 1)
    robot.jouer(0.6)
    robot.jeu.presser('saut')
    robot.jeu.garder('saut', true)
    robot.jusqua(() => robot.jeu.mouvement === 'franchir')
    robot.jusqua(() => robot.jeu.mouvement === 'course')
    robot.jouer(0.1)
    robot.jeu.garder('saut', false)
    robot.pas()
    expect(robot.jeu.mouvement).toBe('super saut')
  })

  it('pressé juste avant de toucher le sol, il se charge en l’atteignant', () => {
    const robot = lance().garderLeSaut(0.05)
    robot.pas()
    robot.jusqua(() => robot.corps.vy < -4 && robot.corps.y < 0.6)
    robot.garderLeSaut(0.8)
    robot.pas()
    expect(robot.jeu.mouvement).toBe('super saut')
  })
})
