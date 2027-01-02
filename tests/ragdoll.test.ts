/** Les corps qui tombent pour de vrai : ils restent entiers, au-dessus du sol, hors des murs, et se posent. */
import * as THREE from 'three'
import { describe, expect, it, vi } from 'vitest'
import { Moule, mouvementsDeBase } from '../src/affichage/moule'
import { Perso } from '../src/affichage/perso'
import { type Choc, Ragdoll } from '../src/affichage/ragdoll'
import { ENNEMI } from '../src/ennemis/apparence'
import { Terrain } from '../src/simulation/terrain'
import { terrainVague } from './robots'

vi.stubGlobal('self', globalThis)
vi.stubGlobal('createImageBitmap', async () => ({ width: 1, height: 1, close() {} }))
const moule = await Moule.entier(ENNEMI, await mouvementsDeBase())
const DT = 1 / 60
const SUIVIS = ['bassin', 'torse', 'tete', 'avantbrasG', 'avantbrasD', 'mainG', 'mainD', 'molletG', 'molletD', 'piedG', 'piedD']
const MEMBRES = [['brasG', 'avantbrasG'], ['avantbrasG', 'mainG'], ['cuisseG', 'molletG'], ['molletG', 'piedG'], ['cuisseD', 'molletD'], ['molletD', 'piedD'], ['bassin', 'cuisseG'], ['torse', 'cou']] as const

/** Il est jeté, et vole comme le jeu le dit, puis reste au sol. */
function jeter(choc: Partial<Choc>, { mur = false, duree = 3, ips = 60 } = {}) {
  const perso = new Perso(moule)
  perso.place.rotation.order = 'YXZ'
  const terrain = new Terrain(terrainVague(...(mur ? [{ forme: 'boite', x: 0, y: 0, z: 3, largeur: 20, hauteur: 6, profondeur: 1, matiere: 'sol' } as never] : [])).elements)
  const ragdoll = new Ragdoll(perso, terrain)
  const ou = (nom: string) => perso.os(nom).getWorldPosition(new THREE.Vector3())
  const auDepart = new Map(MEMBRES.map(([a, b]) => [a + b, ou(a).distanceTo(ou(b))]))
  const avant = new Map(SUIVIS.map((nom) => [nom, ou(nom)]))
  const entier = { vx: 0, vy: 5, vz: 8, ou: null, vrille: 0, culbute: 0, fauche: 0, ...choc }
  ragdoll.lacher(entier)
  let [z, y, vy] = [0, 0, entier.vy]
  const images: Map<string, THREE.Vector3>[] = [avant]
  for (let i = 0; i < duree * ips; i++) {
    const dt = 1 / ips
    const vole = y > 0 || vy > 0
    if (vole) {
      vy -= 24 * dt
      z = Math.min(mur ? 2.1 : Infinity, z + entier.vz * dt)
      y = Math.max(0, y + vy * dt)
    }
    perso.place.position.set(0, y, z)
    perso.place.updateMatrixWorld(true)
    ragdoll.avancer(0, z, vole, 1, dt)
    images.push(new Map(SUIVIS.map((nom) => [nom, ou(nom)])))
  }
  return { perso, ragdoll, images, ou, auDepart }
}
const bas = (image: Map<string, THREE.Vector3>) => Math.min(...[...image.values()].map(({ y }) => y))

const CHOCS: Record<string, Partial<Choc>> = {
  'en arrière': {}, 'en vrille': { vrille: 9 }, culbute: { culbute: 8 }, 'très fort': { vz: 14, vy: 8, culbute: 8 }, balayé: { vz: 1.5, vy: 0, fauche: 5.5 },
  'touché à la tête': { ou: new THREE.Vector3(0, 1.5, 0.1) }, 'touché au pied': { ou: new THREE.Vector3(0.16, 0.1, 0) },
}

