import * as THREE from 'three'
import { borner } from '../../src/commun/maths'

/** Un objectif long, comme sur un dessin en trois vues. */
const OUVERTURE = 24
export const ANGLES: Readonly<Record<string, readonly [tour: number, hausse: number]>> = {
  ...{ face: [0, 0], 'trois-quarts': [0.75, 0.08], profil: [Math.PI / 2, 0], autre: [-Math.PI / 2, 0], dos: [Math.PI, 0], dessus: [Math.PI / 2, 1.4] },
}

/** D'où on regarde : on tourne autour d'un point, on s'en approche, on le déplace. */
export class Oeil {
  readonly camera = new THREE.PerspectiveCamera(OUVERTURE, 1, 0.05, 400)
  tour = 0.75
  hausse = 0.08
  /** La hauteur que couvre l'image, en mètres. */
  large = 2.5
  readonly vise = new THREE.Vector3(0, 0.9, 0.2)

  placer(camera = this.camera, autour?: THREE.Vector3): void {
    const { tour, hausse } = this
    const large = this.large * Math.max(1, 0.8 / camera.aspect)
    const loin = large / 2 / Math.tan((OUVERTURE * Math.PI) / 360)
    const centre = autour ? autour.clone().add(this.vise).setY(this.vise.y) : this.vise
    camera.clearViewOffset()
    camera.fov = OUVERTURE
    camera.near = Math.max(0.05, loin - 12)
    camera.far = loin + 300
    camera.position.set(Math.sin(tour) * Math.cos(hausse), Math.sin(hausse), Math.cos(tour) * Math.cos(hausse)).multiplyScalar(loin).add(centre)
    camera.lookAt(centre)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld(true)
  }

  tourner(dx: number, dy: number): void {
    this.tour -= dx * 0.008
    this.hausse = borner(this.hausse + dy * 0.006, -0.5, 1.5)
  }

  deplacer(dx: number, dy: number, hauteur: number): void {
    const metre = this.large / hauteur
    const droite = new THREE.Vector3(Math.cos(this.tour), 0, -Math.sin(this.tour))
    this.vise.addScaledVector(droite, -dx * metre).setY(borner(this.vise.y + dy * metre, -0.2, 8))
    this.vise.set(borner(this.vise.x, -6, 6), this.vise.y, borner(this.vise.z, -6, 6))
  }

  approcher(fois: number): void {
    this.large = borner(this.large * fois, 0.3, 14)
  }
}

/** Glisser tourne, la molette approche, clic droit ou Maj déplace, deux doigts font les deux. */
export function ecouter(toile: HTMLElement, oeil: () => Oeil, change: () => void): void {
  const doigts = new Map<number, { x: number; y: number }>()
  toile.addEventListener('contextmenu', (evenement) => evenement.preventDefault())
  toile.addEventListener('pointerdown', (evenement) => {
    toile.setPointerCapture(evenement.pointerId)
    doigts.set(evenement.pointerId, { x: evenement.clientX, y: evenement.clientY })
  })
  toile.addEventListener('pointermove', (evenement) => {
    const avant = doigts.get(evenement.pointerId)
    if (!avant) return
    const ici = { x: evenement.clientX, y: evenement.clientY }
    const [dx, dy] = [ici.x - avant.x, ici.y - avant.y]
    const autre = [...doigts].find(([numero]) => numero !== evenement.pointerId)?.[1]
    if (autre) {
      const ecart = (a: { x: number; y: number }) => Math.max(1, Math.hypot(a.x - autre.x, a.y - autre.y))
      oeil().approcher(ecart(avant) / ecart(ici))
      oeil().deplacer(dx / 2, dy / 2, toile.clientHeight)
    } else if (evenement.buttons & 6 || evenement.shiftKey) oeil().deplacer(dx, dy, toile.clientHeight)
    else oeil().tourner(dx, dy)
    doigts.set(evenement.pointerId, ici)
    change()
  })
  for (const fin of ['pointerup', 'pointercancel'] as const) toile.addEventListener(fin, ({ pointerId }) => doigts.delete(pointerId))
  toile.addEventListener(
    'wheel',
    (evenement) => {
      evenement.preventDefault()
      oeil().approcher(Math.exp(borner(evenement.deltaY, -120, 120) * 0.0016))
      change()
    },
    { passive: false },
  )
}
