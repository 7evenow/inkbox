import CORRECTIONS from './corrections.json'
import type { Apparence } from '../affichage/moule'
import { TEINTES } from './teintes'

/** Le modèle des PNJ, sur le corps commun : toutes leurs pièces. Chacun n'en porte que quelques-unes. Leurs gestes sont à part (`outils/rhabiller.mjs`). */
export const PNJ: Apparence = { corrections: CORRECTIONS, modele: () => import('./pnj.glb?inline'), gestes: [() => import('./gestes.glb?inline')], teintes: TEINTES, corpsCommun: true }
