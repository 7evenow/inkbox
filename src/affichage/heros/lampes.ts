import * as THREE from 'three'
import type { Uniformes } from '../materiau'

/** Là où un nuanceur écrit ça, il reçoit les lampes. */
const ICI = '// (lampes)'
const BLOC = `layout(std140) uniform Lampes {
  highp vec4 uLampes[LAMPES];      // où elles sont, et jusqu'où elles portent
  highp vec3 uTeintes[LAMPES];     // leur couleur à l'écran, et leur force dedans
  highp vec3 uVers[LAMPES];        // vers où elles éclairent
  highp mat4 uVersLampe[LAMPES];   // de la ville à ce que voit chacune
  highp float uSimples[LAMPES];    // 1 : une enseigne lointaine, aux ombres simples
};`
/** Dans l'ordre du bloc. */
const NOMS = ['uLampes', 'uTeintes', 'uVers', 'uVersLampe', 'uSimples'] as const

/** Les lampes de la ville, rangées une fois pour toutes dans la carte graphique : elles n'y partent qu'une fois par image, quel que soit le nombre de passes qui les lisent. */
export class LampesPartagees {
  private readonly groupe = new THREE.UniformsGroup().setName('Lampes')
  /** Ce qui s'envoie encore à chaque passe. */
  readonly reste: Uniformes

  constructor(lampes: Uniformes) {
    this.reste = { ...lampes }
    for (const nom of NOMS) {
      this.groupe.add(lampes[nom] as THREE.Uniform)
      delete this.reste[nom]
    }
  }

  /** Les donne à un matériau, si son nuanceur les demande. */
  brancher(materiau: THREE.ShaderMaterial): THREE.ShaderMaterial {
    if (!materiau.fragmentShader.includes(ICI)) return materiau
    materiau.fragmentShader = materiau.fragmentShader.replace(ICI, BLOC)
    materiau.uniformsGroups = [this.groupe]
    return materiau
  }
}
