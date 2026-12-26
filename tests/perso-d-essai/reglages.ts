import { fiche, type Groupes, type ValeursDe } from '../../src/reglages'

/** Ses réglages. Ils ont leur onglet à son nom dans le panneau, et personne d'autre ne les voit. */
export const FICHES_D_ESSAI = {
  bond: {
    titre: 'Bond',
    fiches: {
      force: fiche('Force du bond', 16, [5, 30, 0.5], 'm/s', 'Plus haut : il monte plus haut.'),
      nombre: fiche('Bonds en l’air', 2, [1, 5, 1], '', 'Le sol les rend.'),
    },
  },
} as const satisfies Groupes

export type ReglagesDEssai = ValeursDe<typeof FICHES_D_ESSAI>
