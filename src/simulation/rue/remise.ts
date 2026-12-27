import type { Jeu } from '../jeu'
import type { Point } from './incident'
import type { Passant } from './passants'

/** Ce qu'on peut prendre dans la rue, et rapporter. */
export type Objet = 'sac' | 'chat'

/** Ce qu'il porte sur lui. `depuis` : en secondes. `auPassage` : il l'a pris sans s'arrêter. */
export interface Charge {
  readonly quoi: Objet
  readonly depuis: number
  readonly auPassage: boolean
}

/** Ce que ses mains prennent, ou donnent, en ce moment. `ou` : là où l'objet était. `a` : celui à qui il le rend. `fait` : l'objet a changé de mains. */
export interface Remise {
  readonly quoi: Objet
  readonly ou: Readonly<Point>
  readonly a: Passant | null
  fait: boolean
}

/** En dessous de cette vitesse, il s'arrête pour ramasser un sac. Au-dessus, il le cueille en passant. En m/s. */
const S_ARRETE = 4.5
/** À cette hauteur près, il est au même niveau. En mètres. */
export const MEME_NIVEAU = 1.7

/** Rien ne l'occupe : ni une scène, ni un pouvoir qui l'emporte, et il a les pieds au sol. */
const libre = (jeu: Jeu): boolean => jeu.corps.auSol && !jeu.tient && !jeu.pouvoirs.enScene && jeu.vie.aTerre === null

/** Il prend ce qui est là. Un chat se prend à deux mains : il s'arrête toujours pour lui, sauf en plein saut. Vrai s'il l'a pris sans s'arrêter. */
export function prendre(jeu: Jeu, quoi: Objet, ou: Readonly<Point>): boolean {
  const pose = libre(jeu) && (quoi === 'chat' || jeu.corps.vitesse < S_ARRETE)
  if (pose) {
    jeu.rue!.remise = { quoi, ou: { ...ou }, a: null, fait: false }
    jeu.lancer('ramasse')
  }
  jeu.signaler({ nom: 'attrapé', x: ou.x, z: ou.z })
  return !pose
}

/** Il le rend à celui qui l'attend. Faux s'il est occupé : ce sera pour plus tard. */
export function rendre(jeu: Jeu, quoi: Objet, a: Passant): boolean {
  if (!libre(jeu)) return false
  jeu.rue!.remise = { quoi, ou: { x: a.x, y: a.y, z: a.z }, a, fait: false }
  jeu.lancer('donne')
  a.recevoir(quoi)
  return true
}