describe('un corps qui tombe', () => {
  for (const [nom, choc] of Object.entries(CHOCS)) it(nom, () => {
    for (const ips of [60, 144]) {
      const { images, ragdoll, auDepart, ou } = jeter(choc, { ips })
      // Il part de sa pose, sans sauter.
      for (const os of SUIVIS) expect(images[1]!.get(os)!.distanceTo(images[0]!.get(os)!) * (ips / 60), `${os} au départ`).toBeLessThan(0.34)
      for (const image of images) expect(bas(image)).toBeGreaterThan(-0.02)
      // Ses membres gardent leur longueur.
      for (const [a, b] of MEMBRES) expect(Math.abs(ou(a).distanceTo(ou(b)) - auDepart.get(a + b)!), a + b).toBeLessThan(0.02)
      // Il finit couché, puis ne bouge plus.
      const fin = images.at(-1)!
      expect(fin.get('tete')!.y).toBeLessThan(0.55)
      expect(fin.get('bassin')!.y).toBeLessThan(0.35)
      expect(ragdoll.dort, 'il finit par ne plus bouger').toBe(true)
    }
  })

  it('un mur l’arrête : rien de lui ne passe derrière', () => {
    const { images } = jeter({ vz: 13, vy: 4 }, { mur: true })
    for (const image of images) for (const [os, { z }] of image) expect(z, os).toBeLessThan(2.56)
  })

  it('touché à la tête, elle part la première ; au pied, c’est le pied', () => {
    const avance = (ou: THREE.Vector3, os: string) => {
      const { images } = jeter({ ou, vz: 6, vy: 3 }, { duree: 0.1 })
      return images[5]!.get(os)!.z - images[0]!.get(os)!.z
    }
    const [tete, pied] = [new THREE.Vector3(0, 1.5, 0.1), new THREE.Vector3(0.16, 0.1, 0)]
    expect(avance(tete, 'tete')).toBeGreaterThan(avance(pied, 'tete') + 0.08)
    expect(avance(pied, 'piedG')).toBeGreaterThan(avance(tete, 'piedG') + 0.08)
  })

  it('le jeu le reprend sans qu’il saute', () => {
    const { perso, ragdoll, ou } = jeter({})
    const avant = new Map(SUIVIS.map((nom) => [nom, ou(nom)]))
    const cap = perso.place.rotation.y
    ragdoll.rendre(0.5, cap, true)
    perso.place.rotation.y = cap + ragdoll.tourne
    perso.place.updateMatrixWorld(true)
    ragdoll.avancer(0, perso.place.position.z, false, 1, DT)
    perso.place.updateMatrixWorld(true)
    for (const nom of SUIVIS) expect(ou(nom).distanceTo(avant.get(nom)!), nom).toBeLessThan(0.06)
  })
})

describe('un corps retenu en l’air', () => {
  it('reste là où le jeu le dit, même remonté de plusieurs coups', () => {
    const perso = new Perso(moule)
    perso.place.rotation.order = 'YXZ'
    const ragdoll = new Ragdoll(perso, new Terrain(terrainVague().elements))
    const bassin = (): number => perso.os('bassin').getWorldPosition(new THREE.Vector3()).y
    const debout = bassin()
    let y = 0
    for (const haut of [2.3, 2.8, 3.4]) {
      ragdoll.lacher({ vx: 0, vy: 1.6, vz: 0.5, ou: null, vrille: 0, culbute: 0, fauche: 0, retenu: true })
      for (let i = 0; i < 30; i++) {
        y += (haut - y) * (1 - Math.exp(-9 / 60))
        ragdoll.replacer()
        perso.place.position.set(0, y, 0)
        perso.place.updateMatrixWorld(true)
        ragdoll.avancer(0, 0, true, 1, DT, true)
        expect(Math.abs(bassin() - debout - y), `à ${y.toFixed(2)} m`).toBeLessThan(0.45)
      }
    }
  })
})
