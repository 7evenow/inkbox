import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { construireDecor } from '../src/affichage/decor'
import { Morceaux } from '../src/affichage/morceaux'
import { Places } from '../src/affichage/places'
import type { Ville } from '../src/ville/elements'
import { enX, enZ } from '../src/ville/grand-quartier/plan'
import { salleEssai } from '../src/ville/salle-essai'
import { grandeVille } from './grande-ville'

/** Ce qu'un ordinateur portable dessine sans peine dans une image, en triangles et en objets. */
const BUDGET = { triangles: 420_000, objets: 170 }
/** Une course à pleine vitesse, à soixante images par seconde. En mètres par image. */
const FONCER = 45 / 60

const monter = (ville: Ville) => {
  const [image, encre, ombre] = [new THREE.Scene(), new THREE.Scene(), new THREE.Scene()]
  const matiere = new THREE.MeshBasicMaterial()
  return { image, encre, ombre, morceaux: new Morceaux({ image, encre, ombre, aplats: matiere, trait: matiere, noir: matiere, grillage: matiere }, ville.elements) }
}

const triangles = (objet: THREE.Object3D) => (objet as THREE.Mesh).geometry.index!.count / 3

/** Ce que la carte graphique dessinerait de cette scène, vue d'ici. */
const vus = (scene: THREE.Scene, x: number, y: number, z: number, cap: number) => {
  const oeil = new THREE.PerspectiveCamera(60, 16 / 9, 0.12, 700)
  oeil.position.set(x, y, z)
  oeil.lookAt(x + Math.sin(cap), y, z + Math.cos(cap))
  oeil.updateMatrixWorld()
  const champ = new THREE.Frustum().setFromProjectionMatrix(oeil.projectionMatrix.clone().multiply(oeil.matrixWorldInverse))
  return scene.children.filter((objet) => champ.intersectsObject(objet))
}

describe('la ville par morceaux', () => {
  it('autour de lui, il ne manque rien', () => {
    const ville = salleEssai()
    const { encre, ombre, morceaux } = monter({ ...ville, elements: ville.elements.filter(({ x, z }) => Math.hypot(x, z) < 180) })
    morceaux.suivre(0, 0)
    const attendus = triangles(new THREE.Mesh(construireDecor(ville.elements.filter(({ x, z }) => Math.hypot(x, z) < 180))))
    for (const scene of [encre, ombre]) expect(scene.children.reduce((somme, objet) => somme + triangles(objet), 0)).toBe(attendus)
  })

  it('à pleine vitesse, il ne rattrape jamais une silhouette, et aucun morceau ne disparaît', () => {
    const { encre, morceaux } = monter(grandeVille(9))
    const immeubles = encre.children.length
    morceaux.suivre(0, -250)
    let pire = 0
    for (let z = -250; z < 250; z += FONCER) {
      morceaux.suivre(0, z)
      if (!morceaux.charge(0, z, 100)) pire++
      expect(encre.children.length).toBe(immeubles)
    }
    expect(pire).toBe(0)
    // Derrière lui, les détails sont partis : la mémoire ne grossit pas avec le chemin parcouru.
    const { charges, tous } = morceaux.compte
    expect(charges).toBeLessThan(tous / 2)
  })

  it('s’il réapparaît ailleurs, tout est déjà là', () => {
    const { morceaux } = monter(grandeVille(9))
    morceaux.suivre(-300, -300)
    expect(morceaux.charge(250, 250, 90)).toBe(false)
    morceaux.suivre(250, 250)
    expect(morceaux.charge(250, 250, 90)).toBe(true)
  })

  /** Le pire de ce que dessine une image, en tournant sur soi-même. */
  const pire = (image: THREE.Scene, x: number, y: number, z: number) => {
    const total = { triangles: 0, objets: 0 }
    for (let cap = 0; cap < 2 * Math.PI; cap += Math.PI / 8) {
      const objets = vus(image, x, y, z, cap)
      total.triangles = Math.max(total.triangles, objets.reduce((somme, objet) => somme + triangles(objet), 0))
      total.objets = Math.max(total.objets, objets.length)
    }
    return total
  }

  it('dans le premier quartier, une image ne dessine jamais trop, en bas comme sur les toits', () => {
    const { image, morceaux } = monter(salleEssai())
    for (const [u, y, v] of [[-60, 2, 0], [-160, 2, -30], [-250, 2, 130], [-355, 6, -31], [-100, 2, 73], [-60, 30, 0], [-300, 25, 115], [-214, 84, -3]] as const) {
      morceaux.suivre(enX(u), enZ(v))
      const { triangles, objets } = pire(image, enX(u), y, enZ(v))
      expect(triangles).toBeLessThan(BUDGET.triangles)
      expect(objets).toBeLessThan(BUDGET.objets)
    }
  })

  it('une ville sept fois plus grande ne coûte pas beaucoup plus cher à dessiner', () => {
    const [petite, immense] = [5, 13].map((cote) => {
      const { image, morceaux } = monter(grandeVille(cote))
      morceaux.suivre(0, 0)
      return pire(image, 0, 2, 0)
    }) as [ReturnType<typeof pire>, ReturnType<typeof pire>]
    expect(immense.triangles).toBeLessThan(petite.triangles * 1.35)
    expect(immense.objets).toBeLessThan(BUDGET.objets)
  })
})

describe('les lampes d’une grande ville', () => {
  const lampes = grandeVille(5).lampes!

  it('s’il y a de la place pour toutes, rien ne change jamais', () => {
    const places = new Places(lampes.slice(0, 25), 32)
    for (let z = -200; z < 200; z += 10) expect(places.avancer({ x: 0, y: 2, z }, 1 / 60, () => true)).toEqual([])
    expect(places.lampes).toEqual(lampes.slice(0, 25).map((_, i) => i))
    expect(places.allumage.every((allumage) => allumage === 1)).toBe(true)
  })

  it('celles qui sont près de lui sont allumées, et aucune ne saute', () => {
    const places = new Places(lampes, 32)
    places.avancer({ x: 0, y: 2, z: -150 }, 1 / 60, () => true)
    let avant = [...places.allumage]
    let lampesAvant = [...places.lampes]
    for (let z = -150; z < 150; z += 10 / 60) {
      places.avancer({ x: 0, y: 2, z }, 1 / 60, () => true)
      expect(new Set(places.lampes).size).toBe(32)
      places.allumage.forEach((allumage, i) => {
        if (places.lampes[i] === lampesAvant[i]) expect(Math.abs(allumage - avant[i]!)).toBeLessThan(0.07)
        else expect([avant[i]! < 0.07, allumage]).toEqual([true, 0])
      })
      lampes.forEach((lampe, n) => {
        if (Math.hypot(lampe.x, lampe.y - 2, lampe.z - z) > 12) return
        expect(places.allumage[places.lampes.indexOf(n)]).toBe(1)
      })
      avant = [...places.allumage]
      lampesAvant = [...places.lampes]
    }
  })

  it('une lampe attend son ombre pour s’allumer', () => {
    const places = new Places(lampes, 32)
    places.avancer({ x: 0, y: 2, z: 0 }, 1 / 60, () => true)
    let changees: number[] = []
    for (let z = 0; z < 39 && !changees.length; z += 0.2) changees = places.avancer({ x: 0, y: 2, z }, 1 / 60, () => true)
    const [place] = changees
    for (let i = 0; i < 100; i++) places.avancer({ x: 0, y: 2, z: 20 }, 1 / 60, (i) => i !== place)
    expect(places.allumage[place!]).toBe(0)
  })
})
