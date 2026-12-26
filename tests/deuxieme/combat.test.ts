import { expect, it } from 'vitest'
import { hasard } from '../../src/commun/maths'
import { LONGUEUR, LOURDS, TOUS_LES_COUPS } from '../../src/persos/deuxieme/simulation/combat/coups'
import type { Evenement } from '../../src/persos/deuxieme/simulation/evenements'
import type { Mannequin } from '../../src/simulation/adversaires/mannequin'
import { PAS } from '../../src/simulation/horloge'
import type { Element } from '../../src/ville/elements'
import { salleEssai } from '../../src/ville/salle-essai'
import { Robot, terrainVague } from './robots'

/** Tournée vers +z, et des mannequins posés là, en mètres devant elle et à sa gauche. Ils ne se défendent pas. */
function face(places: readonly (readonly [devant: number, gauche?: number])[], ...elements: Element[]): Robot {
  const robot = new Robot({ ...terrainVague(...elements), mannequins: places.map(([z, x = 0]) => ({ x, y: 0, z, cap: 180 })) })
  robot.corps.placer(0, 0, 0, 0)
  robot.jeu.regarder(0, 0)
  Object.assign(robot.reglages.adversaires, { attaque: 0, parade: 0 })
  return robot
}

const lui = ({ jeu }: Robot, n = 0): Mannequin => jeu.adversaires.mannequins[n]!
type Touche = Extract<Evenement, { nom: 'touché' }>

/** Presse sans arrêt, tour à tour, jusqu'à ce que `combien` coups aient touché. Rend chacun, et le temps depuis le précédent. Les petits coups d'une rafale ne comptent pas. */
function marteler(robot: Robot, touches: readonly ('poings' | 'pieds')[], combien: number): { coup: Touche; temps: number }[] {
  const vus: { coup: Touche; temps: number }[] = []
  let depuis = 0
  robot.jusqua(() => {
    robot.jeu.presser(touches[vus.length % touches.length]!)
    depuis += PAS
    for (const evenement of robot.relever()) {
      if (evenement.nom !== 'touché' || evenement.leger) continue
      vus.push({ coup: evenement, temps: depuis })
      depuis = 0
    }
    return vus.length >= combien
  }, 8)
  return vus
}

it.each([[['poings']], [['pieds']], [['poings', 'pieds']], [['pieds', 'pieds', 'poings']]] as const)('enchaîne %j sans jamais ralentir, d’un côté puis de l’autre, et finit l’autre au dernier coup', (touches) => {
  const robot = face([[1.4]])
  const vus = marteler(robot, touches, LONGUEUR)
  expect(vus[0]!.temps).toBeLessThan(0.21)
  for (const { temps } of vus.slice(1)) {
    expect(temps).toBeGreaterThan(0.3)
    expect(temps).toBeLessThan(0.6)
  }
  vus.forEach(({ coup }, i) => expect(coup.aGauche).toBe(i % 2 === 1))
  expect(new Set(vus.map(({ coup }) => coup.coup.nom)).size).toBe(LONGUEUR)
  expect(lui(robot).fini).toBe(true)
})

it('contre quelqu’un de la bande, un enchaînement entier le met K.-O. pour de bon, et à bout le premier coup venu le finit', () => {
  const bande = (): Robot => {
    const robot = new Robot({ ...terrainVague(), mannequins: [{ x: 0, y: 0, z: 1.4, cap: 180, arme: 'batte' }] })
    robot.jeu.regarder(0, 0)
    Object.assign(robot.reglages.adversaires, { attaque: 0, parade: 0 })
    return robot
  }
  const robot = bande()
  marteler(robot, ['poings', 'pieds'], LONGUEUR)
  expect(lui(robot).vaincu).toBe(true)
  const autre = bande()
  lui(autre).vie = 0
  const [fin] = marteler(autre, ['poings'], 1)
  expect(fin!.coup.coup.nom).toBe('Ecrase')
  expect(lui(autre).vaincu).toBe(true)
})

it('donne tous ses coups au fil des enchaînements', () => {
  const noms = new Set<string>()
  for (const touche of ['poings', 'pieds'] as const) {
    const robot = face([[1.4]])
    for (let i = 0; i < 4; i++) {
      for (const { coup } of marteler(robot, [touche], LONGUEUR)) noms.add(coup.coup.nom)
      robot.jeu.adversaires.revenir()
      robot.corps.placer(0, 0, 0, 0)
    }
  }
  expect([...noms].sort()).toEqual(TOUS_LES_COUPS.filter(({ lourd }) => !lourd).map(({ nom }) => nom).sort())
})

