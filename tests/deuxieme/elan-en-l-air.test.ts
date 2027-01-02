/** Lancée, son élan la porte : elle le garde, monte plus haut et a le temps d'une figure. Et ce que dessinent ses gestes n'est pas coupé. */
import { describe, expect, it } from 'vitest'
import { filmer, plusSec } from './filmer'
import { Robot, terrainVague } from './robots'

const LA_HAUT = { ...terrainVague(), depart: { x: 0, y: 60, z: 0, cap: 0 } }
/** Elle vole, monte, puis lâche sans rien pousser. */
function lacherEnMontant(regler: (robot: Robot) => void = () => {}): { monte: number; temps: number; garde: number } {
  const robot = new Robot(LA_HAUT)
  const { jeu, corps } = robot
  regler(robot)
  corps.auSol = false
  jeu.diriger(0, 1)
  jeu.regarder(0, 0)
  jeu.presser('charge')
  jeu.garder('charge', true)
  robot.jouer(0.6)
  jeu.regarder(0, 0.6)
  robot.jouer(0.8)
  jeu.garder('charge', false)
  jeu.diriger(0, 0)
  robot.jouer(0.02)
  const { y, vitesse } = corps
  let [haut, temps] = [y, 0]
  robot.jusqua(() => {
    haut = Math.max(haut, corps.y)
    temps += 1 / 120
    return corps.y < y
  }, 8)
  return { monte: haut - y, temps, garde: corps.vitesse / vitesse }
}

describe('son élan', () => {
  it('la porte plus haut et plus longtemps, sans la ralentir', () => {
    const avec = lacherEnMontant()
    const sans = lacherEnMontant(({ jeu }) => Object.assign(jeu.pouvoirs.reglages.elan, { garde: 0, leger: 0 }))
    expect(avec.monte).toBeGreaterThan(sans.monte * 1.7)
    expect(avec.temps).toBeGreaterThan(sans.temps * 1.7)
    expect(avec.garde).toBeGreaterThan(0.6)
    expect(sans.garde).toBeLessThan(0.35)
  })

  it('ne change rien à un simple saut', () => {
    const sauter = (leger: number) => {
      const robot = new Robot()
      robot.jeu.pouvoirs.reglages.elan.leger = leger
      robot.garderLeSaut(0.05)
      robot.jusqua(() => !robot.corps.auSol, 1)
      let haut = 0
      robot.jusqua(() => { haut = Math.max(haut, robot.corps.y); return robot.corps.auSol }, 3)
      return haut
    }
    expect(sauter(80)).toBe(sauter(0))
  })
})

