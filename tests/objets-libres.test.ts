import { describe, expect, it } from 'vitest'
import { Physique } from '../src/simulation/physique/physique'
import { Terrain } from '../src/simulation/terrain'
import { BIDONS, BOULE, CAISSES, CIBLE, COLONNES, MURET, objetsLibres, PANTIN, TOUR, VITRINE, VOITURE, ZONE } from '../src/ville/objets-libres'
import { salleEssai } from '../src/ville/salle-essai'
import { pourChaquePerso, RobotDe } from './robots'
import { Pouvoirs } from '../src/simulation/pouvoirs'
import type { Souffle } from '../src/simulation/physique/monde'

const { rues: _, metro: __, ...VILLE } = salleEssai()

/** Un robot dans la zone, le moteur déjà chargé. */
async function dansLaZone(x: number, z: number, cap = 0, robot = new RobotDe(new Pouvoirs(), { ...VILLE, mannequins: [] })) {
  robot.corps.placer(x, 0, z, (cap * Math.PI) / 180)
  const physique = robot.jeu.physique!
  await physique.charger()
  robot.pas()
  expect(physique.eveillee).toBe(true)
  return { robot, physique, jeu: robot.jeu }
}

const { objets, ensembles } = VILLE.libre!
const [LE_MURET, LA_VITRINE] = [0, 1]
const place = (physique: Physique, n: number) => [...physique.places.subarray(n * 7, n * 7 + 3)] as [number, number, number]
/** De combien un objet a bougé depuis le départ. */
const deplace = (physique: Physique, n: number) => {
  const [x, y, z] = place(physique, n)
  return Math.hypot(x - objets[n]!.x, y - objets[n]!.y, z - objets[n]!.z)
}
/** Ceux qui sont rangés à moins de cette distance d'un endroit. */
const autour = ({ x, z }: { x: number; z: number }, rayon: number) => objets.flatMap((objet, n) => (Math.hypot(objet.x - x, objet.z - z) < rayon ? [n] : []))
const souffle = (x: number, y: number, z: number, vitesse: number, vers?: Souffle['vers'], rayon = 1.3): Souffle => ({ x, y, z, rayon, vitesse, ...(vers && { vers }) })

