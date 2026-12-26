import type { Apparence } from '../affichage/moule'
import { TEINTES } from './teintes'

/** Le modèle des PNJ : toutes leurs pièces et tous leurs gestes. Chacun n'en porte que quelques-unes. */
export const PNJ: Apparence = { modele: () => import('./pnj.glb?inline'), teintes: TEINTES }
