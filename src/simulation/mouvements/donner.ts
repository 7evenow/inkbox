import type { Objet } from '../rue/remise'
import { suivreLeSol } from './au-sol'
import type { Mouvement } from './contrat'
import { seRanger } from './ramasser'

/** L'objet change de mains à cet instant, et il peut repartir juste après. Le geste entier, selon ce qu'il rend. En secondes. À garder d'accord avec `CHANGE`, dans `sources-perso/rue/animations_rue.py`. */
export const DONNE: { readonly change: number; readonly repart: number; readonly dure: Readonly<Record<Objet, number>> } = { change: 0.86, repart: 1.1, dure: { sac: 1.6, chat: 2.1 } }
/** Ils se font face à cette distance, en mètres, après ce temps, en secondes. */
const [FACE_A_FACE, S_APPROCHE] = [0.94, 0.5]

/** Face à face, il rend le sac ou le chat. L'autre fait le geste qui va avec, au même instant. Seul un incident le lance : voir `rendre`, dans rue/remise.ts. */
export const donner: Mouvement = {
  nom: 'donne',
  tient: true,
  intouchable: true,

  peutCommencer: () => false,

  commencer(jeu) {
    jeu.elan = 0
  },

  /** Interrompu trop tôt, il le lui laisse quand même. */
  finir({ rue }) {
    if (!rue) return
    if (rue.remise?.a) rue.remise.a.porte = rue.remise.quoi
    rue.remise = null
  },

  avancer(jeu, dt) {
    const remise = jeu.rue?.remise
    if (!remise?.a) return 'course'
    const { depuisDebut: temps, ordres } = jeu
    jeu.garderLeSaut()
    seRanger(jeu, remise.a, FACE_A_FACE, S_APPROCHE - temps, dt)
    if (temps >= DONNE.change && !remise.fait) {
      remise.fait = true
      remise.a.porte = remise.quoi
    }
    const decolle = suivreLeSol(jeu, dt)
    if (decolle) return decolle
    return temps >= DONNE.dure[remise.quoi] || (temps >= DONNE.repart && (ordres.force > 0 || jeu.sautDemande > 0)) ? 'course' : null
  },
}
