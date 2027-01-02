import { appendFileSync, writeFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { COMBOS, COUPS_PAR_COMBO, GESTES_DE_BOXE, TRIANGLES } from '../../src/persos/deuxieme/simulation/combat/coups-de-boxe'
import { Arbre, CHEMINS, depuisLeSol, ECRASENT, EN_VOL, GESTES_EN_VOL } from '../../src/persos/deuxieme/simulation/combat/coups-en-vol'
import { face, faceALaBande, lui, marteler } from './face-a-face'
import { plusSec, filmer } from './filmer'
import { salleEssai } from '../../src/ville/salle-essai'

function enBoxe(...places: [number, number?][]) {
  const robot = face(places.length ? places : [[1.4]])
  robot.jeu.pouvoirs.reglages.combat.boxe = 1
  return robot
}
type Robot = ReturnType<typeof enBoxe>

/** Un combo entier, puis tout est remis en place, et l'autre aussi. `tourne` : de combien de degrés elle est passée autour de lui. */
function unCombo(robot: Robot, lequel = 0, loin = 1.4) {
  robot.jeu.pouvoirs.reglages.combat.lequel = lequel
  robot.corps.placer(0, 0, 0, 0)
  robot.jeu.pouvoirs.combat.oublier()
  lui(robot).arriver(0, 0, loin, Math.PI)
  robot.relever()
  const vus = marteler(robot, ['poings'], 4)
  const { dx, dz } = vus[3]!.coup
  robot.jouer(0.8)
  return { nom: COMBOS.find(({ coups }) => coups.every((coup, i) => coup === vus[i]!.coup.coup))?.nom, vus, temps: vus.map(({ temps }) => temps), tourne: Math.abs((Math.atan2(dx, dz) * 180) / Math.PI) }
}

it.each(COMBOS.map(({ nom }, i) => [nom, i + 1] as const))('%s : quatre coups, du bon côté, et le dernier l’envoie au tapis', (nom, lequel) => {
  const robot = enBoxe()
  const combo = unCombo(robot, lequel)
  expect(combo.nom).toBe(nom)
  for (const { coup } of combo.vus) expect(coup.aGauche).toBe(coup.coup.boxe!.cote === 'G')
  expect(lui(robot).surSesPieds).toBe(false)
})

it('les mélange : les quatre passent avant qu’un ne revienne, et jamais deux fois de suite le même', () => {
  const robot = enBoxe()
  const noms = Array.from({ length: 16 }, () => unCombo(robot).nom)
  for (let i = 0; i < 16; i += 4) expect(new Set(noms.slice(i, i + 4)).size).toBe(4)
  noms.forEach((nom, i) => expect(nom).not.toBe(noms[i - 1]))
})

it('touche vite, et chaque combo a son rythme', () => {
  const robot = enBoxe()
  const tous = COMBOS.map((_, i) => unCombo(robot, i + 1))
  if (process.env['DIRE']) writeFileSync(process.env['DIRE'], tous.map(({ nom, temps, tourne }) => `${nom} : ${temps.map((t) => t.toFixed(3)).join(' ')}, tourne de ${tourne.toFixed(0)}°`).join('\n'))
  for (const { temps } of tous) {
    expect(temps[0]).toBeLessThan(0.22)
    for (const t of temps.slice(1)) {
      expect(t).toBeGreaterThan(0.18)
      expect(t).toBeLessThan(0.56)
    }
  }
  const [rafale, tournante] = tous.map(({ temps }) => temps) as [number[], number[]]
  // La rafale : trois coups d'un trait, puis un temps. La tournante : régulière.
  expect(rafale[3]! / rafale[1]!).toBeGreaterThan(1.6)
  expect(tournante[2]! / tournante[1]!).toBeCloseTo(1, 0)
})

it('la tournante passe sur son côté, les autres restent en face', () => {
  const robot = enBoxe()
  const tours = COMBOS.map((_, i) => unCombo(robot, i + 1).tourne)
  expect(tours[1]).toBeGreaterThan(70)
  expect(tours[1]).toBeLessThan(110)
  for (const i of [0, 2, 3]) expect(tours[i]).toBeLessThan(15)
})

/** Tant de coups de son combo, puis Triangle. */
function conclure(robot: Robot, apres: number, tenu = false) {
  marteler(robot, ['poings'], apres)
  if (!tenu) return marteler(robot, ['pieds'], 1)[0]!.coup.coup
  robot.jeu.presser('pieds')
  for (let t = 0; t < 1; t += 1 / 60) {
    robot.jeu.garder('pieds', true)
    robot.jouer(1 / 60)
    const nom = robot.jeu.pouvoirs.combat.frappe?.coup
    if (nom && !COMBOS.some(({ coups }) => coups.includes(nom))) return nom
  }
  return null
}

it.each(COMBOS.flatMap(({ nom }, i) => [1, 2, 3].map((apres) => [nom, apres, i + 1] as const)))('%s : Triangle après %i coup(s) conclut, même gardé enfoncé', (_, apres, lequel) => {
  for (const tenu of [false, true]) {
    const robot = enBoxe()
    robot.jeu.pouvoirs.reglages.combat.lequel = lequel
    expect(conclure(robot, apres, tenu)).toBe(TRIANGLES[apres - 1])
  }
})

it('Triangle l’envoie vers le haut, puis en face, puis prend tous ceux qui sont autour', () => {
  const haut = enBoxe()
  conclure(haut, 1)
  haut.jouer(0.4)
  expect(lui(haut).etat).toBe('suspendu')
  expect(lui(haut).y).toBeGreaterThan(2)
  const face_ = enBoxe()
  conclure(face_, 2)
  const depart = lui(face_).z
  face_.jouer(0.5)
  expect(lui(face_).z - depart).toBeGreaterThan(3)
  const entouree = enBoxe([1.4], [1, 1.8], [1, -1.8], [-1])
  conclure(entouree, 3)
  entouree.jouer(0.35)
  for (const un of entouree.jeu.adversaires.mannequins) expect(un.surSesPieds).toBe(false)
})

it.each([0.2, 0.3, 0.45, 0.7, 1])('R1, %f s après le salto, la jette sur lui là-haut, et Carré l’y frappe', (attend) => {
  const robot = enBoxe()
  conclure(robot, 1)
  robot.jouer(attend)
  robot.jeu.presser('propulsion')
  robot.jouer(0.5)
  expect(lui(robot).etat).toBe('suspendu')
  expect(Math.hypot(lui(robot).x - robot.corps.x, lui(robot).y - robot.corps.y, lui(robot).z - robot.corps.z)).toBeLessThan(2)
  expect(robot.corps.y).toBeGreaterThan(1)
  expect(marteler(robot, ['poings'], 1)[0]!.coup.coup.nom).toMatch(/^(Boxe air (genou|montant)|Air genoux)$/)
})

/** Un coup, le salto, et R1 : elle est là-haut avec lui. */
function monter(robot = faceALaBande()): Robot {
  robot.jeu.pouvoirs.reglages.combat.boxe = 1
  lui(robot).vie = 11
  conclure(robot, 1)
  robot.jouer(0.35)
  robot.jeu.presser('propulsion')
  robot.jouer(0.4)
  robot.relever()
  return robot
}

it('l’arbre : dix coups, et deux combos de suite ne se ressemblent pas', () => {
  expect(new Set(CHEMINS.flat()).size).toBe(10)
  const arbre = new Arbre()
  const tires = Array.from({ length: 200 }, () => arbre.tirer())
  expect(new Set(tires.slice(0, CHEMINS.length + 4)).size).toBeGreaterThan(CHEMINS.length * 0.75)
  expect(new Set(tires).size).toBe(CHEMINS.length)
  tires.slice(1).forEach((un, i) => {
    expect(un.at(-1)).not.toBe(tires[i]!.at(-1))
    expect(un.filter((coup, k) => tires[i]![k] === coup).length).toBeLessThan(2)
  })
  if (process.env['DIRE']) writeFileSync(`${process.env['DIRE']}-arbre`, tires.slice(0, 20).map((un) => un.map(({ nom }) => nom.slice(9)).join(' > ')).join('\n'))
})

/** L'arbre ne donne que ce chemin-là. */
function imposer(robot: Robot, chemin: (typeof CHEMINS)[number]): void {
  ;(robot.jeu.pouvoirs.combat as unknown as { arbre: { tirer(): unknown } }).arbre.tirer = () => chemin
}

it.each(CHEMINS.map((chemin) => [chemin.map(({ nom }) => nom.slice(9)).join(', '), chemin] as const))('là-haut, %s : trois les y gardent, le quatrième l’écrase au sol, et elle reste en haut', (titre, chemin) => {
  const robot = monter()
  imposer(robot, chemin)
  const dits: string[] = []
  for (const attendu of chemin) {
    const [un] = marteler(robot, ['poings'], 1)
    dits.push(`${un!.coup.coup.nom} ${un!.temps.toFixed(3)} s, elle ${robot.corps.y.toFixed(2)}, lui ${lui(robot).y.toFixed(2)}`)
    expect(un!.coup.coup).toBe(attendu)
    expect(robot.corps.y).toBeGreaterThan(1.5)
  }
  robot.jouer(0.45)
  dits.push(`après : elle ${robot.corps.y.toFixed(2)}, lui ${lui(robot).y.toFixed(2)}`)
  if (process.env['DIRE']) appendFileSync(`${process.env['DIRE']}-air`, `${titre}\n  ${dits.join('\n  ')}\n`)
  expect(lui(robot).y).toBeLessThan(0.5)
  expect(robot.corps.y).toBeGreaterThan(1.5)
})

it.each([0, 1, 2])('là-haut, Carré gardé après %i coup(s) l’envoie tout de suite vers le sol, une seule fois', (apres) => {
  const robot = monter()
  if (apres) marteler(robot, ['poings'], apres)
  robot.relever()
  robot.jeu.presser('poings')
  const donnes: string[] = []
  for (let t = 0; t < 1; t += 1 / 60) {
    robot.jeu.garder('poings', true)
    robot.jouer(1 / 60)
    for (const vu of robot.relever()) if (vu.nom === 'touché') donnes.push((vu as unknown as { coup: { nom: string } }).coup.nom)
  }
  expect(donnes.filter((nom) => ECRASENT.some((un) => un.nom === nom))).toHaveLength(1)
  expect(ECRASENT.map(({ nom }) => nom)).toContain(donnes.at(-1))
  expect(lui(robot).y).toBeLessThan(0.5)
})

it('à bout de forces, il tombe au coup suivant, et du sol, Carré va le chercher', () => {
  const robot = monter()
  lui(robot).vie = 1
  expect(lui(robot).humain).toBe(true)
  marteler(robot, ['poings'], 1)
  expect(ECRASENT).toContain(marteler(robot, ['poings'], 1)[0]!.coup.coup)
  expect(lui(robot).vaincu).toBe(true)
  const dessous = enBoxe()
  conclure(dessous, 1)
  dessous.jouer(0.5)
  expect(EN_VOL.map(depuisLeSol)).toContain(marteler(dessous, ['poings'], 1)[0]!.coup.coup)
  expect(dessous.corps.y).toBeGreaterThan(1.5)
})

it('après Triangle, Carré reprend un combo au premier coup, et seul, Triangle ne conclut rien', () => {
  const robot = enBoxe()
  conclure(robot, 2)
  robot.jouer(0.3)
  lui(robot).arriver(robot.corps.x, robot.corps.y, robot.corps.z + 1.4, Math.PI)
  expect(COMBOS.map(({ coups }) => coups[0])).toContain(marteler(robot, ['poings'], 1)[0]!.coup.coup)
  const seul = enBoxe()
  seul.jeu.presser('pieds')
  seul.jeu.garder('pieds', false)
  seul.jouer(0.4)
  expect(seul.jeu.pouvoirs.combat.frappe).toBeNull()
  expect(seul.relever().map((vu) => vu.nom)).toContain('tir')
  const quatre = enBoxe()
  marteler(quatre, ['poings'], COUPS_PAR_COMBO)
  expect(quatre.jeu.pouvoirs.combat.suivant(quatre.jeu, null)).not.toBe(TRIANGLES[2])
})

it('recommence un combo après un temps mort', () => {
  const robot = enBoxe()
  marteler(robot, ['poings'], 2)
  // Le dernier appui retenu donne encore un coup.
  robot.jouer(1.5)
  robot.relever()
  expect(COMBOS.map(({ coups }) => coups[0])).toContain(marteler(robot, ['poings'], 1)[0]!.coup.coup)
})

/** Le plus loin qu'aille un os d'une image à l'autre, en cm : le bout du pied du tibia bas, à l'instant où il claque, caché par sa traînée. La rafale le donne plus vite encore. Le talon qui monte, du sol au-dessus de sa tête, a droit à plus ; les deux paumes, à l'image où les bras partent, à un peu plus. */
it.each([[60, 65, 75, 70], [144, 42, 46, 42]])('enchaîne ses combos dans le vide sans qu’un os saute, à %i images par seconde', (ips, loin, talon, paumes) => {
  const images = filmer(23, (robot, t, i) => {
    // À la fin, Carré gardé.
    if (t >= 20.5) {
      if (Math.abs(t - 20.5) < 0.5 / ips || Math.abs(t - 21.7) < 0.5 / ips) robot.jeu.presser('poings')
      robot.jeu.garder('poings', t % 1.2 > 0.1 && t % 1.2 < 0.7)
      return
    }
    // D'abord ses combos entiers, puis Triangle après un, deux et trois coups.
    const { combat } = robot.jeu.pouvoirs
    const rang = t > 12 ? (combat as unknown as { rang: number }).rang : 0
    if (i % Math.round(ips / 10) === 0) robot.jeu.presser(rang > 0 && rang >= 1 + (Math.floor((t - 12) / 2.7) % 3) ? 'pieds' : 'poings')
  }, { ips, ville: { ...salleEssai(), mannequins: [] } })
  const ceux = GESTES_DE_BOXE
  const vus = new Set(images.flatMap(({ montre }) => ceux.filter((nom) => montre.includes(`${nom} `))))
  expect(vus.size).toBe(ceux.length)
  for (let i = 2; i < images.length; i++) {
    const sec = plusSec(images.slice(i - 2, i + 1))
    expect(sec.cm, `${sec.os} à ${sec.t.toFixed(3)} s : ${sec.montre}`).toBeLessThan(sec.montre.includes('Boxe talon qui monte ') ? talon : sec.montre.includes('Boxe deux paumes ') ? paumes : loin)
  }
}, 60_000)

/** Le pied le plus vif claque et s'arrête net sur lui, à l'instant du choc : c'est là qu'il va le plus loin. */
it.each([60, 144])('là-haut non plus, aucun os ne saute, à %i images par seconde', (ips) => {
  const { mannequins: _, ...vide } = salleEssai()
  let haut = -1
  const images = filmer(32, (robot, t, i) => {
    const lui_ = lui(robot)
    const s = t % 4
    if (i % Math.round(4 * ips) === 0) {
      haut = -1
      Object.assign(robot.reglages.adversaires, { attaque: 0, parade: 0 })
      robot.corps.placer(0, 0, 0, 0)
      robot.jeu.pouvoirs.combat.oublier()
      lui_.arriver(0, 0, 1.4, Math.PI)
    }
    const { frappe } = robot.jeu.pouvoirs.combat
    if (haut < 0 && frappe?.coup === TRIANGLES[0]) haut = s
    const rythme = i % Math.round(ips / 10) === 0
    if (haut < 0) {
      if (s > 0.3 && rythme) robot.jeu.presser((robot.jeu.pouvoirs.combat as unknown as { rang: number }).rang > 0 ? 'pieds' : 'poings')
    } else if (Math.abs(s - haut - 0.45) < 0.5 / ips) robot.jeu.presser('propulsion')
    // Les deux derniers tours : un coup là-haut, puis Triangle, bref et gardé.
    else if (t >= 24 && s - haut > 0.9) {
      if (Math.abs(s - haut - 1.1) < 0.5 / ips) robot.jeu.presser('pieds')
      robot.jeu.garder('pieds', t >= 28 && s - haut > 1.09 && s - haut < 1.8)
    } else if (s - haut > 0.5 && s - haut < 1.9 && rythme) robot.jeu.presser('poings')
  }, { ips, ville: { ...vide, mannequins: [{ x: 0, y: 0, z: 1.4, cap: 180 }] } })
  const ceux = GESTES_EN_VOL
  const enVol = images.flatMap(({ montre }, i) => (i > 1 && montre.includes('Boxe air') ? [plusSec(images.slice(i - 2, i + 1))] : []))
  for (const nom of ceux) expect(enVol.some(({ montre }) => montre.includes(nom)), nom).toBe(true)
  const pires = ceux.map((nom) => enVol.filter(({ montre }) => montre.includes(nom)).reduce((a, b) => (b.cm > a.cm ? b : a)))
  if (process.env['DIRE']) writeFileSync(`${process.env['DIRE']}-os${ips}`, pires.map(({ cm, os, t, montre }) => `${cm.toFixed(1)} ${os} ${t.toFixed(3)} ${montre}`).join('\n'))
  for (const { cm, os, t, montre } of pires) expect(cm, `${os} à ${t.toFixed(3)} s : ${montre}`).toBeLessThan(ips === 60 ? 80 : 46)
}, 60_000)

it.each(COMBOS.flatMap(({ nom }, i) => [0, 1, 2, 3].map((apres) => [nom, apres, i + 1] as const)))('%s : au sol, s’il n’a plus de vie après %i coup(s), le Carré suivant est celui qui finit', (_, apres, lequel) => {
  const robot = faceALaBande()
  Object.assign(robot.jeu.pouvoirs.reglages.combat, { boxe: 1, lequel })
  lui(robot).vie = apres || 0
  const vus = marteler(robot, ['poings'], apres + 1).map(({ coup }) => coup.coup)
  expect(vus.at(-1)).toBe(COMBOS[lequel - 1]!.coups[COUPS_PAR_COMBO - 1])
  expect(lui(robot).vaincu).toBe(true)
})

it.each([1, 2, 3])('au sol, s’il n’a plus de vie après %i coup(s), Triangle le finit, ou le lance en l’air et il ne se relève pas', (apres) => {
  const robot = faceALaBande()
  robot.jeu.pouvoirs.reglages.combat.boxe = 1
  lui(robot).vie = apres
  expect(conclure(robot, apres)).toBe(TRIANGLES[apres - 1])
  expect(lui(robot).vaincu).toBe(apres > 1)
  robot.jouer(3)
  expect(lui(robot).vaincu).toBe(true)
  expect(lui(robot).surSesPieds).toBe(false)
})

/** Triangle, bref ou gardé, et ce qui se passe ensuite. */
function triangleLaHaut(robot: Robot, garde: boolean, duree = 2): { mouvements: Set<string>; touches: string[] } {
  const mouvements = new Set<string>()
  const touches: string[] = []
  robot.relever()
  robot.jeu.presser('pieds')
  for (let t = 0; t < duree; t += 1 / 60) {
    robot.jeu.garder('pieds', garde && t < 0.5)
    robot.jouer(1 / 60)
    mouvements.add(robot.jeu.mouvement)
    for (const vu of robot.relever()) if (vu.nom === 'touché') touches.push((vu as unknown as { coup: { nom: string } }).coup.nom)
  }
  return { mouvements, touches }
}

it.each([1, 2, 3])('là-haut, Triangle bref après %i coup(s) le repousse à plat, sans tirer, et R1 la ramène sur lui', (apres) => {
  const robot = monter()
  marteler(robot, ['poings'], apres)
  const avant = Math.hypot(lui(robot).x - robot.corps.x, lui(robot).z - robot.corps.z)
  const y = lui(robot).y
  const { mouvements, touches } = triangleLaHaut(robot, false, 0.6)
  expect(touches).toEqual(['Boxe air repousse'])
  expect(mouvements).not.toContain('emporter')
  expect(Math.hypot(lui(robot).x - robot.corps.x, lui(robot).z - robot.corps.z)).toBeGreaterThan(avant + 1)
  expect(Math.abs(lui(robot).y - y)).toBeLessThan(1.5)
  if (apres > 2) return
  robot.jeu.presser('propulsion')
  robot.jouer(0.6)
  expect(Math.hypot(lui(robot).x - robot.corps.x, lui(robot).y - robot.corps.y, lui(robot).z - robot.corps.z)).toBeLessThan(2.2)
})

it.each([0, 1, 2])('là-haut, Triangle gardé après %i coup(s) l’emmène au sol, et prend ceux d’en bas', (apres) => {
  const robot = monter(faceALaBande([[1.4], [2.4, 1.6]]))
  if (apres) marteler(robot, ['poings'], apres)
  const autre = lui(robot, 1)
  autre.arriver(robot.corps.x + 1.5, 0, robot.corps.z, 0)
  const { mouvements, touches } = triangleLaHaut(robot, true)
  expect(mouvements).toContain('emporter')
  expect(touches.at(-1)).toBe('Boxe air plaque')
  expect(robot.corps.auSol).toBe(true)
  expect(lui(robot).y).toBeLessThan(0.3)
  expect(lui(robot).surSesPieds).toBe(false)
  expect(autre.surSesPieds).toBe(false)
  expect(robot.jeu.mouvement).not.toBe('emporter')
})

it('renvoyé au sol, il ne repart pas en l’air avant de s’être relevé', () => {
  const robot = monter()
  triangleLaHaut(robot, true, 1.2)
  const il = lui(robot)
  expect(il.doitSeRelever).toBe(true)
  il.recevoir({ genre: 'suspend', plie: false, pousse: 0.5, monte: 2.3, tourne: false }, 0, 1, 0, 0)
  expect(il.etat).not.toBe('suspendu')
  robot.jusqua(() => il.surSesPieds, 8)
  robot.jouer(0.1)
  expect(il.doitSeRelever).toBe(false)
  expect(il.envol).toBe(0)
})

it('Carré gardé monte avec lui, et Carré enchaîne là-haut sans R1', () => {
  const robot = enBoxe()
  lui(robot).vie = 11
  robot.jeu.presser('poings')
  for (let t = 0; t < 0.9; t += 1 / 60) {
    robot.jeu.garder('poings', t < 0.5)
    robot.jouer(1 / 60)
  }
  expect(lui(robot).etat).toBe('suspendu')
  expect(robot.corps.y).toBeGreaterThan(1.2)
  expect(Math.hypot(lui(robot).x - robot.corps.x, lui(robot).y - robot.corps.y, lui(robot).z - robot.corps.z)).toBeLessThan(1.6)
  robot.relever()
  expect(marteler(robot, ['poings'], 1)[0]!.coup.coup.nom).toMatch(/^Boxe air/)
})

it('Triangle gardé, lâché par le sol, contre un mur ou au-dessus du vide, ne la coince jamais', () => {
  for (const mur of [0.6, 1.5, 3]) for (const apres of [0, 1, 2]) {
    const robot = monter(faceALaBande([[1.4]], { forme: 'boite', x: 0, y: 0, z: 1.4 + mur + 0.5, largeur: 12, hauteur: 12, profondeur: 1, matiere: 'sol' } as never))
    if (apres && lui(robot).etat === 'suspendu') marteler(robot, ['poings'], apres)
    triangleLaHaut(robot, true, 2.5)
    expect(['emporter', 'coup']).not.toContain(robot.jeu.mouvement)
    expect(robot.corps.z).toBeLessThan(1.4 + mur + 0.05)
    expect(lui(robot).z).toBeLessThan(1.4 + mur + 0.3)
  }
})
