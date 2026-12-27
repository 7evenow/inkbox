import { fiche, type Groupes, type ValeursDe } from '../../reglages'

/** Ses réglages. */
export const FICHES_DU_DEUXIEME = {
  propulsion: {
    titre: 'Propulsion',
    fiches: {
      portee: fiche('Portée', 38, [6, 60, 1], 'm', 'Jusqu’au bord que tu regardes.'),
      allure: fiche('Vitesse vers un bord', 32, [8, 60, 1], 'm/s', 'En moyenne : elle part d’un coup, puis ralentit.'),
      frappe: fiche('Temps d’arrêt sur l’explosion', 0.04, [0, 0.2, 0.005], 's', 'Elle l’encaisse, puis elle est jetée. Plus haut : plus lourd.'),
      attente: fiche('Temps entre deux', 0.3, [0, 6, 0.1], 's', 'Une fois arrivée. À 0 : aucun.'),
      enAvance: fiche('Rebond : appui en avance', 0.4, [0.05, 1, 0.01], 's', 'Retenu, elle repart en touchant le bord. Plus haut : plus facile.'),
      enRetard: fiche('Rebond : appui en retard', 0.2, [0, 0.6, 0.01], 's', 'Après avoir touché le bord.'),
      rebondVite: fiche('Rebond : vitesse', 31, [10, 70, 1], 'm/s', 'Au départ du bord, vers là où tu pousses.'),
      rebondHaut: fiche('Rebond : hauteur', 12.5, [0, 30, 0.5], 'm/s', 'Plus haut : un plus grand arc.'),
      nombre: fiche('Sans cible : combien', 1, [0, 5, 1], '', 'Le sol et chaque prise les rendent. À 0 : il lui faut toujours un bord.'),
      vitesse: fiche('Sans cible : vitesse', 31, [8, 50, 0.5], 'm/s', 'Là où tu pousses, même dans l’autre sens.'),
      hauteur: fiche('Sans cible : montée', 11, [0, 30, 0.5], 'm/s', 'En regardant droit devant. Vers le ciel, elle monte bien plus.'),
      duree: fiche('Sans cible : temps tout droit', 0.12, [0.02, 0.6, 0.01], 's', 'Ensuite elle retombe sur sa lancée.'),
    },
  },
  combat: {
    titre: 'Corps à corps',
    fiches: {
      portee: fiche('Portée', 7, [2, 14, 0.5], 'm', 'Elle se jette sur quelqu’un à cette distance.'),
      elan: fiche('Vitesse de l’élan', 21, [8, 50, 1], 'm/s', 'Pour arriver sur lui. Plus bas : plus lourd.'),
      lourd: fiche('Appui pour un coup lourd', 0.18, [0.08, 0.6, 0.01], 's', 'La touche gardée ce temps-là. Plus court, un appui rapide risque d’en donner un.'),
      arret: fiche('Arrêt sur le choc', 100, [0, 250, 5], '%', 'Tout s’arrête un instant quand un coup touche. Plus haut : plus lourd.'),
      secousse: fiche('Secousses', 100, [0, 200, 5], '%', 'De l’image, quand un coup touche.'),
      suspension: fiche('Temps en l’air', 1.05, [0.2, 3, 0.05], 's', 'Envoyé en l’air, il y reste ce temps-là, et autant après chaque coup.'),
      bond: fiche('Propulsion sur un ennemi : portée', 10, [0, 24, 0.5], 'm', 'S’il est devant toi. À 0 : elle vise toujours la ville.'),
      vitesse: fiche('Propulsion sur un ennemi : vitesse', 24, [8, 60, 1], 'm/s', 'Plus bas : elle se voit mieux.'),
      parfaite: fiche('Contre, esquive parfaite : appui en avance', 0.32, [0, 1, 0.02], 's', 'Juste avant le coup, quand les traits autour de sa tête sont jaunes. Plus haut : plus facile.'),
      esquive: fiche('Esquive : distance', 3.2, [1, 8, 0.2], 'm', 'Ctrl, ou rond, près d’un adversaire. Vue au dernier moment, elle va un peu plus loin.'),
      contre: fiche('Contre : temps entre deux', 0.45, [0, 1.5, 0.05], 's', 'Marteler la touche ne contre jamais. À 0 : aucun contre.'),
      eclair: fiche('Coup de grâce : éclair', 100, [0, 100, 5], '%', 'L’image claque en noir et blanc quand elle l’achève. À 0 : jamais.'),
      finisher: fiche('Coup de grâce : coups pour remplir la mèche', 24, [0, 100, 1], '', 'Les contres, les esquives au dernier moment et ceux qu’elle achève comptent aussi. À 0 : jamais.'),
    },
  },
  charge: {
    titre: 'Charge',
    fiches: {
      vitesse: fiche('Vitesse', 21, [10, 40, 0.5], 'm/s', 'Avec Maj gardé, au sol comme sur les murs.'),
      depart: fiche('Départ', 75, [10, 200, 1], 'm/s²', 'Plus haut : elle part plus sec.'),
      virage: fiche('Virage', 340, [60, 1500, 10], '°/s', 'Plus bas : de grandes courbes.'),
      cadence: fiche('Temps entre deux coups forts', 0.6, [0.1, 2, 0.05], 's', 'À peu près : ses paumes crépitent sans arrêt, et claquent plus fort sans rythme.'),
      appui: fiche('Pied posé au mur', 0.17, [0, 0.5, 0.01], 's', 'Avant de repartir vers le haut. À 0 : elle monte sans s’y appuyer.'),
    },
  },
  vol: {
    titre: 'Vol',
    fiches: {
      duree: fiche('Réserve', 4, [0, 20, 0.1], 's', 'Avec Maj gardé en l’air, à plat. Monter la vide plus vite, plonger l’épargne. Le sol et chaque prise la rendent. À 0 : elle ne vole pas.'),
      allure: fiche('Vitesse', 23, [10, 40, 0.5], 'm/s', 'Celle que tiennent ses mains. En plongeant, elle va bien plus vite.'),
      force: fiche('Poussée', 40, [5, 150, 1], 'm/s²', 'Plus haut : elle retrouve sa vitesse plus vite.'),
      virage: fiche('Virage', 170, [40, 600, 10], '°/s', 'Plus bas : de grandes courbes.'),
    },
  },
  speciaux: {
    titre: 'Boulet et traînée',
    fiches: {
      vitesse: fiche('Boulet : vitesse', 54, [20, 90, 1], 'm/s', 'L1 et R1, ou X et E. Au départ.'),
      portee: fiche('Boulet : distance', 40, [8, 80, 1], 'm', 'S’il ne rencontre aucun mur.'),
      allure: fiche('Traînée : vitesse', 30, [12, 60, 1], 'm/s', 'L1 et R2, ou X et Maj. Au sol, aux murs et en l’air.'),
      duree: fiche('Traînée : durée', 1.7, [0.4, 6, 0.1], 's', 'Elle vide la réserve de vol en ce temps-là.'),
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
