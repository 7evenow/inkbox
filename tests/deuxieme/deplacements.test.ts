import { describe, expect, it } from 'vitest'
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

describe('la propulsion', () => {
  it('la lance du sol, loin devant', () => {
    const robot = lance()
    const { z } = robot.corps
    robot.propulser()
    expect(robot.jeu.mouvement).toBe('propulsion')
    expect(robot.explosions).toEqual(['propulsion'])
    robot.jusqua(() => robot.corps.auSol)
    expect(robot.corps.z - z).toBeGreaterThan(18)
    expect(robot.corps.z - z).toBeLessThan(42)
  })

  it('change sa route d’un coup en plein vol, même dans l’autre sens', () => {
    const robot = enLAir()
    robot.jouer(0.5)
    robot.jeu.diriger(0, 1)
    robot.propulser()
    robot.jouer(0.5)
    expect(robot.corps.vz).toBeGreaterThan(18)
    robot.jeu.diriger(0, -1)
    robot.propulser()
    expect(robot.corps.vz).toBeLessThan(-18)
    expect(robot.corps.vy).toBeGreaterThan(0)
  })

  it('part là où il regarde : vers le ciel, ou vers le sol', () => {
    for (const [hausse, sens] of [[0.9, 1], [-0.9, -1]] as const) {
      const robot = enLAir()
      robot.jouer(0.1)
      robot.jeu.regarder(0, hausse)
      robot.propulser()
      expect(Math.sign(robot.corps.vy)).toBe(sens)
      expect(Math.abs(robot.corps.vy)).toBeGreaterThan(8)
    }
  })

  const toits = (loin: number, haut: number) =>
    new Robot({
      ...terrainVague(
        { forme: 'boite', x: 0, y: 0, z: 0, largeur: 20, hauteur: 20, profondeur: 80, matiere: 'mur' },
        { forme: 'boite', x: 0, y: 0, z: 40 + loin + 16, largeur: 20, hauteur: haut, profondeur: 32, matiere: 'mur' },
      ),
      depart: { x: 0, y: 20, z: 20, cap: 0 },
    })

  it('la pose sur le toit qu’il regarde, plus haut comme plus bas, et de l’autre côté de l’avenue', () => {
    for (const [loin, haut] of [[8, 20], [22, 20], [12, 30], [12, 12]] as const) {
      const robot = lance(toits(loin, haut))
      robot.jusqua(() => robot.corps.z > 36)
      robot.jeu.regarder(0, Math.atan2(haut - 21.5, loin))
      robot.propulser()
      expect(robot.jeu.pouvoirs.atterrissage?.y).toBeCloseTo(haut)
      robot.jusqua(() => robot.corps.auSol, 4)
      expect(robot.corps.y).toBeCloseTo(haut)
      expect(robot.corps.z).toBeLessThan(40 + loin + 4)
      robot.jouer(0.1)
      expect(robot.corps.vitesse).toBeGreaterThan(10)
    }
  })

  it('en l’air, elle peut recommencer, mais elle monte de moins en moins', () => {
    const robot = enLAir(60)
    robot.jouer(0.2)
    const montees: number[] = []
    for (let i = 0; i < 5; i++) {
      robot.propulser()
      montees.push(robot.corps.vy)
      robot.jouer(0.5)
    }
    expect(robot.explosions).toHaveLength(5)
    expect(montees[4]!).toBeLessThan(montees[0]!)
    expect(montees[4]!).toBeGreaterThan(0)
    robot.jusqua(() => robot.corps.auSol, 12)
    robot.jouer(1)
    expect(robot.jeu.pouvoirs.tirs).toBe(0)
  })
})

describe('la charge', () => {
  const charge = (robot: Robot): Robot => {
    robot.jeu.garder('charge', true)
    robot.jeu.diriger(0, 1)
    return robot
  }

  it('la jette en avant, et tient sa vitesse par à-coups', () => {
    const robot = charge(new Robot())
    robot.jouer(0.1)
    expect(robot.corps.vitesse).toBeGreaterThan(15)
    robot.jouer(0.9)
    const vitesses: number[] = []
    const { z } = robot.corps
    robot.jouer(2, () => vitesses.push(robot.corps.vitesse))
    expect((robot.corps.z - z) / 2).toBeCloseTo(21, -0.5)
    expect(Math.max(...vitesses) - Math.min(...vitesses)).toBeGreaterThan(1.5)
    expect(robot.explosions.filter((genre) => genre === 'charge').length).toBeGreaterThan(4)
  })

  it('monte une façade par bonds, et s’envole au bout', () => {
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

  it('lâchée, elle se remet à courir', () => {
    const robot = charge(new Robot()).jouer(1)
    robot.jeu.garder('charge', false)
    robot.jouer(1)
    expect(robot.jeu.mouvement).toBe('course')
    expect(robot.corps.vitesse).toBeLessThan(14.6)
  })
})

describe('le vol', () => {
  it('Espace gardé en l’air la fait monter, un temps seulement', () => {
    const robot = enLAir()
    robot.jouer(0.3)
    robot.jeu.presser('saut')
    robot.jeu.garder('saut', true)
    robot.jusqua(() => robot.jeu.mouvement === 'vol', 0.4)
    const { y } = robot.corps
    robot.jusqua(() => robot.jeu.mouvement !== 'vol', 3)
    expect(robot.corps.y - y).toBeGreaterThan(5)
    expect(robot.corps.y - y).toBeLessThan(10)
    robot.jouer(1.5)
    expect(robot.corps.vy).toBeLessThan(-10)
  })

  it('un appui bref reste un second saut', () => {
    const robot = enLAir()
    robot.jouer(0.3)
    robot.garderLeSaut(0.06)
    robot.pas()
    expect(robot.jeu.mouvement).toBe('second saut')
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
