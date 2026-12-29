import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { GESTES, LECTURES, repos } from '../../src/persos/premier/affichage/formes/gestes'
import { MAILLONS, Muscle } from '../../src/persos/premier/affichage/formes/muscle'
import { CHARGES } from '../../src/persos/premier/simulation/combat/coups-lourds'

const lire = (geste: string, cote: 'G' | 'D', u: number) => {
  const vers = repos()
  LECTURES[geste]![cote](u, vers)
  return vers
}

describe('les gestes des tentacules', () => {
  it.each(Object.keys(GESTES))('%s : les poses sont dans l’ordre', (nom) => {
    for (const poses of [GESTES[nom]!.G, GESTES[nom]!.D]) {
      poses.forEach((pose, i) => i > 0 && expect(pose.quand).toBeGreaterThan(poses[i - 1]!.quand))
    }
  })

  const charge = (nom: string) => (CHARGES as readonly string[]).includes(nom)
  // Sa garde haute se tient, elle aussi.
  const EN_GARDE = ['Garde haute tentacules', 'Bloque tentacules']
  // Ceux de la mue se tiennent là où la scène les mène : ce qui les suit repart de là.
  const DE_SCENE = ['Mue vacille', 'Mue plie', 'Mue couve']
  it.each(Object.keys(GESTES).filter((nom) => !charge(nom) && !EN_GARDE.includes(nom) && !DE_SCENE.includes(nom)))('%s : finit comme la garde, sans saut', (nom) => {
    for (const cote of ['G', 'D'] as const) expect(lire(nom, cote, 1)).toEqual(repos())
  })

  it.each(Object.keys(GESTES).filter(charge))('%s : part de la garde, et à fond il ne bouge plus', (nom) => {
    for (const cote of ['G', 'D'] as const) {
      // Celui qu'il bat, il le tient déjà.
      if (nom !== 'Charge battage') expect(lire(nom, cote, 0)).toEqual(repos())
      const [presque, fin] = [lire(nom, cote, 0.5), lire(nom, cote, 1)]
      for (const reglage of Object.keys(fin) as (keyof typeof fin)[]) expect(presque[reglage]).toBeCloseTo(fin[reglage], 5)
    }
  })

  it('dans la mue, ils fondent d’où la chute les a laissés', () => {
    for (const cote of ['G', 'D'] as const) {
      expect(lire('Mue couve', cote, 0)).toEqual(lire('Mue plie', cote, 1))
      expect(lire('Mue couve', cote, 1).pousse).toBe(0)
    }
  })

  it('elles ne percent ses bras qu’une fois qu’il s’est ramassé', () => {
    expect(lire('Tentacules poussent', 'G', 0.2).pousse).toBe(0)
    expect(lire('Tentacules poussent', 'G', 0.6).pousse).toBe(1)
  })
})

describe('le muscle', () => {
  const EPAULE = new THREE.Vector3(0, 1.3, 0)
  const BAS = new THREE.Vector3(0.3, -0.9, 0.3).normalize()
  /** Fait vivre un muscle au repos, son épaule poussée d'un coup sur le côté, et rend son bout. */
  const pousser = (images: number, secondes: number) => {
    const muscle = new Muscle(0)
    const base = EPAULE.clone()
    for (let i = 0; i < images * secondes; i++) {
      base.x = Math.min(0.5, (i / images) * 2)
      muscle.avancer(base, BAS, repos(), null, 0, 1 / images)
    }
    return muscle.points
  }

  it('garde sa longueur, tient à l’épaule, et s’arrête au-dessus du sol', () => {
    const points = pousser(60, 2)
    expect(points[0]!.x).toBeCloseTo(0.5)
    const long = points.slice(1).reduce((somme, point, i) => somme + point.distanceTo(points[i]!), 0)
    expect(long).toBeCloseTo(repos().long, 1)
    expect(Math.min(...points.map((point) => point.y))).toBeGreaterThan(0.1)
  })

  it('fait le même mouvement à 30 et à 144 images par seconde', () => {
    for (const secondes of [0.5, 2]) expect(pousser(30, secondes).at(-1)!.distanceTo(pousser(144, secondes).at(-1)!)).toBeLessThan(0.06)
  })

  it('se calme : une seconde et demie après, il ne fait plus qu’onduler', () => {
    expect(pousser(60, 1.75).at(-1)!.distanceTo(pousser(60, 1.85).at(-1)!)).toBeLessThan(0.05)
  })

  it('raidi, il atteint ce qu’il vise, et l’épaule part avant le bout', () => {
    const muscle = new Muscle(0)
    const vise = new THREE.Vector3(0, 1.1, 3)
    for (let i = 0; i < 60; i++) muscle.avancer(EPAULE, BAS, repos(), null, 0, 1 / 60)
    const frappe = { ...repos(), long: EPAULE.distanceTo(vise), raide: 40, poids: 0, plie: 0, crochet: 0 }
    const droit = (i: number) => muscle.points[i]!.distanceTo(new THREE.Vector3().lerpVectors(EPAULE, vise, i / (MAILLONS - 1)))
    for (let i = 0; i < 6; i++) muscle.avancer(EPAULE, BAS, { ...frappe, front: 0.4 }, vise, 0, 1 / 60)
    expect(droit(6)).toBeLessThan(droit(MAILLONS - 1))
    for (let i = 0; i < 12; i++) muscle.avancer(EPAULE, BAS, { ...frappe, front: 1 }, vise, 0, 1 / 60)
    expect(droit(MAILLONS - 1)).toBeLessThan(0.15)
  })

  it('levé, il passe au-dessus de lui avant de s’abattre', () => {
    const muscle = new Muscle(0)
    const vise = new THREE.Vector3(0, 1.1, 3)
    const frappe = { ...repos(), long: 3, raide: 40, poids: 0, plie: 0, crochet: 0, front: 1 }
    const bout = (leve: number) => {
      for (let i = 0; i < 30; i++) muscle.avancer(EPAULE, BAS, { ...frappe, leve, leveBout: leve }, vise, 0, 1 / 60)
      return muscle.points.at(-1)!
    }
    expect(bout(90).y).toBeGreaterThan(4)
    expect(bout(170).z).toBeLessThan(-2.5)
    expect(bout(0).distanceTo(vise)).toBeLessThan(0.15)
  })

  it('ne passe jamais sous le sol, même quand il s’y écrase', () => {
    const muscle = new Muscle(0)
    for (let i = 0; i < 90; i++) {
      muscle.avancer(EPAULE, BAS, { ...repos(), long: 2, poids: 1, crochet: 0 }, null, 0, 1 / 60)
      for (const point of muscle.points) expect(point.y).toBeGreaterThan(0)
    }
  })
})
