// Les particules : des pétales et des poussières qui flottent autour du perso. Leurs nuanceurs sont ceux du jeu (src/affichage/heros/partage.js).
import * as THREE from 'three'
import { GRAINS, GRAINS_SOMMETS, semer } from '../../src/affichage/heros/partage.js'

export function particules(uniforms, combien = 3000) {
  const forme = new THREE.BufferGeometry()
  forme.setAttribute('position', new THREE.BufferAttribute(new Float32Array(combien * 3), 3))
  forme.setAttribute('graine', new THREE.BufferAttribute(semer(combien), 4))
  const matiere = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthTest: false, depthWrite: false, uniforms, vertexShader: GRAINS_SOMMETS, fragmentShader: GRAINS })
  const points = new THREE.Points(forme, matiere)
  points.frustumCulled = false
  return points
}