describe('les objets libres', () => {
  it('ne chargent rien tant qu’on est loin, puis une seule fois', async () => {
    const [terrain, robot] = [new Terrain(VILLE.elements), new RobotDe(new Pouvoirs(), VILLE)]
    let fois = 0
    const physique = new Physique(VILLE.libre!, terrain, async () => {
      fois++
      throw new Error('hors ligne')
    })
    robot.corps.placer(0, 0, -14, 0)
    physique.avancer(robot.jeu, 1 / 120)
    expect(fois).toBe(0)
    robot.corps.placer(-13, 0, 25, 0)
    for (let i = 0; i < 10; i++) physique.avancer(robot.jeu, 1 / 120)
    // Sans moteur, tout reste debout, et le jeu continue.
    await physique.charger()
    physique.avancer(robot.jeu, 1 / 120)
    expect(fois).toBe(1)
    expect(physique.eveillee).toBe(false)
    expect(physique.gene(robot.corps).length).toBe(ensembles.length + 1)
  })

  it('tiennent debout tout seuls : rien ne glisse ni ne s’écroule', async () => {
    const { robot, physique, jeu } = await dansLaZone(-13, 32)
    robot.jouer(6)
    for (let n = 0; n < objets.length; n++) expect(deplace(physique, n), `objet ${n} ${objets[n]!.forme.genre} ${objets[n]!.x} ${objets[n]!.z}`).toBeLessThan(0.12)
    expect(physique.defaits.some(Boolean)).toBe(false)
    expect(jeu.relever().map(({ nom }) => nom)).not.toContain('fracas')
    // Et tout finit par dormir.
    robot.jouer(6)
    expect([...physique.remue].filter(Boolean).length).toBeLessThan(15)
  })

  it('le perso bouscule les caisses en courant dedans', async () => {
    const { robot, physique } = await dansLaZone(CAISSES.x, CAISSES.z - 3)
    robot.jeu.diriger(0, 1)
    robot.jouer(1.2)
    expect(robot.corps.z).toBeGreaterThan(CAISSES.z)
    expect(autour(CAISSES, 1.7).filter((n) => deplace(physique, n) > 0.5).length).toBeGreaterThan(3)
  })

  it('le muret l’arrête, puis un coup l’ouvre', async () => {
    const { robot, physique, jeu } = await dansLaZone(MURET.x, MURET.z - 2)
    const barre = () => jeu.terrain.mur(MURET.x, MURET.z - 0.4, 0.32, 0.45, 1.7) !== null
    expect(barre()).toBe(true)
    jeu.souffler(souffle(MURET.x, 0.95, MURET.z - 0.3, 9, [0, 0, 1]))
    robot.jouer(1.5)
    expect(physique.defaits[LE_MURET]).toBe(true)
    expect(barre()).toBe(false)
    jeu.diriger(0, 1)
    robot.jouer(1.2)
    expect(robot.corps.z).toBeGreaterThan(MURET.z + 1)
  })

  it('la vitrine casse sous un coup, pas sous une caresse, et ses éclats restent sur la terrasse', async () => {
    const { robot, physique, jeu } = await dansLaZone(VITRINE.x, VITRINE.z - 1.5)
    jeu.souffler(souffle(VITRINE.x, 1, VITRINE.z - 0.2, 2, [0, 0, 1]))
    expect(physique.defaits[LA_VITRINE]).toBe(false)
    jeu.souffler(souffle(VITRINE.x, 1, VITRINE.z - 0.2, 5, [0, 0, 1]))
    expect(jeu.relever().map(({ nom }) => nom)).toContain('vitrine')
    robot.jouer(3)
    const { de, a } = ensembles[LA_VITRINE]!
    for (let n = de; n < a; n++) {
      const [, y] = place(physique, n)
      expect(y).toBeGreaterThan(-0.05)
      expect(y).toBeLessThan(1)
    }
  })

  it('lancé assez vite, il passe à travers la vitrine sans ralentir', async () => {
    const { robot, physique, jeu } = await dansLaZone(VITRINE.x, VITRINE.z - 2)
    jeu.diriger(0, 1)
    jeu.elan = 1
    robot.corps.vz = 11
    robot.jouer(0.5)
    expect(physique.defaits[LA_VITRINE]).toBe(true)
    expect(robot.corps.z).toBeGreaterThan(VITRINE.z + 1)
    expect(robot.corps.vitesse).toBeGreaterThan(8)
  })

  it('une colonne cassée laisse tomber la poutre', async () => {
    const { robot, physique, jeu } = await dansLaZone(COLONNES.x, COLONNES.z - 2)
    const poutre = objets.findIndex(({ y, x }) => y > COLONNES.haut && x === COLONNES.x)
    jeu.souffler(souffle(COLONNES.x + COLONNES.ecart, 1, COLONNES.z - 0.4, 7, [0, 0, 1]))
    robot.jouer(2.5)
    expect(place(physique, poutre)[1]).toBeLessThan(COLONNES.haut)
    expect(deplace(physique, poutre)).toBeGreaterThan(0.5)
  })

  it('la boule lancée renverse la tour', async () => {
    const { robot, physique, jeu } = await dansLaZone(BOULE.x + 2.5, BOULE.z - 1)
    jeu.souffler(souffle(BOULE.x + 0.7, 1.6, BOULE.z, 9, [-1, 0, 0]))
    robot.jouer(3)
    expect(autour(TOUR, 0.8).filter((n) => deplace(physique, n) > 0.5).length).toBeGreaterThan(8)
    // Elle pend toujours au bout de sa chaîne.
    const [x, y, z] = place(physique, objets.findIndex(({ forme }) => forme.genre === 'boule'))
    expect(Math.hypot(x - BOULE.x, y - BOULE.haut, z - BOULE.z)).toBeCloseTo(BOULE.chaine, 1)
  })

  it('la voiture poussée descend le tremplin et finit dans les bidons', async () => {
    const { robot, physique, jeu } = await dansLaZone(VOITURE.x, VOITURE.z - 3)
    jeu.souffler(souffle(VOITURE.x + 1.9, VOITURE.haut + 0.7, VOITURE.z, 7, [-1, 0, 0]))
    robot.jouer(6)
    const voiture = objets.findIndex(({ forme }) => forme.genre === 'voiture')
    expect(place(physique, voiture)[0]).toBeLessThan(BIDONS.x + 3)
    expect(place(physique, voiture)[1]).toBeLessThan(0.3)
    expect(autour(BIDONS, 2).filter((n) => deplace(physique, n) > 0.4).length).toBeGreaterThan(0)
  })

  it('le pantin se balance au bout de sa corde, puis un gros coup le décroche', async () => {
    const { robot, physique, jeu } = await dansLaZone(PANTIN.x, PANTIN.z - 2)
    const tete = objets.findIndex(({ x, z, y }) => x === PANTIN.x && z === PANTIN.z && Math.abs(y - 2.03) < 0.01)
    jeu.souffler(souffle(PANTIN.x, 1.3, PANTIN.z - 0.4, 5, [0, 0, 1]))
    robot.jouer(4)
    expect(place(physique, tete)[1]).toBeGreaterThan(1.7)
    jeu.souffler(souffle(PANTIN.x, 1.3, PANTIN.z - 0.4, 11, [0, 0, 1]))
    robot.jouer(4)
    expect(place(physique, tete)[1]).toBeLessThan(0.8)
  })

  it('R remet tout en place', async () => {
    const { robot, physique, jeu } = await dansLaZone(VITRINE.x, VITRINE.z - 1.5)
    jeu.souffler(souffle(VITRINE.x, 1, VITRINE.z - 0.2, 14, undefined, 6))
    robot.jouer(1)
    const { version } = physique
    jeu.revenir()
    expect(physique.version).toBeGreaterThan(version)
    expect(physique.defaits.some(Boolean)).toBe(false)
    for (let n = 0; n < objets.length; n++) expect(deplace(physique, n)).toBeLessThan(1e-5)
  })

  it('loin de la zone, rien ne tourne, et tout se range', async () => {
    const { robot, physique, jeu } = await dansLaZone(VITRINE.x, VITRINE.z - 1.5)
    jeu.souffler(souffle(VITRINE.x, 1, VITRINE.z - 0.2, 9))
    robot.jouer(0.5)
    robot.corps.placer(10, 0, -14, 0)
    robot.pas()
    expect(physique.eveillee).toBe(false)
    expect(physique.defaits.some(Boolean)).toBe(false)
  })

  it('un adversaire projeté renverse les caisses', async () => {
    const robot = new RobotDe(new Pouvoirs(), { ...VILLE, mannequins: [CIBLE] })
    const { physique, jeu } = await dansLaZone(CIBLE.x, CIBLE.z - 1.2, 0, robot)
    jeu.adversaires.mannequins[0]!.recevoir({ genre: 'projette', plie: true, pousse: 15, monte: 3 }, 0, 1, 0.05, 1)
    robot.jouer(1.5)
    expect(autour(CAISSES, 1.7).filter((n) => deplace(physique, n) > 0.4).length).toBeGreaterThan(2)
  })

  it('leur terrain ne gêne aucun des passages de la terrasse', () => {
    const { elements } = objetsLibres()
    for (const { x, z } of elements) {
      expect(x).toBeGreaterThan(ZONE.x[0] - 1)
      expect(x).toBeLessThan(ZONE.x[1] + 1)
      expect(z).toBeLessThan(ZONE.z[1])
    }
  })
})

