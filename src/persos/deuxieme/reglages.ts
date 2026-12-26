import { fiche, type Groupes, type ValeursDe } from '../../reglages'

/** Ses réglages. */
export const FICHES_DU_DEUXIEME = {
  propulsion: {
    titre: 'Propulsion',
    fiches: {
      vitesse: fiche('Vitesse', 22, [8, 50, 0.5], 'm/s', 'Là où tu regardes, même en l’air et même dans l’autre sens.'),
      duree: fiche('Temps tout droit', 0.17, [0.05, 0.6, 0.01], 's', 'Ensuite elle retombe sur sa lancée.'),
      nombre: fiche('Explosions en réserve', 3, [1, 9, 1], '', 'Le sol les rend, chaque prise en rend une.'),
      retour: fiche('Temps pour en refaire une', 0.45, [0, 3, 0.05], 's', 'Les pieds au sol. À 0 : toutes en se posant.'),
      attente: fiche('Temps entre deux', 0.2, [0.05, 2, 0.01], 's', 'Du départ de l’une au départ de l’autre.'),
      hauteur: fiche('Montée la plus forte', 13.5, [3, 30, 0.5], 'm/s', 'En regardant vers le ciel.'),
    },
  },
  charge: {
    titre: 'Charge',
    fiches: {
      vitesse: fiche('Vitesse', 21, [10, 40, 0.5], 'm/s', 'Avec Maj gardé, au sol comme sur les murs.'),
      depart: fiche('Départ', 75, [10, 200, 1], 'm/s²', 'Plus haut : elle part plus sec.'),
      virage: fiche('Virage', 330, [60, 1500, 10], '°/s', 'Plus bas : de grandes courbes.'),
      cadence: fiche('Temps entre deux explosions', 0.27, [0.1, 1, 0.01], 's', 'Plus haut : elle avance par à-coups plus longs.'),
      acoup: fiche('Force des à-coups', 34, [0, 100, 1], '%', 'À 0 : sa vitesse reste la même entre deux explosions.'),
    },
  },
  vol: {
    titre: 'Vol',
    fiches: {
      duree: fiche('Temps de vol', 1.4, [0, 10, 0.1], 's', 'Avec Espace gardé en l’air. Le sol et chaque prise le rendent. À 0 : elle ne vole pas.'),
      montee: fiche('Montée', 7.5, [0, 20, 0.5], 'm/s', 'Plus haut : elle prend plus d’altitude.'),
      force: fiche('Poussée', 46, [10, 150, 1], 'm/s²', 'Plus haut : elle arrête sa chute plus vite.'),
      allure: fiche('Vitesse en avant', 13, [2, 30, 0.5], 'm/s', 'Au moins cette vitesse, ou la sienne.'),
    },
  },
  superSaut: {
    titre: 'Super saut',
    fiches: {
      temps: fiche('Temps pour le charger', 0.65, [0, 3, 0.05], 's', 'Espace gardé au sol, même en courant. À 0 : elle saute dès l’appui, comme tout le monde.'),
      force: fiche('Force', 22, [10, 45, 0.5], 'm/s', 'Chargé à fond. Plus haut : elle monte plus haut.'),
    },
  },
} as const satisfies Groupes

export type ReglagesDuDeuxieme = ValeursDe<typeof FICHES_DU_DEUXIEME>
