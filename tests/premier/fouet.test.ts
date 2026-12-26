import { describe, expect, it } from 'vitest'
import { chercherUnBord } from '../../src/persos/premier/simulation/pouvoirs/bord'
import { PAS } from '../../src/simulation/horloge'
import type { Boite, Element } from '../../src/ville/elements'
import { salleEssai } from '../../src/ville/salle-essai'
import { Robot, terrainVague } from './robots'

/** Un immeuble qui commence à cette distance devant lui. */
const immeuble = (devant: number, haut: number): Boite => ({
  forme: 'boite', x: 0, y: 0, z: devant + 10, largeur: 20, hauteur: haut, profondeur: 20, matiere: 'mur',
})

/** Un robot qui court vers +z et regarde un point. */
function devant(vitesse: number, hausse: number, ...elements: Element[]): Robot {
  const robot = new Robot(terrainVague(...elements))
  const { corps, jeu } = robot
  corps.placer(0, 0, 0, 0)
  corps.vz = vitesse
  jeu.diriger(0, vitesse > 0 ? 1 : 0)
  jeu.regarder(0, hausse)
  return robot
}

function fouetter({ jeu }: Robot): void {
  jeu.presser('fouet')
  jeu.pas()
  expect(jeu.mouvement).toBe('fouet')
}

/** Attend que le fouet se décroche et le catapulte. Rend le temps passé. */
const partir = (robot: Robot): number => robot.jusqua(() => robot.jeu.mouvement === 'catapulte', 2)

/** Garde E pendant ce temps, au sol, et rend sa vitesse en partant, et de combien il a reculé. */
function tendre(robot: Robot, duree: number): { depart: number; recul: number } {
  robot.jeu.pouvoirs.gardes.fouet = true
  fouetter(robot)
  robot.jouer(duree)
  expect(robot.corps.auSol).toBe(true)
  robot.jeu.pouvoirs.gardes.fouet = false
  const recul = -robot.corps.z
  partir(robot)
  robot.pas()
  return { depart: Math.hypot(robot.corps.vitesse, robot.corps.vy), recul }
}

/** Presse Espace quand il lui reste ce temps à parcourir. */
function presserA(robot: Robot, reste: number): void {
  robot.jusqua(() => robot.jeu.pouvoirs.fouet.reste < reste, 3)
  robot.jeu.presser('saut')
  robot.jeu.ordres.sautGarde = true
}

