import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { Elan } from '../src/affichage/elan'

const IMAGE = 1 / 60
/** Tourné de tant de radians autour de la verticale. */
const tourne = (angle: number): number[] => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), angle).toArray()
const angle = ([, y, , w]: readonly number[]): number => 2 * Math.atan2(y!, w!)

describe('l’élan d’un os qui change de geste', () => {
  it.each([
    ['une place', false, (valeur: number) => [valeur, 0, 0], (pose: readonly number[]) => pose[0]!],
    ['une rotation', true, tourne, angle],
  ] as const)('%s : il continue sur sa lancée, puis rejoint le nouveau geste sans sauter', (_, tournant, faire, lire) => {
    const elan = new Elan(tournant)
    const vues: number[] = []
    const montrer = (valeur: number, coupe: boolean) => {
      const pose = faire(valeur)
      elan.suivre(pose, coupe, 0.1, IMAGE)
      vues.push(lire(pose))
    }
    // Il avance de 3 par seconde. À 1, le nouveau geste le veut un peu en arrière, et immobile.
    for (let i = 0; i <= 20; i++) montrer(3 * i * IMAGE, false)
    for (let i = 0; i < 24; i++) montrer(0.98, i === 0)
    const pas = vues.slice(1).map((vue, i) => vue - vues[i]!)
    expect(pas[20]).toBeGreaterThan(0)
    expect(Math.max(...pas.map(Math.abs))).toBeLessThan(0.06)
    expect(vues.at(-1)).toBeCloseTo(0.98, 3)
  })

  it('sans fondu, il y est tout de suite', () => {
    const elan = new Elan(false)
    elan.suivre([0, 0, 0], false, 0.1, IMAGE)
    const pose = [1, 2, 3]
    elan.suivre(pose, true, 0, IMAGE)
    expect(pose).toEqual([1, 2, 3])
  })
})
