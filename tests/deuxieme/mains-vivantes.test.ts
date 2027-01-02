import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { CorpsCommun } from '../../src/affichage/corps-commun'
import { MAINS_DESSINEES, mainsQuiExplosent, MainsVivantes, partDessinee } from '../../src/persos/deuxieme/affichage/mains-vivantes'
import { COMBOS, TRIANGLES } from '../../src/persos/deuxieme/simulation/combat/coups-de-boxe'
import type { Coup } from '../../src/persos/deuxieme/simulation/combat/coups'
import { DETENTE, GESTE } from '../../src/persos/deuxieme/simulation/tirs'
import { moule } from './filmer'

const geste = (nom: string): Coup => [...COMBOS.flatMap(({ coups }) => coups), ...TRIANGLES].find((un) => un.nom === nom)!
/** La forme de ses deux mains, image par image. */
function jouer(duree: number, vue: (t: number) => object, ips = 60) {
  const mains = new MainsVivantes()
  return Array.from({ length: Math.ceil(duree * ips) }, (_, i) => {
    mains.avancer({ coup: null, jet: null, visee: null, ...vue(i / ips) } as never, 1 / ips)
    return { t: i / ips, G: mains.G.forme, D: mains.D.forme }
  })
}
const unCoup = (nom: string, ips = 60) => {
  const coup = geste(nom)
  return jouer(coup.duree, (t) => ({ coup: { geste: coup, aGauche: coup.boxe!.cote === 'G', place: Math.min(1, t / coup.duree), touche: false, lui: null } }), ips).map((im) => ({ ...im, t: im.t - coup.touche * coup.duree }))
}

describe.each([60, 144])('ses mains, à %i images par seconde', (ips) => {
  it('le poing est souple pendant l’élan, et serré quand il touche', () => {
    const images = unCoup('Boxe gros poing', ips)
    expect(images.find(({ t }) => t > -0.1)!.G).toBeLessThan(0.55)
    expect(images.find(({ t }) => t >= 0)!.G).toBeGreaterThan(0.9)
    expect(images.at(-1)!.G).toBeLessThan(0.6)
  })

  it('les deux paumes sont ouvertes quand tout explose, pas avant', () => {
    const images = unCoup('Boxe deux paumes', ips)
    for (const main of ['G', 'D'] as const) {
      expect(images.find(({ t }) => t > -0.06)![main]).toBeGreaterThan(0.5)
      expect(images.find(({ t }) => t >= 0.015)![main]).toBeLessThan(-0.6)
    }
  })

  it('un tir n’ouvre que la main qui tire', () => {
    const images = jouer(GESTE, (t) => ({ jet: { place: t / GESTE, aGauche: true } }), ips)
    const part = images.find(({ t }) => t >= DETENTE + 0.03)!
    expect(part.G).toBeLessThan(-0.6)
    expect(part.D).toBeGreaterThan(0.3)
  })
})

describe('l’étiquette « mains dessinées »', () => {
  const etiquettes = { Entier: true, Droite: [{ main: 'D', de: 0.3, a: 0.6 }] } as const
  it('choisit le geste, la main et le moment, et passe en douceur', () => {
    expect(partDessinee('G', 'Autre', 0.5, 1, etiquettes)).toBe(0)
    expect(partDessinee('G', 'Entier', 0, 1, etiquettes)).toBe(1)
    expect(partDessinee('G', 'Droite', 0.45, 1, etiquettes)).toBe(0)
    expect(partDessinee('D', 'Droite', 0.45, 1, etiquettes)).toBe(1)
    expect(partDessinee('D', 'Droite', 0.27, 1, etiquettes)).toBeGreaterThan(0.2)
    expect(partDessinee('D', 'Droite', 0.27, 1, etiquettes)).toBeLessThan(0.8)
    expect(partDessinee('D', 'Droite', 0.8, 1, etiquettes)).toBe(0)
  })

  it('les gestes étiquetés existent', () => {
    for (const nom of Object.keys(MAINS_DESSINEES)) expect(moule.animations.has(nom), nom).toBe(true)
  })

  it('les doigts de l’animation passent avant ceux du jeu, main par main', () => {
    const corps = new CorpsCommun(moule)
    const [gauche, droite] = [corps.os('index1G'), corps.os('index1D')]
    const dessine = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.5)
    gauche.quaternion.copy(dessine)
    droite.quaternion.copy(dessine)
    const serre = { prend: 1, forme: 1 }
    corps.articulations.suivre(0, { G: 1, D: 0 }, { G: serre, D: serre })
    expect(gauche.quaternion.angleTo(dessine)).toBeLessThan(1e-3)
    expect(droite.quaternion.angleTo(dessine)).toBeGreaterThan(0.3)
  })

  it('grande ouverte, ses doigts s’écartent', () => {
    const corps = new CorpsCommun(moule)
    const bouts = (forme: number, prend = 1) => {
      const main = { prend, forme }
      corps.articulations.suivre(0, undefined, { G: main, D: main })
      corps.modele.updateMatrixWorld(true)
      const ou = (nom: string) => new THREE.Vector3().setFromMatrixPosition(corps.os(nom).matrixWorld)
      return ['G', 'D'].map((c) => ou(`index3${c}`).distanceTo(ou(`petit3${c}`)))
    }
    const [aPlat, ouverte] = [bouts(0, 0), bouts(-1)]
    for (const i of [0, 1]) expect(ouverte[i]!).toBeGreaterThan(aPlat[i]! * 1.2)
  })
})

describe.each([60, 144])('ses mains quand elle se déplace, à %i images par seconde', (ips) => {
  const rien = { coup: null, jet: null, visee: null } as never
  const vivre = (mains: MainsVivantes, duree: number) => { for (let i = 0; i < Math.round(duree * ips); i++) mains.avancer(rien, 1 / ips) }
  it('elles se ramassent, s’ouvrent quand l’explosion part, puis rendent la main à sa pose', () => {
    const mains = new MainsVivantes()
    vivre(mains, 0.2)
    expect(mains.G.prend).toBe(0)
    mains.ramasser()
    vivre(mains, 0.12)
    expect(mains.G.forme).toBeGreaterThan(0.6)
    expect(mains.G.prend).toBeGreaterThan(0.8)
    mains.pousser([1, -1], 1)
    vivre(mains, 0.08)
    for (const main of [mains.G, mains.D]) expect(main.forme).toBeLessThan(-0.6)
    vivre(mains, 0.9)
    for (const main of [mains.G, mains.D]) expect(main.prend).toBeLessThan(0.05)
  })

  it('une seule main pousse : l’autre garde sa pose', () => {
    const mains = new MainsVivantes()
    mains.pousser([1], 1)
    vivre(mains, 0.08)
    expect(mains.G.prend).toBeGreaterThan(0.7)
    expect(mains.D.prend).toBe(0)
  })

  it('elle se ramasse pour rien : ses mains se relâchent', () => {
    const mains = new MainsVivantes()
    mains.ramasser()
    vivre(mains, 1.2)
    expect(mains.G.prend).toBeLessThan(0.05)
  })
})

describe('les mains d’où part une explosion', () => {
  const vue = { cap: 0, bond: null, esquive: { aDroite: true, geste: { deux: false } } } as never
  const de = (genre: string, autres = {}) => mainsQuiExplosent({ genre, dx: 0, dz: 1, ...autres } as never, vue)
  it('les deux, une seule, ou aucune', () => {
    expect(de('vol')).toEqual([1, -1])
    expect(de('rebond', { mains: [-1] })).toEqual([-1])
    expect(de('esquive')).toEqual([1])
    expect(de('talon')).toEqual([])
  })
})
