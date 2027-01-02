import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import type { Perso } from '../../src/affichage/perso'
import { Liant } from '../../src/persos/deuxieme/affichage/liant'

/** Un corps dont on écrit la pose à la main. */
function corps(): { perso: Perso; os: (nom: string) => THREE.Object3D } {
  const tous = new Map<string, THREE.Object3D>()
  const os = (nom: string): THREE.Object3D => tous.get(nom) ?? (tous.set(nom, new THREE.Object3D()), tous.get(nom)!)
  return { perso: { os } as unknown as Perso, os }
}
const Y = new THREE.Vector3(0, 1, 0)

describe('d’un geste à l’autre', () => {
  for (const images of [60, 144])
    it(`à ${images} images par seconde, un bras ne saute pas, et finit dans le nouveau geste`, () => {
      const { perso, os } = corps()
      const [liant, bras, dt] = [new Liant(perso), os('brasG'), 1 / images]
      const angles: number[] = []
      for (let i = 0; i < images; i++) {
        const t = i * dt
        if (i === images / 2) liant.lier()
        bras.quaternion.setFromAxisAngle(Y, i < images / 2 ? t * 4 : 0.9)
        liant.avancer(dt)
        angles.push(2 * Math.atan2(bras.quaternion.y, bras.quaternion.w))
      }
      const vitesses = angles.slice(1).map((angle, i) => (angle - angles[i]!) / dt)
      const sauts = vitesses.slice(1).map((v, i) => Math.abs(v - vitesses[i]!))
      // Sans rien, il passerait de 2 à 0,9 radian en une seule image.
      expect(Math.max(...sauts)).toBeLessThan(images === 60 ? 12 : 9)
      expect(angles.at(-1)).toBeCloseTo(0.9, 2)
    })

  it('un tour qui continue ne s’emballe pas', () => {
    const { perso, os } = corps()
    const [liant, racine, dt] = [new Liant(perso), os('racine'), 1 / 60]
    for (let i = 0; i < 60; i++) {
      if (i === 30) liant.lier()
      const but = new THREE.Quaternion().setFromAxisAngle(Y, i * dt * 21)
      racine.quaternion.copy(but)
      liant.avancer(dt)
      expect(racine.quaternion.angleTo(but)).toBeLessThan(0.02)
    }
  })
})
