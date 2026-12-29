/** Une petite scène qui fait jouer en boucle une animation sur un modèle, avec ses couleurs. */
import * as THREE from 'three'
import type { Perso } from '../../src/affichage/perso'

export interface Apercu {
  /** `tenue` : l'instant, en part de l'animation, où la figer : une pose. */
  montrer(anim: string, tenue?: number): void
  fermer(): void
}

/**
 * `perso` : un corps tel que les scènes le montrent, déjà habillé (le premier n'a ni tête ni mains tant qu'aucune forme
 * n'est choisie). Rien n'est rendu si ce navigateur ne sait pas dessiner : le choix marche quand même.
 */
export function creerApercu(toile: HTMLCanvasElement, perso: Perso): Apercu | null {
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

  const { moule } = perso
  const matiere = moule.sommets.getAttribute('matiere')
  const tons = moule.couleurs.uClair.value
  const couleurs = new Float32Array(matiere.count * 3)
  const ton = new THREE.Color()
  for (let i = 0; i < matiere.count; i++) {
    const t = tons[matiere.getX(i)]!
    ton.setRGB(t.x, t.y, t.z, THREE.SRGBColorSpace).toArray(couleurs, i * 3)
  }
  const teinte = new THREE.BufferAttribute(couleurs, 3)
  // Ses pièces, puis les dessins posés dessus : les yeux, la bouche, les coutures.
  const formes = [perso.pleins, perso.motifs].map((forme, i) => {
    const geometrie = forme.clone()
    geometrie.setAttribute('color', teinte)
    const materiau = new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: i === 1, polygonOffsetFactor: -1, polygonOffsetUnits: -3000 })
    perso.place.add(perso.objet(geometrie, materiau))
    return { geometrie, materiau }
  })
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
      for (const { geometrie, materiau } of formes) {
        geometrie.dispose()
        materiau.dispose()
      }
      rendu.dispose()
      rendu.forceContextLoss()
    },
  }
}
