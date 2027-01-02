import CORRECTIONS from './corrections.json'
import type { Apparence } from '../affichage/moule'
import { TEINTES } from './teintes'

/** Le modèle des ennemis, sur le corps commun : toutes leurs pièces et toutes leurs armes. Chacun n'en porte que quelques-unes. Leurs gestes sont à part (`outils/rhabiller.mjs`). */
export const ENNEMI: Apparence = { corrections: CORRECTIONS, modele: () => import('./ennemi.glb?inline'), gestes: [() => import('./gestes.glb?inline')], teintes: TEINTES, corpsCommun: true }
