import * as THREE from 'three'
import { estUnNeon, MATIERES, numeroDeMatiere } from './palette'

/** Une couleur écrite dans le code est exactement celle qu'on voit : aucune conversion. */
THREE.ColorManagement.enabled = false

export type Uniformes = Record<string, THREE.IUniform>

const reunir = (morceaux: string | readonly string[]): string => (typeof morceaux === 'string' ? morceaux : morceaux.join('\n'))

/** Ce qu'un nuanceur de la ville ou d'un perso déclare. Il reçoit alors de quoi écrire toutes les images dont le look a besoin. */
const SORTIE = 'out vec4 couleur;'

/**
 * Les aplats. Un nuanceur donne sa couleur dans `couleur`, comme elle est, sans lumière ni ombre : c'est le look (heros/partage.js) qui
 * éclaire tout. Il peut dire plus, avec les autres noms.
 */
const APLATS = `
layout(location = 0) out highp vec4 sClair;
layout(location = 1) out highp vec4 sOmbre;
layout(location = 2) out highp vec4 sLueur;
layout(location = 3) out highp vec4 sNature;
vec4 couleur = vec4(0., 0., 0., 1.);  // sa couleur au soleil. L'alpha : ce qu'elle cache, pour ce qui est transparent
vec3 aLOmbre = vec3(-1.);             // sa couleur à l'ombre. Rien : la même
vec3 lueur = vec3(0.);                // la lumière qu'elle ajoute, que rien n'assombrit
vec4 nature = vec4(0.);               // sa famille (0 : selon son trait) ; ce qui brille, ou où commence son ombre ; ce qui se fond dans l'air
`

/** De la lumière pure : elle se pose par-dessus l'image, sans rien changer à ce qu'il y a dessous. */
const DE_LUMIERE = 'sLueur = couleur; sClair = sOmbre = sNature = vec4(0.);'
const D_UNE_MATIERE = 'sClair = couleur; sOmbre = vec4(aLOmbre.r < 0. ? couleur.rgb : aLOmbre, couleur.a);'

/** Les données du trait, et la forme : un point au repos et sa famille pour un corps, la face lisse et 1 si elle est texturée pour le décor. */
const TRACE = `
layout(location = 0) out highp vec4 couleur;
layout(location = 1) out highp vec4 forme;
`

/** Ajoute à un nuanceur ce que les images de la ville attendent en plus de sa couleur. */
function completer(fragment: string, lumiere: boolean, transparent: boolean): string {
  if (!fragment.includes(SORTIE)) return fragment
  const trace = fragment.includes('marquer(')
  const corps = fragment.replace(SORTIE, trace ? TRACE : APLATS).replace(/\bvoid main\(\)/, 'void peindreIci()')
  if (trace) return `${corps}\nvoid main() { forme = vec4(0.); peindreIci(); }`
  // Ce qui est transparent garde la famille de ce qu'il couvre, sauf s'il en donne une.
  const sienne = transparent ? 'sLueur = vec4(lueur, 0.); sNature = vec4(nature.xyz, nature.x > 0. ? nature.w : 0.);' : 'sLueur = vec4(lueur, 1.); sNature = nature;'
  return `${corps}\nvoid main() { peindreIci(); ${lumiere ? DE_LUMIERE : D_UNE_MATIERE + ' ' + sienne} }`
}

/** Un matériau écrit à la main. Un nuanceur peut être découpé en morceaux partagés. */
export function materiau(
  vertex: string | readonly string[],
  fragment: string | readonly string[],
  uniforms: Uniformes = {},
  options: THREE.ShaderMaterialParameters = {},
): THREE.ShaderMaterial {
  const lumiere = options.blending === THREE.CustomBlending
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: reunir(vertex),
    fragmentShader: completer(reunir(fragment), lumiere, options.transparent === true),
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
    // De la lumière : l'alpha garde ce qu'elle laisse voir de ce qui est dessous. Ce qui s'ajoute ne cache rien.
    ...(lumiere && { blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: options.blendDst === THREE.OneFactor ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor }),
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
