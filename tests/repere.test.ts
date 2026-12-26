import * as THREE from 'three'
import { expect, it } from 'vitest'
import { viser } from '../src/interface/repere'

/** Une caméra à hauteur d'homme, qui regarde vers les z qui montent. */
const oeil = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 500)
oeil.position.set(0, 1.3, 0)
oeil.lookAt(0, 1.3, 10)
oeil.updateMatrixWorld()

it('devant lui, le point se pose sur ce qu’il montre', () => {
  const { x, y, vers } = viser({ x: 0, y: 0, z: 40 }, oeil)
  expect(vers).toBeNull()
  expect(Math.abs(x) + Math.abs(y)).toBeLessThan(1e-6)
})

it('hors de l’image, il se range au bord, du côté où il faut se tourner', () => {
  // Les x montent à sa gauche.
  const gauche = viser({ x: 40, y: 0, z: 0 }, oeil)
  const droite = viser({ x: -40, y: 0, z: -4 }, oeil)
  const derriere = viser({ x: 0, y: 0, z: -40 }, oeil)
  const enHaut = viser({ x: 0, y: 60, z: 20 }, oeil)
  expect(gauche.x).toBeCloseTo(-0.93)
  expect(droite.x).toBeCloseTo(0.93)
  expect(derriere.y).toBeCloseTo(-0.84)
  expect(enHaut.y).toBeCloseTo(0.84)
  for (const { vers } of [gauche, droite, derriere, enHaut]) expect(vers).not.toBeNull()
})

it('en se tournant peu à peu, il fait le tour du bord sans jamais sauter', () => {
  let avant: { x: number; y: number } | null = null
  for (let degres = 0; degres < 360; degres += 0.5) {
    const angle = (degres * Math.PI) / 180
    const ici = viser({ x: Math.sin(angle) * 40, y: 0, z: Math.cos(angle) * 40 }, oeil)
    if (avant) expect(Math.hypot(ici.x - avant.x, ici.y - avant.y)).toBeLessThan(0.12)
    avant = ici
  }
})