it.each([['poings', 1], ['pieds', 8]] as const)('avec un appui un peu plus long sur %s, donne son coup lourd, qui l’envoie en l’air ou au loin', (touche, loin) => {
  const robot = face([[1.4]])
  const { jeu } = robot
  jeu.presser(touche)
  jeu.garder(touche, true)
  const vus: Evenement[] = []
  robot.jusqua(() => vus.push(...robot.relever()) > 0 && vus.some(({ nom }) => nom === 'touché'), 1)
  jeu.garder(touche, false)
  const coups = vus.filter((un): un is Touche => un.nom === 'touché')
  expect(coups.map(({ coup }) => coup.nom)).toEqual([LOURDS[touche].nom])
  let haut = 0
  robot.jouer(1, () => {
    haut = Math.max(haut, lui(robot).y)
  })
  if (touche === 'poings') expect(haut).toBeGreaterThan(2)
  else expect(lui(robot).z).toBeGreaterThan(loin)
})

it('d’un appui bref, ne donne jamais un coup lourd', () => {
  const robot = face([[1.4]])
  robot.jeu.presser('poings')
  robot.jeu.garder('poings', true)
  robot.jouer(0.08)
  robot.jeu.garder('poings', false)
  const [un] = marteler(robot, ['poings'], 1)
  expect(un!.coup.coup.lourd).toBeUndefined()
})

it.each([['poings', 1], ['pieds', 0]] as const)('au quatrième coup de %s, une explosion la fait passer dans le dos de l’autre', (touche, numero) => {
  const robot = face([[1.4]])
  for (let i = 0; i < numero; i++) {
    marteler(robot, [touche], LONGUEUR)
    robot.jouer(2)
    robot.jeu.adversaires.revenir()
    robot.corps.placer(0, 0, 0, 0)
  }
  marteler(robot, [touche], 3)
  expect(robot.corps.z).toBeLessThan(lui(robot).z)
  const [dos] = marteler(robot, [touche], 1)
  expect(dos!.coup.coup.contourne).toBe(true)
  expect(robot.corps.z).toBeGreaterThan(lui(robot).z)
})

it('dans une rafale, le travaille des deux mains avant le vrai coup, sans jamais le lâcher', () => {
  const robot = face([[1.4]])
  const rafale = TOUS_LES_COUPS.find(({ avant }) => avant)!
  const touches: Touche[] = []
  robot.jusqua(() => {
    robot.jeu.presser('poings')
    touches.push(...robot.relever().filter((un): un is Touche => un.nom === 'touché' && un.coup === rafale))
    return touches.some(({ leger }) => !leger)
  }, 4)
  expect(touches.map(({ leger }) => leger)).toEqual([true, true, false])
  expect(new Set(touches.map(({ aGauche }) => aGauche)).size).toBe(2)
  expect(Math.hypot(lui(robot).x - robot.corps.x, lui(robot).z - robot.corps.z)).toBeCloseTo(rafale.distance, 1)
})

it('frappe à la bonne distance, sur les pieds, et va chercher celui vers qui il pousse', () => {
  const robot = face([[3.5], [0, 4]])
  const [un] = marteler(robot, ['poings'], 1)
  const { corps, jeu } = robot
  expect(corps.auSol).toBe(true)
  expect(Math.hypot(lui(robot).x - corps.x, lui(robot).z - corps.z)).toBeCloseTo(un!.coup.coup.distance, 1)
  jeu.diriger(1, -0.5)
  robot.jouer(0.4)
  marteler(robot, ['poings'], 1)
  expect(corps.x).toBeGreaterThan(2)
})

it('avec la semelle, enfonce une garde que les poings ne passent pas', () => {
  const robot = face([[1.3]])
  lui(robot).seCouvrir()
  const [poing] = marteler(robot, ['poings'], 1)
  expect(poing!.coup.pare).toBe(true)
  expect(lui(robot).etat).toBe('couvert')
  const [pied] = marteler(robot, ['pieds'], 1)
  expect(pied!.coup.coup.nom).toBe('Semelle')
  expect(lui(robot).etat).toBe('ouvert')
})

