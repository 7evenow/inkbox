import { expect, it } from 'vitest'
import { hasard } from '../../src/commun/maths'
import { GESTES_L1 } from '../../src/persos/deuxieme/simulation/combat/pouvoirs-l1'
import type { Element } from '../../src/ville/elements'
import { salleEssai } from '../../src/ville/salle-essai'
import { faceALaBande, lui } from './face-a-face'
import { filmer, plusSec } from './filmer'
import type { Robot } from './robots'

type Touche = 'poings' | 'pieds' | 'glisse'
const mur = (z: number): Element => ({ forme: 'boite', x: 0, y: 0, z: z + 0.5, largeur: 12, hauteur: 12, profondeur: 1, matiere: 'mur' }) as Element

function enBoxe(places: [number, number?][] = [[1.4]], ...elements: Element[]): Robot {
  const robot = faceALaBande(places, ...elements)
  robot.jeu.pouvoirs.reglages.combat.boxe = 1
  return robot
}

/** L1 gardé, puis l'autre touche. `avant` : l'autre touche vient la première, de peu. */
function presser(robot: Robot, touche: Touche, avant = false): Robot {
  const { jeu } = robot
  const l1 = () => {
    jeu.presser('contre')
    jeu.garder('contre', true)
  }
  if (avant) jeu.presser(touche)
  else l1()
  robot.jouer(0.05)
  if (avant) l1()
  else jeu.presser(touche)
  robot.jouer(0.03)
  jeu.garder('contre', false)
  return robot
}
const part = ({ jeu: { pouvoirs } }: Robot) => pouvoirs.resteDeVol / pouvoirs.reglages.vol.duree
const geste = ({ jeu: { pouvoirs: { combat } } }: Robot) => combat.frappe?.coup.nom

it.each([['poings', 'Boxe impact explosif'], ['pieds', 'Boxe canon'], ['glisse', 'Boxe deflagration']] as const)('L1 et %s : %s, dans les deux ordres, payé une seule fois', (touche, nom) => {
  for (const avant of [false, true]) {
    const robot = presser(enBoxe(), touche, avant)
    expect(geste(robot), `avant : ${avant}`).toBe(nom)
    expect(part(robot)).toBeCloseTo(1 / 2, 3)
    robot.jouer(0.4)
    expect(part(robot)).toBeCloseTo(1 / 2, 3)
    robot.jouer(1)
    expect(lui(robot).surSesPieds).toBe(false)
    robot.jouer(3)
    expect(part(robot)).toBe(1)
  }
})

it('sans assez de réserve, rien ne part, et rien n’est payé', () => {
  const robot = enBoxe([[3]])
  robot.jeu.pouvoirs.resteDeVol = robot.jeu.pouvoirs.reglages.vol.duree * 0.2
  robot.corps.placer(0, 30, 0, 0)
  robot.corps.auSol = false
  robot.relever()
  presser(robot, 'pieds')
  expect(geste(robot)).not.toBe('Boxe canon')
  expect(robot.relever().some(({ nom }) => nom === 'rien à exploser')).toBe(true)
  expect(part(robot)).toBeCloseTo(0.2, 2)
})

it('l’impact explosif passe sa garde, et la paume attend un instant avant que tout parte', () => {
  const robot = enBoxe()
  robot.reglages.adversaires.parade = 1
  presser(robot, 'poings')
  let pose = 0
  robot.jusqua(() => {
    if (lui(robot).etat === 'saisi') pose += 1 / 120
    return lui(robot).etat === 'projeté'
  }, 1)
  expect(pose).toBeGreaterThan(0.08)
  expect(pose).toBeLessThan(0.25)
  robot.jouer(0.5)
  expect(lui(robot).z).toBeGreaterThan(5)
})

it('le canon la fait glisser de deux mètres et demi, et la repousse en l’air', () => {
  const robot = presser(enBoxe([[8]]), 'pieds').jouer(1.4)
  expect(robot.corps.z).toBeLessThan(-2.3)
  expect(robot.corps.z).toBeGreaterThan(-2.7)
  expect(lui(robot).surSesPieds).toBe(false)
  const enLAir = enBoxe([[8]])
  enLAir.corps.placer(0, 12, 0, 0)
  enLAir.corps.auSol = false
  presser(enLAir, 'pieds')
  expect(geste(enLAir)).toBe('Boxe canon')
  enLAir.jouer(0.7)
  expect(enLAir.corps.z).toBeLessThan(-0.5)
})