describe('le fouet', () => {
  it('l’emmène sur le bord qu’il regarde, debout et en courant', () => {
    for (const [loin, haut] of [[8, 3], [12, 9], [16, 14], [6, 12]] as const) {
      const robot = devant(8, Math.atan2(haut - 1.4, loin), immeuble(loin, haut))
      const { corps, jeu } = robot
      fouetter(robot)
      const duree = partir(robot) + robot.jusqua(() => corps.auSol, 3)
      expect(duree).toBeLessThan(1.5)
      expect(corps.y, `bord à ${loin} m, haut de ${haut} m`).toBeCloseTo(haut, 2)
      expect(corps.z).toBeGreaterThan(loin)
      expect(corps.vitesse).toBeGreaterThan(7.5)
      robot.jouer(0.4)
      expect(jeu.mouvement).toBe('course')
      expect(jeu.pouvoirs.encre.gouttes).toBe(2)
    }
  })

  it('Espace au bon moment le propulse en un grand arc vers l’avant, un peu avant comme juste après', () => {
    for (const reste of [0.36, 0.12, 0.03, null]) {
      const robot = devant(8, 0.55, immeuble(12, 9))
      const { corps, jeu } = robot
      fouetter(robot)
      if (reste !== null) presserA(robot, reste)
      else {
        partir(robot)
        robot.jusqua(() => jeu.mouvement !== 'catapulte')
        robot.jouer(0.15)
        jeu.presser('saut')
      }
      robot.jusqua(() => robot.relever().some(({ nom }) => nom === 'propulsion'), 1)
      // Bien plus vers l'avant que vers le haut, sans filer à plat.
      expect(corps.vitesse).toBeGreaterThan(25)
      expect(corps.vy / corps.vitesse).toBeGreaterThan(0.3)
      expect(corps.vy / corps.vitesse).toBeLessThan(0.5)
      expect([jeu.sautsEnLAir, jeu.pouvoirs.jets]).toEqual([1, robot.jeu.pouvoirs.reglages.planer.duree])
      jeu.ordres.sautGarde = false
      const [y, z] = [corps.y, corps.z]
      let haut = 0
      robot.jusqua(() => {
        haut = Math.max(haut, corps.y - y)
        return corps.y < y && corps.vy < 0
      }, 3)
      expect(haut).toBeGreaterThan(4)
      expect(haut).toBeLessThan(6.5)
      expect(corps.z - z).toBeGreaterThan(28)
    }
  })

  it('sans direction, la propulsion file là où le fouet l’emmenait ; sinon, là où il pousse', () => {
    for (const [x, z] of [[0, 0], [1, 0], [-0.7, 0.7]] as const) {
      const robot = devant(8, 0.55, immeuble(12, 9))
      const { corps, jeu } = robot
      fouetter(robot)
      presserA(robot, 0.1)
      jeu.diriger(x, z)
      robot.jusqua(() => jeu.mouvement === 'fusée', 1)
      const voulu = x === 0 && z === 0 ? 0 : Math.atan2(x, z)
      expect(corps.direction).toBeCloseTo(voulu, 1)
      expect(corps.vitesse).toBeGreaterThan(25)
    }
  })

  it('ne s’enchaîne pas en martelant : une fois arrivé, il se reforme d’abord', () => {
    const robot = devant(8, 0.35, immeuble(20, 6), { ...immeuble(70, 14), profondeur: 30, z: 85 })
    const { corps, jeu } = robot
    const departs: number[] = []
    let temps = 0
    robot.jusqua(() => {
      jeu.diriger(0, 1)
      jeu.regarder(0, 0.3)
      jeu.presser('fouet')
      if (robot.relever().some((evenement) => evenement.nom === 'fouet' && evenement.genre === 'accrochée')) departs.push(temps)
      temps += PAS
      return departs.length > 1 || corps.z > 80
    }, 8)
    // Le premier vol dure plus d'une demi-seconde. Il ne repart qu'après, une fois le fouet reformé.
    expect(departs[1]! - departs[0]!).toBeGreaterThan(0.5 + robot.jeu.pouvoirs.reglages.grappins.attente)
  })

  it('pressé un peu trop tôt, il part dès qu’il est prêt ; bien trop tôt, il le dit', () => {
    const { attente } = new Robot().jeu.pouvoirs.reglages.grappins
    for (const [avant, part] of [[0.25, true], [0.45, false]] as const) {
      const robot = devant(0, 0.4, immeuble(12, 6))
      const { jeu } = robot
      jeu.pouvoirs.depuisFouet = attente - avant
      jeu.presser('fouet')
      if (!part) expect(robot.relever()).toContainEqual({ nom: 'fouet', genre: 'pas prête' })
      robot.jouer(0.65)
      expect(robot.relever().some((evenement) => evenement.nom === 'fouet' && evenement.genre === 'accrochée')).toBe(part)
    }
  })

  it('se décroche dès qu’il part : en vol, il saute, ou va ailleurs', () => {
    const envole = (): Robot => {
      const robot = devant(8, 0.35, immeuble(24, 10))
      fouetter(robot)
      partir(robot)
      expect(robot.relever()).toContainEqual({ nom: 'fouet', genre: 'lâchée' })
      robot.jouer(0.3)
      expect(robot.jeu.mouvement).toBe('catapulte')
      return robot
    }
    const saute = envole()
    saute.jeu.presser('saut')
    saute.pas()
    expect(saute.jeu.mouvement).toBe('second saut')
    saute.jusqua(() => saute.corps.auSol, 4)
    expect(saute.corps.y).toBeCloseTo(10, 2)

    const revient = envole()
    revient.jeu.diriger(0, -1)
    revient.jusqua(() => revient.jeu.mouvement !== 'catapulte', 0.1)
    revient.jusqua(() => revient.corps.vz < 0, 2)
  })

  it('part d’un coup, comme un élastique, puis ralentit, à peine en cloche', () => {
    const robot = devant(0, 0.4, immeuble(20, 9))
    const { corps, jeu } = robot
    fouetter(robot)
    // Le temps du coup de bras, il n'est pas encore parti.
    expect(partir(robot)).toBeGreaterThan(0.15)
    expect(corps.y).toBe(0)
    robot.pas()
    const depart = Math.hypot(corps.vitesse, corps.vy)
    let dessus = 0
    robot.jusqua(() => {
      dessus = Math.max(dessus, corps.y - (corps.z / 19.6) * 9.1)
      return jeu.mouvement !== 'catapulte' || jeu.pouvoirs.fouet.reste < 0.02
    }, 3)
    expect(Math.hypot(corps.vitesse, corps.vy)).toBeLessThan(depart * 0.65)
    expect(dessus).toBeGreaterThan(0.6)
    expect(dessus).toBeLessThan(2)
  })

  it('E gardé au sol tend plus : il recule, puis part plus fort, et va plus loin', () => {
    const [court, long] = [0.05, 1.3].map((duree) => {
      const robot = devant(0, 0.4, immeuble(20, 9))
      const { depart, recul } = tendre(robot, duree)
      robot.jusqua(() => robot.corps.auSol, 3)
      expect(robot.corps.y).toBeCloseTo(9, 2)
      return { depart, recul, arrivee: robot.corps.z }
    })
    expect(long!.recul).toBeGreaterThan(0.4)
    expect(long!.depart).toBeGreaterThan(court!.depart * 1.2)
    expect(long!.arrivee).toBeGreaterThan(court!.arrivee + 4)
  })

  it('ne recule pas dans le vide, et ne tend pas plus en l’air', () => {
    const robot = devant(0, 0.2, immeuble(20, 9), { ...immeuble(0, 5), profondeur: 1.2, z: 0 })
    const { corps } = robot
    corps.placer(0, 5, 0.4, 0)
    tendre(robot, 2)
    expect(corps.y).toBeGreaterThan(5)

    const vole = devant(0, 0.2, immeuble(20, 9))
    vole.corps.y = 8
    vole.corps.quitterLeSol()
    vole.jeu.pouvoirs.gardes.fouet = true
    fouetter(vole)
    expect(partir(vole)).toBeLessThan(0.3)
    expect(vole.jeu.pouvoirs.fouet.charge).toBe(0)
  })

  it('attrape une barre, et s’y balance', () => {
    const robot = devant(0, 0.4, { forme: 'barre', x: 0, y: 6, z: 10, longueur: 4, rayon: 0.05, matiere: 'corail' })
    fouetter(robot)
    robot.jusqua(() => robot.jeu.mouvement === 'barre', 2)
  })

  it('ne traverse pas les murs, et ne part pas s’il n’y a rien', () => {
    const cache = devant(0, 0.3, immeuble(18, 6), { ...immeuble(6, 30), profondeur: 1, z: 6 })
    expect(chercherUnBord(cache.jeu)?.y ?? 30).not.toBe(6)
    const vide = devant(0, 0)
    vide.jeu.presser('fouet')
    expect(vide.relever().at(-1)).toEqual({ nom: 'fouet', genre: 'ratée' })
    vide.jouer(0.3)
    expect(vide.jeu.mouvement).toBe('course')
  })

  it('Ctrl le lâche en route', () => {
    const robot = devant(8, 0.55, immeuble(14, 9))
    fouetter(robot)
    partir(robot)
    robot.jouer(0.1)
    robot.jeu.ordres.glisseGarde = true
    robot.pas()
    expect(['envol', 'chute']).toContain(robot.jeu.mouvement)
  })

  it('trouve un bord depuis presque partout dans la salle d’essai', () => {
    const robot = new Robot(salleEssai())
    const { corps, jeu } = robot
    let trouves = 0
    for (let i = 0; i < 48; i++) {
      corps.placer([-20, 0, 12][i % 3]!, 0, [-15, 5, 25, 45][Math.floor(i / 3) % 4]!, 0)
      jeu.regarder((Math.floor(i / 12) * Math.PI) / 2, 0.1)
      if (chercherUnBord(jeu)) trouves++
    }
    expect(trouves).toBeGreaterThan(30)
  })
})
