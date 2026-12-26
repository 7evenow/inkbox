import { describe, expect, it } from 'vitest'
import { PAS } from '../../src/simulation/horloge'
import { Robot, terrainVague } from './robots'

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
      expect(robot.explosions).toEqual(['propulsion', 'rebond'])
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
    robot.jouer(0.04)
    expect(robot.corps.vitesse).toBeGreaterThan(35)
    let auPlusBas = Infinity
    robot.jusqua(() => {
      auPlusBas = Math.min(auPlusBas, robot.corps.vitesse)
      return robot.jeu.pouvoirs.elan === null
    }, 2)
    expect(auPlusBas).toBeGreaterThan(18)
    expect(robot.corps.vitesse).toBeGreaterThan(18)
  })

  it('quand le bord est loin, une autre explosion la relance en chemin', () => {
    for (const [loin, explosions] of [[12, ['propulsion']], [33, ['propulsion', 'relance', 'main']]] as const) {
      const robot = face(loin, 20).propulser()
      robot.jusqua(() => robot.jeu.pouvoirs.elan === null, 2)
      expect(robot.explosions).toEqual(explosions)
      expect(robot.corps.z).toBeCloseTo(40 + loin, -0.5)
    }
  })

  it('cette deuxième explosion part loin du bord, et la relance tout droit, plus vite encore', () => {
    for (const loin of [30, 33, 36]) {
      const robot = face(loin, 20).propulser()
      const { corps, jeu: { pouvoirs } } = robot
      robot.jusqua(() => pouvoirs.elan!.reste < 0.02, 2)
      expect(Math.abs(corps.x)).toBeLessThan(0.1)
      const { vitesse } = corps
      robot.jusqua(() => robot.explosions.includes('relance'), 1)
      robot.pas()
      expect(corps.vitesse).toBeGreaterThan(vitesse)
      expect(pouvoirs.elan!.reste).toBeGreaterThan(0.4)
      expect(40 + loin - corps.z).toBeGreaterThan(12)
    }
  })

  it('partie un peu à côté, une main la ramène', () => {
    const robot = face(24, 20).propulser()
    let ecart = 0
    robot.jusqua(() => {
      ecart = Math.max(ecart, Math.abs(robot.corps.x))
      return robot.jeu.pouvoirs.elan === null
    }, 2)
    expect(robot.explosions).toEqual(['propulsion', 'main'])
    expect(ecart).toBeGreaterThan(0.3)
    expect(ecart).toBeLessThan(1.2)
    expect(Math.abs(robot.corps.x)).toBeLessThan(0.3)
    expect(robot.corps.z).toBeCloseTo(64, -0.5)
  })

  it('en plein vol, pousser de côté la dévie le long du bord ; vers l’arrière, il reprend la main', () => {
    for (const cote of [1, -1]) {
      const robot = face(18, 20).propulser()
      robot.jouer(0.22)
      robot.jeu.diriger(cote, 0.3)
      robot.jusqua(() => robot.jeu.pouvoirs.elan === null, 2)
      expect(robot.explosions.filter((genre) => genre === 'main').length).toBeGreaterThan(0)
      expect(robot.corps.x * cote).toBeGreaterThan(2)
      expect(robot.corps.z).toBeGreaterThan(57)
    }
    const robot = face(18, 20).propulser()
    robot.jouer(0.25)
    robot.jeu.diriger(0, -1)
    robot.pas()
    expect(robot.jeu.pouvoirs.elan).toBeNull()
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
    robot.jouer(0.6).propulser()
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
    expect(robot.corps.z - z).toBeGreaterThan(18)
    expect(robot.corps.z - z).toBeLessThan(50)
  })

  it('change sa route d’un coup en plein vol, même dans l’autre sens', () => {
    const robot = enLAir()
    robot.jeu.diriger(0, 1)
    robot.jouer(0.5)
    robot.jeu.diriger(0, -1)
    robot.propulser().jouer(0.08)
    expect(robot.corps.vz).toBeLessThan(-18)
    expect(robot.corps.vy).toBeGreaterThan(0)
  })

  it('part là où il regarde : vers le ciel, ou vers le sol', () => {
    for (const [hausse, sens] of [[0.9, 1], [-0.9, -1]] as const) {
      const robot = enLAir()
      robot.jouer(0.1)
      robot.jeu.regarder(0, hausse)
      robot.propulser().jouer(0.08)
      expect(Math.sign(robot.corps.vy)).toBe(sens)
      expect(Math.abs(robot.corps.vy)).toBeGreaterThan(8)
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
    expect(faits.filter(({ nom }) => nom === 'explosion')).toHaveLength(1)
    expect(faits.some(({ nom }) => nom === 'rien à exploser')).toBe(true)
    robot.jusqua(() => robot.corps.auSol, 12)
    robot.jouer(1).propulser()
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
    simple.pas()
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
      robot.pas()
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
