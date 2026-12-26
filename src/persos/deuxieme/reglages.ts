import { fiche, type Groupes, type ValeursDe } from '../../reglages'

/** Ses réglages. */
export const FICHES_DU_DEUXIEME = {
  propulsion: {
    titre: 'Propulsion',
    fiches: {
      portee: fiche('Portée', 32, [6, 60, 1], 'm', 'Jusqu’au bord que tu regardes.'),
      allure: fiche('Vitesse vers un bord', 30, [8, 60, 1], 'm/s', 'En moyenne : elle part d’un coup, puis ralentit.'),
      frappe: fiche('Temps d’arrêt sur l’explosion', 0.055, [0, 0.2, 0.005], 's', 'Elle l’encaisse, puis elle est jetée. Plus haut : plus lourd.'),
      attente: fiche('Temps entre deux', 0.5, [0, 6, 0.1], 's', 'Une fois arrivée. À 0 : aucun.'),
      enAvance: fiche('Rebond : appui en avance', 0.4, [0.05, 1, 0.01], 's', 'Retenu, elle repart en touchant le bord. Plus haut : plus facile.'),
      enRetard: fiche('Rebond : appui en retard', 0.2, [0, 0.6, 0.01], 's', 'Après avoir touché le bord.'),
      rebondVite: fiche('Rebond : vitesse', 30, [10, 70, 1], 'm/s', 'Au départ du bord, vers là où tu pousses.'),
      rebondHaut: fiche('Rebond : hauteur', 12.5, [0, 30, 0.5], 'm/s', 'Plus haut : un plus grand arc.'),
      nombre: fiche('Sans cible : combien', 1, [0, 5, 1], '', 'Le sol et chaque prise les rendent. À 0 : il lui faut toujours un bord.'),
      vitesse: fiche('Sans cible : vitesse', 30, [8, 50, 0.5], 'm/s', 'Là où tu pousses, même dans l’autre sens.'),
      hauteur: fiche('Sans cible : montée', 11, [0, 30, 0.5], 'm/s', 'En regardant droit devant. Vers le ciel, elle monte bien plus.'),
      duree: fiche('Sans cible : temps tout droit', 0.12, [0.02, 0.6, 0.01], 's', 'Ensuite elle retombe sur sa lancée.'),
    },
  },
  charge: {
    titre: 'Charge',
    fiches: {
      vitesse: fiche('Vitesse', 21, [10, 40, 0.5], 'm/s', 'Avec Maj gardé, au sol comme sur les murs.'),
      depart: fiche('Départ', 75, [10, 200, 1], 'm/s²', 'Plus haut : elle part plus sec.'),
      virage: fiche('Virage', 330, [60, 1500, 10], '°/s', 'Plus bas : de grandes courbes.'),
      cadence: fiche('Temps entre deux explosions', 0.38, [0.1, 1, 0.01], 's', 'Plus haut : elle avance par à-coups plus longs.'),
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
