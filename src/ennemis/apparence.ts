import CORRECTIONS from './corrections.json'
import type { Apparence } from '../affichage/moule'
import { TEINTES } from './teintes'

/** Le modèle des ennemis : toutes leurs pièces, toutes leurs armes et tous leurs gestes à eux. Chacun n'en porte que quelques-unes. */
export const ENNEMI: Apparence = { corrections: CORRECTIONS, modele: () => import('./ennemi.glb?inline'), teintes: TEINTES }
