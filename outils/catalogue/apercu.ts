/** Une petite scène qui fait jouer en boucle une animation sur un modèle, avec ses couleurs. */
import * as THREE from 'three'
import type { Perso } from '../../src/affichage/perso'

const SOMMETS = `
#include <common>
#include <skinning_pars_vertex>
attribute vec3 clair;
attribute vec3 ombre;
varying vec3 vClair;
varying vec3 vOmbre;
varying vec3 vNormale;
void main() {
  vClair = clair;
  vOmbre = ombre;
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  vNormale = mat3(modelMatrix) * objectNormal;
  #include <begin_vertex>
  #include <skinning_vertex>
  vec4 monde = modelMatrix * vec4(transformed, 1.0);
  gl_Position = projectionMatrix * viewMatrix * monde;
#ifdef MOTIF
  vec4 devant = projectionMatrix * viewMatrix * vec4(monde.xyz + normalize(cameraPosition - monde.xyz) * 0.006, 1.0);
  gl_Position.z = devant.z / devant.w * gl_Position.w;
#endif
}
`

/** Deux tons, comme dans le jeu : au jour ou à l'ombre. */
const APLATS = `
varying vec3 vClair;
varying vec3 vOmbre;
varying vec3 vNormale;
void main() {
  vec3 n = normalize(vNormale) * (gl_FrontFacing ? 1.0 : -1.0);
  gl_FragColor = vec4(mix(vOmbre, vClair, step(0.06, dot(n, normalize(vec3(0.45, 0.75, 0.5))))), 1.0);
}
`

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
  // Les tons du jeu sont écrits tels quels : pas de lumière qui les délave.
  scene.background = new THREE.Color().setStyle('#2a2536', THREE.LinearSRGBColorSpace)
  rendu.outputColorSpace = THREE.LinearSRGBColorSpace
  const sol = new THREE.GridHelper(40, 40, new THREE.Color().setStyle('#5c5470', THREE.LinearSRGBColorSpace), new THREE.Color().setStyle('#3d3750', THREE.LinearSRGBColorSpace))
  scene.add(sol)
  const camera = new THREE.PerspectiveCamera(32, (toile.clientWidth || 340) / (toile.clientHeight || 400), 0.1, 60)

  const { moule } = perso
  const matiere = moule.sommets.getAttribute('matiere')
  const [clairs, ombres] = [moule.couleurs.uClair.value, moule.couleurs.uOmbre.value].map((tons) => {
    const couleurs = new Float32Array(matiere.count * 3)
    for (let i = 0; i < matiere.count; i++) tons[matiere.getX(i)]!.toArray(couleurs, i * 3)
    return new THREE.BufferAttribute(couleurs, 3)
  }) as [THREE.BufferAttribute, THREE.BufferAttribute]
  // Ses pièces, puis les dessins posés dessus (les yeux, la bouche, les os du pantalon), comme le jeu les dessine :
  // tirés un peu vers l'œil pour ne pas s'enfoncer dans ce qui les porte.
  const formes = [perso.pleins, perso.motifs].map((forme, i) => {
    const geometrie = forme.clone()
    geometrie.setAttribute('clair', clairs)
    geometrie.setAttribute('ombre', ombres)
    const materiau = new THREE.ShaderMaterial({ vertexShader: SOMMETS, fragmentShader: APLATS, side: THREE.DoubleSide, depthWrite: i === 0, defines: i === 1 ? { MOTIF: 1 } : {} })
    const objet = perso.objet(geometrie, materiau)
    objet.renderOrder = i
    objet.frustumCulled = false
    perso.place.add(objet)
    return { geometrie, materiau }
  })
  scene.add(perso.place)

  const melangeur = new THREE.AnimationMixer(perso.modele)
  const os: THREE.Object3D[] = []
  perso.modele.traverse((o) => void ((o as THREE.Bone).isBone && os.push(o)))
  /** La caméra se pose pour tenir tout le geste dans l'image : bras levés, couché, ou parti plus loin. */
  const cadrer = (duree: number) => {
    const boite = new THREE.Box3()
    const ici = new THREE.Vector3()
    for (let i = 0; i <= 16; i++) {
      if (duree > 0) melangeur.setTime((i / 16) * duree * 0.999)
      perso.place.updateMatrixWorld(true)
      for (const o of os) boite.expandByPoint(o.getWorldPosition(ici))
    }
    boite.expandByScalar(0.22)
    boite.min.y = Math.min(boite.min.y, 0)
    const centre = boite.getCenter(new THREE.Vector3())
    const taille = boite.getSize(new THREE.Vector3())
    const demi = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    // De trois quarts, la largeur vue mêle celle et la profondeur de la boîte.
    const loin = Math.max(taille.y / 2 / demi, (taille.x * 0.84 + taille.z * 0.55) / 2 / (demi * camera.aspect), 2.6) + Math.max(taille.x, taille.z) * 0.3
    camera.position.copy(centre).addScaledVector(new THREE.Vector3(2.1, 0.45, 3.2).normalize(), loin)
    camera.lookAt(centre)
  }
  let duree = 0
  let fige: number | null = null
  let temps = 0
  let avant = performance.now()
  const dessiner = () => {
    const maintenant = performance.now()
    temps += Math.min(0.1, Math.max(0, (maintenant - avant) / 1000))
    avant = maintenant
    if (duree > 0) melangeur.setTime(fige === null ? temps % duree : fige * duree)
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
      cadrer(duree)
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
