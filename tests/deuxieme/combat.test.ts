import { expect, it } from 'vitest'
import { hasard } from '../../src/commun/maths'
import { COUPS_ENCHAINES, LONGUEUR, LOURDS } from '../../src/persos/deuxieme/simulation/combat/coups'
import { ECRASENT, EN_VOL } from '../../src/persos/deuxieme/simulation/combat/coups-en-vol'
import { TOUS_LES_ELANCES } from '../../src/persos/deuxieme/simulation/combat/coups-elances'
import { TOUS_LES_CONTRES } from '../../src/persos/deuxieme/simulation/combat/coups-de-contre'
import { TOUS_EN_L_AIR } from '../../src/persos/deuxieme/simulation/combat/coups-en-l-air'
import { TOUTES_LES_ESQUIVES } from '../../src/persos/deuxieme/simulation/combat/esquive'
import { DESSINEES } from '../../src/persos/deuxieme/simulation/combat/gestes-d-esquive'
import { CIBLE } from '../../src/ville/objets-libres'
import { salleEssai } from '../../src/ville/salle-essai'
import { appuyer, face, faceALaBande, lui, marteler, type Touche } from './face-a-face'
import { Robot } from './robots'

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
  const robot = faceALaBande()
  marteler(robot, ['poings', 'pieds'], LONGUEUR)
  expect(lui(robot).vaincu).toBe(true)
  const autre = faceALaBande()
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
      robot.jouer(1)
      robot.jeu.adversaires.revenir()
      robot.corps.placer(0, 0, 0, 0)
    }
  }
  expect([...noms].sort()).toEqual(COUPS_ENCHAINES.filter(({ lourd }) => !lourd).map(({ nom }) => nom).sort())
})

it.each(['poings', 'pieds'] as const)('avec un appui un peu plus long sur %s, donne son coup lourd, qui l’envoie en l’air ou au loin', (touche) => {
  const robot = face([[1.4]])
  expect(appuyer(robot, touche).coup).toBe(LOURDS[touche])
  let haut = 0
  robot.jouer(1, () => {
    haut = Math.max(haut, lui(robot).y)
  })
  if (touche === 'poings') expect(haut).toBeGreaterThan(2.5)
  else expect(lui(robot).z).toBeGreaterThan(10)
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
  const rafale = COUPS_ENCHAINES.find(({ avant }) => avant)!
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
  expect(autre.jeu.mouvement).toBe('esquive')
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
  // Celui des caisses est tout seul dans son coin : ils partent de là où l'on se bat.
  const entiere = salleEssai()
  const ville = { ...entiere, mannequins: entiere.mannequins!.filter(({ x, z }) => x !== CIBLE.x || z !== CIBLE.z) }
  const vus = new Set<string>()
  for (let numero = 1; numero <= 112; numero++) {
    const robot = new Robot(ville)
    const { jeu, corps } = robot
    // Certains se battent avec le nouveau Carré et les tirs, les autres avec les anciens coups, qu'un réglage redonne.
    jeu.pouvoirs.reglages.combat.boxe = numero % 3 === 0 ? 1 : 0
    const [tirage, reflexe] = [hasard(numero * 31), hasard(numero * 53)]
    // Quand un coup arrive, l'un le contre, l'autre s'écarte.
    const seSauver = numero % 2 === 0 ? 'glisse' : 'contre'
    const depart = ville.mannequins![Math.floor(tirage() * ville.mannequins!.length)]!
    corps.placer(depart.x, depart.y, depart.z - 3, 0)
    // Elle les fait à tour de rôle : chacun commence par un autre.
    const { combat } = jeu.pouvoirs
    const premier = Math.floor(numero / 2) % combat.contres.length
    // Pareil pour ses combos en l'air : chacun commence plus loin dans l'arbre.
    const { arbre } = combat as unknown as { arbre: { tirer(): unknown } }
    for (let i = numero % 8; i > 0; i--) arbre.tirer()
    combat.contres = [...combat.contres.slice(premier), ...combat.contres.slice(0, premier)]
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
      if (reflexe() < (jeu.adversaires.menace.reste < 0.25 ? 0.12 : 0.006)) jeu.presser(seSauver)
      const seCouvre = Math.sin(1.7 * temps + numero) > 0.8
      jeu.garder('contre', seCouvre)
      // Les deux ensemble, elle s'éclipse, loin des autres : ceux qui contrent restent se battre.
      jeu.garder('charge', Math.sin(temps + numero) > 0.6 && !(seCouvre && seSauver === 'contre'))
      for (const touche of ['poings', 'pieds']) jeu.garder(touche, Math.sin(3 * temps + numero) > 0.2)
      vus.add(jeu.mouvement)
      if (jeu.pouvoirs.combat.frappe) vus.add(jeu.pouvoirs.combat.frappe.coup.nom)
      if (jeu.pouvoirs.combat.esquive) vus.add(jeu.pouvoirs.combat.esquive.geste.nom)
      const { x, y, z, vx, vy, vz } = corps
      expect([x, y, z, vx, vy, vz].every(Number.isFinite)).toBe(true)
      expect(['coup', 'emporter', 'pouvoir', 'déflagration'].includes(jeu.mouvement)).toBe(jeu.pouvoirs.combat.frappe !== null)
      if (jeu.pouvoirs.combat.emporte) expect(jeu.mouvement).toBe('emporter')
      expect(jeu.mouvement === 'bond').toBe(jeu.pouvoirs.bond !== null)
      expect(jeu.mouvement === 'garde').toBe(jeu.pouvoirs.combat.garde !== null)
      expect(jeu.mouvement === 'esquive').toBe(jeu.pouvoirs.combat.esquive !== null)
    })
  }
  for (const nom of ['coup', 'bond', 'garde', 'encaisser', 'esquive libre', 'saut', 'charge', ...[...TOUS_EN_L_AIR, ...EN_VOL, ...ECRASENT, ...TOUS_LES_ELANCES, ...TOUS_LES_CONTRES, ...TOUTES_LES_ESQUIVES.filter((une) => !DESSINEES.includes(une))].map((un) => un.nom)]) expect(vus).toContain(nom)
}, 120_000)
