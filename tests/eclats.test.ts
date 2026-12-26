import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { Eclats } from '../src/affichage/eclats'

const eclat = (x: number, force = 1) => ({ x, y: 0, z: 0, portee: 5, couleur: [1, 0.5, 0] as const, force })

describe('les lumières des effets', () => {
  it('sans aucune, rien ne se calcule', () => {
    const eclats = new Eclats()
    eclats.allumer(eclat(1, 0))
    eclats.placer(new THREE.Vector3())
    expect(eclats.uniformes.uAllumes.value).toBe(0)
  })

  it('trop nombreuses, les plus fortes restent, à leur place depuis la caméra', () => {
    const eclats = new Eclats()
    for (let i = 1; i <= 7; i++) eclats.allumer(eclat(i, i / 7))
    eclats.placer(new THREE.Vector3(2, 0, 0))
    const { uAllumes, uEclats } = eclats.uniformes
    expect(uEclats.value.slice(0, uAllumes.value).map(({ x }) => x)).toEqual([5, 4, 3, 2])
  })

  it('elles s’éteignent toutes seules à l’image suivante', () => {
    const eclats = new Eclats()
    eclats.allumer(eclat(1))
    eclats.eteindre()
    eclats.placer(new THREE.Vector3())
    expect(eclats.uniformes.uAllumes.value).toBe(0)
  })
})