pourChaquePerso((Robot) => {
  it('n’importe comment au milieu des objets, il ne se coince pas et ne sort pas du sol', async () => {
    const robot = new Robot({ ...VILLE, mannequins: [CIBLE] })
    await dansLaZone(-13, 38, 0, robot as unknown as RobotDe)
    const { jeu, corps } = robot
    let [angle, graine] = [0, 7]
    const tirer = () => ((graine = (graine * 16807) % 2147483647) / 2147483647)
    const actions = ['saut', 'glisse', 'dash', 'frappe', 'arme', 'poings', 'pieds', 'propulsion', 'rail', 'fouet', 'contre']
    robot.jouer(25, (temps) => {
      if (Math.round(temps * 120) % 40 === 0) {
        // Il reste dans le coin.
        angle = Math.hypot(corps.x + 13, corps.z - 41) > 11 ? Math.atan2(-13 - corps.x, 41 - corps.z) : tirer() * 6.28
        jeu.diriger(Math.sin(angle), Math.cos(angle))
        jeu.regarder(angle, 0)
      }
      if (tirer() < 0.05) jeu.presser(actions[Math.floor(tirer() * actions.length)]!)
      expect([corps.x, corps.y, corps.z, corps.vx, corps.vy, corps.vz].every(Number.isFinite)).toBe(true)
      expect(corps.y).toBeGreaterThan(-0.01)
    })
    expect([...jeu.physique!.places].every(Number.isFinite)).toBe(true)
  })
})