it('la déflagration repousse tout autour, même en plein sous un coup, et sans esquiver', () => {
  const robot = enBoxe([[1.4], [-1.4], [0, 2.5], [0, -3], [9]])
  robot.jeu.pouvoirs.encaisser(robot.jeu, 0, -1)
  expect(robot.jeu.mouvement).toBe('encaisser')
  presser(robot, 'glisse')
  expect(robot.jeu.mouvement).toBe('déflagration')
  robot.jouer(0.65)
  for (const n of [0, 1, 2, 3]) expect(lui(robot, n).surSesPieds, `le ${n}`).toBe(false)
  expect(lui(robot, 4).surSesPieds).toBe(true)
  expect(robot.jeu.pouvoirs.combat.jauge.part).toBeCloseTo(1 / robot.jeu.pouvoirs.reglages.combat.finisher, 5)
  for (let i = 0; i < 60; i++) expect(robot.jouer(1 / 60).jeu.mouvement).not.toMatch(/esquive|glissade|roulade/)
})

it.each(['poings', 'pieds', 'glisse'] as const)('L1 et %s ne passe pas à travers un mur', (touche) => {
  const robot = presser(enBoxe([[2.6]], mur(1)), touche).jouer(1.2)
  expect(lui(robot).surSesPieds).toBe(true)
  expect(robot.corps.z).toBeLessThan(1)
})

it('pressés n’importe comment, ils ne la coincent jamais', () => {
  const tirage = hasard(7)
  const vus = new Set<string>()
  for (let n = 0; n < 12; n++) {
    const robot = enBoxe([[1.4], [-2], [6]], mur(4))
    const { jeu } = robot
    Object.assign(robot.reglages.adversaires, { attaque: 1, parade: 0.5 })
    for (let i = 0; i < 600; i++) {
      if (i % 9 === 0) jeu.garder('contre', tirage() < 0.6)
      if (tirage() < 0.1) jeu.presser(['poings', 'pieds', 'glisse', 'saut', 'propulsion', 'contre'][Math.floor(tirage() * 6)]!)
      robot.jouer(1 / 60)
      const { frappe } = jeu.pouvoirs.combat
      if (frappe) vus.add(frappe.coup.nom)
      expect(['coup', 'emporter', 'pouvoir', 'déflagration'].includes(jeu.mouvement)).toBe(frappe !== null)
      expect(part(robot)).toBeGreaterThanOrEqual(0)
    }
    for (const touche of ['contre', 'poings', 'pieds', 'glisse']) jeu.garder(touche, false)
    jeu.adversaires.mannequins.forEach((un) => un.disparaitre())
    robot.jouer(4)
    expect(jeu.pouvoirs.combat.frappe).toBeNull()
  }
  for (const nom of GESTES_L1) expect(vus).toContain(nom)
}, 60_000)

it.each([60, 144])('aucun os ne saute, à %i images par seconde', (ips) => {
  const touches = ['poings', 'pieds', 'glisse'] as const
  const a = (t: number, quand: number) => Math.abs(t - quand) < 0.5 / ips
  const images = filmer(12, (robot, t, i) => {
    const s = t % 4
    const { jeu } = robot
    if (i % (4 * ips) === 0) {
      Object.assign(robot.reglages.adversaires, { attaque: 0, parade: 0 })
      robot.corps.placer(0, 0, 0, 0)
      lui(robot).arriver(0, 0, 1.8, Math.PI)
    }
    if (a(s, 0.5)) jeu.presser('contre')
    jeu.garder('contre', s > 0.49 && s < 0.7)
    if (a(s, 0.6)) jeu.presser(touches[Math.floor(t / 4)]!)
  }, { ips, ville: { ...salleEssai(), mannequins: [{ x: 0, y: 0, z: 1.8, cap: 180 }] } })
  const ceux = images.flatMap(({ montre }, i) => (i > 1 && GESTES_L1.some((nom) => montre.includes(nom)) ? [plusSec(images.slice(i - 2, i + 1))] : []))
  for (const nom of GESTES_L1) {
    const siens = ceux.filter(({ montre }) => montre.includes(nom))
    expect(siens.length, nom).toBeGreaterThan(0)
    const pire = siens.reduce((x, y) => (y.cm > x.cm ? y : x))
    expect(pire.cm, `${pire.os} à ${pire.t.toFixed(3)} s : ${pire.montre}`).toBeLessThan(ips === 60 ? 80 : 46)
  }
}, 60_000)
