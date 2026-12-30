import * as THREE from 'three'
import { estUnNeon, MATIERES, numeroDeMatiere } from './palette'

/** Une couleur écrite dans le code est exactement celle qu'on voit : aucune conversion. */
THREE.ColorManagement.enabled = false

export type Uniformes = Record<string, THREE.IUniform>

const reunir = (morceaux: string | readonly string[]): string => (typeof morceaux === 'string' ? morceaux : morceaux.join('\n'))

/** Un matériau écrit à la main. Un nuanceur peut être découpé en morceaux partagés. */
export function materiau(
  vertex: string | readonly string[],
  fragment: string | readonly string[],
  uniforms: Uniformes = {},
  options: THREE.ShaderMaterialParameters = {},
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: reunir(vertex),
    fragmentShader: reunir(fragment),
    uniforms,
    defines: {
      MATIERES: MATIERES.length,
      SOL: numeroDeMatiere('sol'),
      IMMEUBLE: numeroDeMatiere('immeuble'),
      BRIQUE: numeroDeMatiere('brique'),
      BRIQUE_SOMBRE: numeroDeMatiere('briqueSombre'),
      CREPI: numeroDeMatiere('crepi'),
      BETON: numeroDeMatiere('beton'),
      VERRE: numeroDeMatiere('verre'),
      VITRINE: numeroDeMatiere('vitrine'),
      ASPHALTE: numeroDeMatiere('asphalte'),
      TROTTOIR: numeroDeMatiere('trottoir'),
      // Les néons ferment la liste des matières.
      NEONS: MATIERES.findIndex(estUnNeon),
    },
    ...options,
  })
}

/** Ce qui change à chaque image dans une forme, par sommet : `taille` nombres chacun. */
export function attributVif(valeurs: THREE.TypedArray, taille: number): THREE.BufferAttribute {
  return new THREE.BufferAttribute(valeurs, taille).setUsage(THREE.DynamicDrawUsage)
}

/** Un seul triangle, plus grand que l'écran : tout ce qui se calcule en plein écran s'en sert. */
export function pleinEcran(): THREE.BufferGeometry {
  const geometrie = new THREE.BufferGeometry()
  geometrie.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
  geometrie.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2))
  return geometrie
}
