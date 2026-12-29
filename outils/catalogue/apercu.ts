/** Une petite scène qui fait jouer en boucle une animation sur un modèle, avec ses couleurs. */
import * as THREE from 'three'
import type { Moule } from '../../src/affichage/moule'
import { Perso } from '../../src/affichage/perso'

/** La tenue ordinaire : sans elle, les pièces qui changent avec la forme (tête, mains, cheveux du premier) manquent. */
class Habille extends Perso {
  habiller(): this {
    this.montrer(['humain', 'sans_capuche', 'ailleurs'])
    return this
  }
}

export interface Apercu {
  /** `tenue` : l'instant, en part de l'animation, où la figer : une pose. */
  montrer(anim: string, tenue?: number): void
  fermer(): void
}

/** Rien si ce navigateur ne sait pas dessiner : le choix marche quand même. */
export function creerApercu(toile: HTMLCanvasElement, moule: Moule): Apercu | null {
  let rendu: THREE.WebGLRenderer
  try {
    rendu = new THREE.WebGLRenderer({ canvas: toile, antialias: true })
  } catch {
    return null
  }
  if (!rendu.setAnimationLoop) return null
  rendu.setPixelRatio(Math.min(devicePixelRatio, 2))
  rendu.setSize(toile.clientWidth || 340, toile.clientHeight || 400, false)
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#2a2536')
  const soleil = new THREE.DirectionalLight('#fff4e6', 2.2)
  soleil.position.set(2, 4, 3)
  scene.add(soleil, new THREE.HemisphereLight('#cfd8ff', '#40324a', 1.6))
  const sol = new THREE.GridHelper(40, 40, '#5c5470', '#3d3750')
  scene.add(sol)
  const camera = new THREE.PerspectiveCamera(32, (toile.clientWidth || 340) / (toile.clientHeight || 400), 0.1, 60)

  const perso = new Habille(moule).habiller()
  const geometrie = perso.pleins.clone()
  // Les dessins (yeux, bouche, liserés), posés juste devant ce qui les porte.
  const dessins = perso.motifs.clone()
  const matiere = moule.sommets.getAttribute('matiere')
  const tons = moule.couleurs.uClair.value
  const couleurs = new Float32Array(matiere.count * 3)
  const ton = new THREE.Color()
  for (let i = 0; i < matiere.count; i++) {
    const t = tons[matiere.getX(i)]!
    ton.setRGB(t.x, t.y, t.z, THREE.SRGBColorSpace).toArray(couleurs, i * 3)
  }
  geometrie.setAttribute('color', new THREE.BufferAttribute(couleurs, 3))
  dessins.setAttribute('color', geometrie.getAttribute('color'))
  const materiau = new THREE.MeshLambertMaterial({ vertexColors: true })
  const devant = new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })
  perso.place.add(perso.objet(geometrie, materiau), perso.objet(dessins, devant))
  scene.add(perso.place)

  const melangeur = new THREE.AnimationMixer(perso.modele)
  const bassin = perso.a('bassin') ? perso.os('bassin') : perso.modele
  const vise = new THREE.Vector3(0, 0.95, 0)
  const ici = new THREE.Vector3()
  let duree = 0
  let fige: number | null = null
  let temps = 0
  let avant = performance.now()
  const dessiner = () => {
    const maintenant = performance.now()
    temps += Math.min(0.1, Math.max(0, (maintenant - avant) / 1000))
    avant = maintenant
    if (duree > 0) melangeur.setTime(fige === null ? temps % duree : fige * duree)
    perso.place.updateMatrixWorld(true)
    bassin.getWorldPosition(ici)
    // La caméra suit ce qui se déplace, sans sauter à chaque pas.
    vise.lerp(ici.setY(Math.max(0.95, ici.y)), 0.15)
    camera.position.set(vise.x + 2.6, vise.y + 0.55, vise.z + 3.9)
    camera.lookAt(vise)
    rendu.render(scene, camera)
  }
  rendu.setAnimationLoop(dessiner)
  return {
    montrer(anim, tenue) {
      melangeur.stopAllAction()
      const clip = moule.animations.get(anim)
      duree = clip?.duration ?? 0
      fige = tenue ?? null
      temps = 0
      if (clip) melangeur.clipAction(clip).play()
    },
    fermer() {
      rendu.setAnimationLoop(null)
      geometrie.dispose()
      materiau.dispose()
      dessins.dispose()
      devant.dispose()
      rendu.dispose()
      rendu.forceContextLoss()
    },
  }
}
