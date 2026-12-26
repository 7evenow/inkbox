import { fiche, type Groupes, type ValeursDe } from '../../reglages'

/** Ses réglages. */
export const FICHES_DU_DEUXIEME = {
  propulsion: {
    titre: 'Propulsion',
    fiches: {
      vitesse: fiche('Vitesse', 30, [8, 50, 0.5], 'm/s', 'Loin devant, même en l’air et même dans l’autre sens.'),
      hauteur: fiche('Montée', 11, [0, 30, 0.5], 'm/s', 'En regardant droit devant. En regardant vers le ciel, elle monte bien plus.'),
      portee: fiche('Portée vers un toit', 36, [6, 60, 1], 'm', 'S’il y en a un là où tu regardes, elle se pose dessus.'),
      attente: fiche('Temps entre deux', 0.45, [0.05, 2, 0.01], 's', 'Du départ de l’une au départ de l’autre.'),
      perte: fiche('Montée perdue en l’air', 35, [0, 100, 5], '%', 'À chaque nouvelle explosion sans rien toucher. À 0 : elle peut monter sans fin.'),
      duree: fiche('Temps tout droit', 0.12, [0.02, 0.6, 0.01], 's', 'Ensuite elle retombe sur sa lancée.'),
    },
  },
  charge: {
    titre: 'Charge',
    fiches: {
      vitesse: fiche('Vitesse', 21, [10, 40, 0.5], 'm/s', 'Avec Maj gardé, au sol comme sur les murs.'),
      depart: fiche('Départ', 75, [10, 200, 1], 'm/s²', 'Plus haut : elle part plus sec.'),
      virage: fiche('Virage', 330, [60, 1500, 10], '°/s', 'Plus bas : de grandes courbes.'),
      cadence: fiche('Temps entre deux explosions', 0.36, [0.1, 1, 0.01], 's', 'Plus haut : elle avance par à-coups plus longs.'),
      appui: fiche('Pied posé au mur', 0.17, [0, 0.5, 0.01], 's', 'Avant de repartir vers le haut. À 0 : elle monte sans s’y appuyer.'),
      acoup: fiche('Force des à-coups', 16, [0, 100, 1], '%', 'À 0 : sa vitesse reste la même entre deux explosions.'),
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
      force: fiche('Force', 31, [10, 60, 0.5], 'm/s', 'Chargé à fond. Plus haut : elle monte plus haut.'),
    },
  },
} as const satisfies Groupes

export type ReglagesDuDeuxieme = ValeursDe<typeof FICHES_DU_DEUXIEME>