it('avec R1, bondit contre un adversaire, sans aller plus loin, et frappe en arrivant', () => {
  const robot = face([[8]])
  const { jeu, corps } = robot
  robot.propulser()
  expect(jeu.mouvement).toBe('bond')
  expect(robot.explosions).toEqual(['bond'])
  jeu.presser('poings')
  const temps = robot.jusqua(() => jeu.mouvement === 'coup', 1)
  expect(temps).toBeLessThan(0.45)
  expect(corps.z).toBeGreaterThan(6)
  expect(corps.z).toBeLessThan(7.2)
  expect(corps.auSol).toBe(true)
  robot.jusqua(() => robot.relever().some(({ nom }) => nom === 'touché'), 0.4)
})

it('avec R1, ne se jette sur personne s’il regarde un toit, ni plus loin que son bond', () => {
  const leve = face([[8]])
  leve.jeu.regarder(0, 0.6)
  expect(leve.propulser().jeu.mouvement).toBe('propulsion')
  expect(face([[20]]).propulser().jeu.mouvement).toBe('propulsion')
})

it('dès que son coup a porté, repart d’un saut ou d’un bond, et esquive même avant', () => {
  const robot = face([[1.4], [7]])
  marteler(robot, ['poings'], 1)
  robot.jeu.pouvoirs.combat.demande = 0
  lui(robot).disparaitre()
  robot.jouer(0.12)
  expect(robot.propulser().jeu.mouvement).toBe('bond')
  const autre = face([[1.4]])
  autre.jeu.presser('poings')
  autre.jouer(0.05)
  autre.jeu.diriger(1, 0)
  autre.jeu.presser('glisse')
  autre.jouer(0.05)
  expect(autre.jeu.mouvement).toBe('glissade')
})

it('prend les coups : elle recule d’un pas, perd son enchaînement, et repart vite', () => {
  const robot = face([[1.4]])
  const { jeu, corps } = robot
  jeu.pouvoirs.encaisser(jeu, 0, -1)
  expect(jeu.mouvement).toBe('encaisser')
  robot.jusqua(() => jeu.mouvement === 'course', 0.4)
  expect(corps.z).toBeLessThan(-0.4)
  expect(corps.z).toBeGreaterThan(-1.5)
})

it('résiste à des robots qui frappent et bondissent n’importe comment, au milieu de tout le monde', () => {
  const ville = salleEssai()
  const vus = new Set<string>()
  for (let numero = 1; numero <= 24; numero++) {
    const robot = new Robot(ville)
    const { jeu, corps } = robot
    const tirage = hasard(numero * 31)
    const depart = ville.mannequins![Math.floor(tirage() * ville.mannequins!.length)]!
    corps.placer(depart.x, depart.y, depart.z - 3, 0)
    robot.jouer(20, (temps) => {
      if (Math.round(temps * 120) % 40 === 0) {
        const proche = jeu.adversaires.menace.plusProche(jeu, 30)
        const angle = proche && tirage() < 0.7 ? Math.atan2(proche.x - corps.x, proche.z - corps.z) : tirage() * 6.3
        jeu.diriger(Math.sin(angle), Math.cos(angle))
        jeu.regarder(angle, tirage() * 0.5 - 0.2)
      }
      if (tirage() < 0.05) jeu.presser(tirage() < 0.5 ? 'poings' : 'pieds')
      if (tirage() < 0.012) jeu.presser('propulsion')
      if (tirage() < 0.008) jeu.presser('saut')
      if (tirage() < 0.008) jeu.presser('glisse')
      jeu.garder('charge', Math.sin(temps + numero) > 0.8)
      vus.add(jeu.mouvement)
      const { x, y, z, vx, vy, vz } = corps
      expect([x, y, z, vx, vy, vz].every(Number.isFinite)).toBe(true)
      expect(jeu.mouvement === 'coup').toBe(jeu.pouvoirs.combat.frappe !== null)
      expect(jeu.mouvement === 'bond').toBe(jeu.pouvoirs.bond !== null)
    })
  }
  for (const nom of ['coup', 'bond', 'encaisser', 'glissade', 'saut', 'charge']) expect(vus).toContain(nom)
}, 60_000)