describe.each([60, 144])('à %i images par seconde', (ips) => {
  it('sur un rebord, ses mains la repoussent jusqu’au bout', () => {
    const ville = { ...terrainVague(
      { forme: 'boite', x: 0, y: 0, z: 0, largeur: 20, hauteur: 20, profondeur: 80, matiere: 'mur' },
      { forme: 'boite', x: 0, y: 0, z: 94, largeur: 20, hauteur: 24, profondeur: 80, matiere: 'mur' },
    ), depart: { x: 0, y: 20, z: 20, cap: 0 } }
    let [parti, presse] = [false, false]
    const images = filmer(3.2, ({ jeu, corps }) => {
      jeu.diriger(0, 1)
      jeu.regarder(0, 0.24)
      if (!parti && corps.z > 36) { parti = true; jeu.presser('propulsion') }
      const { elan } = jeu.pouvoirs
      if (!presse && elan && elan.reste < 0.3) { presse = true; jeu.presser('saut') }
    }, { ips, ville })
    const debut = images.findIndex(({ mouvement }) => mouvement === 'arc')
    expect(debut).toBeGreaterThan(0)
    const t = images[debut]!.t
    for (const image of images.filter((une) => une.t >= t && une.t < t + 0.25)) expect(image.montre).toMatch(/^Renvoi/)
    // Avant, son corps sautait de 90 cm en une image quand ses mains poussaient.
    expect((plusSec(images, t - 0.05, t + 0.25).cm * ips) / 60).toBeLessThan(50)
  })

  it('un saut chargé au ras du sol ne change pas son vol : au lâcher, son pied frappe le sol et la lance', () => {
    const jouer = (arme: boolean) => filmer(2.6, ({ jeu }, t) => {
      jeu.diriger(0, 1)
      jeu.regarder(0, 0)
      if (t >= 0.2 && t < 0.2 + 1 / ips) jeu.presser('charge')
      jeu.garder('charge', t >= 0.2)
      if (arme && t >= 1 && t < 1 + 1 / ips) jeu.presser('saut')
      jeu.garder('saut', arme && t >= 1 && t < 1.9)
    }, { ips })
    const [images, temoin] = [jouer(true), jouer(false)]
    const avant = (une: { t: number }) => une.t > 1 && une.t < 1.85
    for (const [i, image] of images.entries()) if (avant(image)) for (const os of ['bassin', 'tete', 'piedG', 'piedD'] as const) expect(image.elle[os].distanceTo(temoin[i]!.elle[os])).toBeLessThan(0.05)
    const part = images.findIndex(({ mouvement }) => mouvement === 'super saut')
    expect(images[part]!.t).toBeLessThan(2.02)
    const pres = images.slice(part - 2, part + 1)
    // Sa cheville, au repos, est à 12 cm du sol.
    expect(Math.min(...pres.flatMap(({ elle }) => [elle.piedG.y, elle.piedD.y]))).toBeLessThan(0.26)
    const pire = plusSec(images, 1, 2.3)
    expect((pire.cm * ips) / 60, JSON.stringify(pire)).toBeLessThan(40)
  })

  it.each([['sur place', 0], ['en courant', 1]] as const)('un saut %s : du départ à la réception, rien ne saute', (_, force) => {
    const images = filmer(2.2, ({ jeu }, t) => {
      jeu.diriger(0, force)
      if (t >= 1 && t < 1 + 1 / ips) jeu.presser('saut')
      jeu.garder('saut', t >= 1 && t < 1.05)
    }, { ips })
    const enLAir = images.filter(({ auSol }) => !auSol)
    expect(enLAir.length).toBeGreaterThan(0.3 * ips)
    // Sur place, le calcul fait tout. En courant, sa grande foulée dessinée, du départ à la réception.
    expect(enLAir.some(({ montre }) => /sommet|chute/.test(montre))).toBe(force === 1)
    const pire = plusSec(images, 1)
    expect((pire.cm * ips) / 60, JSON.stringify(pire)).toBeLessThan(22)
  })

  it('un saut couru donne exactement ce que dessine son animation', () => {
    const jouer = (pose: number) => filmer(1.8, ({ jeu }, t) => {
      jeu.pouvoirs.reglages.elan.pose = pose
      jeu.diriger(0, 1)
      if (t >= 1 && t < 1 + 1 / ips) jeu.presser('saut')
      jeu.garder('saut', t >= 1 && t < 1.05)
    }, { ips })
    const [calcule, dessine] = [jouer(0), jouer(1)]
    for (const [i, { elle }] of calcule.entries()) for (const os of ['mainG', 'mainD', 'piedG', 'piedD', 'tete'] as const) expect(elle[os].distanceTo(dessine[i]!.elle[os])).toBeLessThan(0.02)
  })

  it.each([[0.06, 0.15], [0.1, 0.2], [0.15, 0.15], [0.2, 0.2], [0.15, 0.3]])('des coups de vol de %d s, toutes les %d s de plus, ne la balancent pas', (appui, pause) => {
    const images = filmer(4, ({ jeu, jeu: { corps } }, t) => {
      if (t === 0) { corps.y = 60; corps.auSol = false }
      jeu.diriger(0, 1)
      jeu.regarder(0, 0)
      const depuis = (t - 0.5 + 1e-6) % (appui + pause)
      const vole = t >= 0.5 && depuis < appui
      if (vole && depuis < 1 / ips) jeu.presser('charge')
      jeu.garder('charge', vole)
    }, { ips })
    // De combien elle penche, du bassin à la tête, en degrés. D'un aller et retour à l'autre, à peine.
    const penche = images.map(({ t, elle }) => ({ t, de: (Math.atan2(elle.tete.z - elle.bassin.z, elle.tete.y - elle.bassin.y) * 180) / Math.PI }))
    let pire = 0
    for (let debut = 1.5; debut + appui + pause < 4; debut += 0.1) {
      const tour = penche.filter(({ t }) => t >= debut && t < debut + appui + pause).map(({ de }) => de)
      pire = Math.max(pire, Math.max(...tour) - Math.min(...tour))
    }
    expect(images.some(({ t, mouvement }) => t > 1.5 && mouvement === 'vol')).toBe(true)
    expect(pire).toBeLessThan(14)
  })

  it('son vol lâché à plat la laisse à plat : elle ne se redresse pas pour se recoucher ensuite', () => {
    const images = filmer(3, ({ jeu, jeu: { corps } }, t) => {
      if (t === 0) { corps.y = 80; corps.auSol = false }
      jeu.diriger(0, 1)
      jeu.regarder(0, 0)
      if (t >= 0.3 && t < 0.3 + 1 / ips) jeu.presser('charge')
      jeu.garder('charge', t >= 0.3 && t < 1.6)
    }, { ips })
    const penche = images.filter(({ t }) => t > 1.5 && t < 2.9).map(({ elle }) => (Math.atan2(elle.tete.z - elle.bassin.z, elle.tete.y - elle.bassin.y) * 180) / Math.PI)
    expect(Math.min(...penche)).toBeGreaterThan(45)
    expect(Math.max(...penche)).toBeLessThan(100)
  })

  it('le réglage « Animations » rend le sommet et la chute d’avant', () => {
    const images = filmer(2, ({ jeu }, t) => {
      jeu.pouvoirs.reglages.elan.pose = 1
      if (t >= 0.5 && t < 0.5 + 1 / ips) jeu.presser('saut')
      jeu.garder('saut', t >= 0.5 && t < 0.55)
    }, { ips })
    expect(images.some(({ montre }) => montre.includes('sommet'))).toBe(true)
  })

  it('dans une longue chute, ses bras s’ouvrent en l’air, sans faire une croix', () => {
    const images = filmer(1.6, ({ jeu: { corps, pouvoirs } }, t) => { if (t === 0) { corps.y = 60; corps.auSol = false; pouvoirs.reglages.chute.seule = 99 } }, { ips })
    const { elle } = images.at(-1)!
    for (const c of ['G', 'D'] as const) {
      // Ses coudes restent sous son menton, ses mains nettement en dehors.
      expect(elle[`avantbras${c}`].y).toBeLessThan(elle.tete.y)
      expect(Math.abs(elle[`main${c}`].x - elle.torse.x)).toBeGreaterThan(Math.abs(elle[`avantbras${c}`].x - elle.torse.x))
    }
    // L'une monte, l'autre descend : pas les deux bras en V.
    expect(Math.abs(elle.mainG.y - elle.mainD.y)).toBeGreaterThan(0.08)
  })

  it('son vol lâché tout droit vers le ciel finit par un salto, sauf si le réglage l’éteint ; lâché de biais ou à plat, jamais', () => {
    const tourne = (salto: number, hausse = 1.2) => {
      const images = filmer(3.6, ({ jeu, jeu: { corps } }, t) => {
        if (t === 0) { corps.y = 60; corps.auSol = false; jeu.pouvoirs.reglages.elan.salto = salto }
        jeu.diriger(0, 1)
        jeu.regarder(0, t < 0.8 ? 0 : hausse)
        if (t >= 0.2 && t < 0.2 + 1 / ips) jeu.presser('charge')
        jeu.garder('charge', t >= 0.2 && t < 1.5)
      }, { ips })
      return images.some(({ t, elle }) => t > 2 && elle.tete.y < elle.bassin.y - 0.2)
    }
    expect([tourne(0), tourne(1), tourne(0, 0.25), tourne(0, 0)]).toEqual([true, false, false, false])
  })

  it.each([['roule en touchant le sol', true], ['se redresse avant d’atterrir sur place', false]] as const)('après ce salto, s’il regarde en bas, elle plonge la tête en bas, puis %s', (_, file) => {
    const images = filmer(9, ({ jeu, jeu: { corps } }, t) => {
      if (t === 0) { corps.y = 60; corps.auSol = false }
      jeu.diriger(0, file || t < 2 || corps.y > 14 ? 1 : 0)
      jeu.regarder(0, t < 0.8 ? 0 : t < 1.6 ? 1.2 : -0.7)
      if (t >= 0.2 && t < 0.2 + 1 / ips) jeu.presser('charge')
      jeu.garder('charge', t >= 0.2 && t < 1.5)
      // Sans élan, rien ne la fait rouler.
      if (!file && t > 2 && corps.y < 14) corps.vx = corps.vz = 0
    }, { ips })
    const tete = ({ elle }: (typeof images)[number]) => elle.tete.y - elle.bassin.y
    const sol = images.findIndex(({ auSol, t }) => auSol && t > 2)
    expect(sol).toBeGreaterThan(0)
    const renversee = images.findIndex((image) => image.t > 2 && tete(image) < -0.2)
    const fin = images.findIndex((image, i) => i > renversee && tete(image) > -0.2)
    // Le salto s'arrête la tête en bas, et elle y reste d'un trait jusque près du sol.
    expect(images[fin]!.t - images[renversee]!.t).toBeGreaterThan(1.2)
    // Sans plus rien pousser, elle se redresse plus tôt : elle ne pique plus.
    expect(images[sol]!.t - images[fin]!.t).toBeLessThan(file ? 0.9 : 1.2)
    expect(images[sol + 2]!.mouvement === 'roulade').toBe(file)
    // Même pour rouler, ses pieds touchent d'abord.
    expect(tete(images[sol]!)).toBeGreaterThan(0.2)
    const pire = plusSec(images, 2, images[sol]!.t - 0.02)
    expect((pire.cm * ips) / 60, JSON.stringify(pire)).toBeLessThan(34)
  })
})
