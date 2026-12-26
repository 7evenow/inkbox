import { fiche, type Groupes, type ValeursDe } from '../../reglages'

/** Ses réglages à lui : ses pouvoirs, ses coups, et ses effets. Dans son code, ils sont dans `jeu.pouvoirs.reglages`. */
export const FICHES_DU_PREMIER = {
  chute: {
    titre: 'Trop haute chute',
    fiches: {
      hauteur: fiche('Hauteur qui casse ses jambes', 9, [3, 40, 0.5], 'm', 'Tombé d’au moins cette hauteur, elles éclatent en encre.'),
      duree: fiche('Temps pour les refaire', 0.9, [0, 3, 0.05], 's', 'À 0 : elles ne cassent jamais.'),
      allure: fiche('Vitesse sans ses jambes', 4, [0, 12, 0.1], 'm/s', 'Il avance encore, au ralenti.'),
    },
  },
  planer: {
    titre: 'Planer',
    fiches: {
      duree: fiche('Temps de vol', 1.6, [0, 10, 0.1], 's', 'Avec Espace gardé en l’air. Il revient avec le second saut. À 0 : il ne plane pas.'),
      depart: fiche('Départ des jets', 2.6, [0.5, 15, 0.1], 'm/s', 'Vitesse de chute où ils partent. Plus bas : plus tôt après le sommet du saut.'),
      descente: fiche('Vitesse de descente', 2.2, [0, 10, 0.1], 'm/s', 'Plus bas : il plane plus loin.'),
      frein: fiche('Force des jets', 42, [10, 150, 1], 'm/s²', 'Plus haut : ils arrêtent sa chute plus vite.'),
      allure: fiche('Vitesse en avant', 10, [2, 25, 0.5], 'm/s', 'Au moins cette vitesse, ou la sienne.'),
    },
  },
  pouvoirs: {
    titre: 'Pouvoirs',
    fiches: {
      encre: fiche('Course d’encre : vitesse', 21, [10, 40, 0.5], 'm/s', 'Avec Maj gardé, au sol comme sur les murs.'),
      encreDepart: fiche('Course d’encre : départ', 65, [10, 200, 1], 'm/s²', 'Plus haut : il part plus sec.'),
      encreVirage: fiche('Course d’encre : virage', 480, [60, 1500, 10], '°/s', 'Plus bas : de grandes courbes.'),
      encreFrein: fiche('Course d’encre : sortie', 14, [0, 60, 1], 'm/s²', 'Maj lâché, il revient à sa course normale.'),
      gouttes: fiche('Réserve d’encre', 2, [1, 9, 1], '', 'En gouttes. Un dash en coûte une.'),
      retour: fiche('Encre : retour au sol', 1, [0, 5, 0.1], 's', 'Pour une goutte. À 0, il retrouve tout en se posant.'),
      rendue: fiche('Encre rendue', 1, [0, 3, 1], '', 'En gouttes, à chaque prise et à chaque obstacle.'),
      distance: fiche('Dash : distance', 5, [1, 15, 0.5], 'm', 'Droit devant, ou là où tu regardes.'),
      pente: fiche('Dash : pente', 55, [0, 85, 5], '°', 'La plus raide, en regardant en haut ou en bas. À 0 : toujours à plat.'),
      duree: fiche('Dash : durée', 0.17, [0.05, 0.6, 0.01], 's', 'Plus bas : il réapparaît plus vite.'),
      sortie: fiche('Dash : vitesse à la sortie', 11.5, [3, 25, 0.5], 'm/s', 'Au moins cette vitesse, ou la sienne.'),
      attente: fiche('Dash : temps entre deux', 0.26, [0.05, 2, 0.01], 's', 'Du départ de l’un au départ de l’autre.'),
      rail: fiche('Rail : longueur', 28, [5, 100, 1], 'm', 'Pour une goutte d’encre.'),
      railVitesse: fiche('Rail : vitesse', 16, [8, 40, 0.5], 'm/s', 'À plat. Moins en montant, plus en descendant.'),
      railVirage: fiche('Rail : virage', 170, [30, 600, 10], '°/s', 'Plus bas : de grandes courbes.'),
      railPente: fiche('Rail : pente', 35, [0, 80, 5], '°', 'La plus raide, en regardant en haut ou en bas.'),
      traverse: fiche('Dash : murs traversés', 3.6, [0, 10, 0.1], 'm', 'Un mur plus épais l’arrête.'),
    },
  },
  grappins: {
    titre: 'Grappins',
    fiches: {
      fouet: fiche('Fouet : portée', 32, [6, 60, 1], 'm', 'Jusqu’au bord que tu regardes.'),
      traction: fiche('Fouet : vitesse', 30, [8, 60, 1], 'm/s', 'En moyenne : il part d’un coup, puis ralentit.'),
      attente: fiche('Fouet : temps entre deux', 0.5, [0, 6, 0.1], 's', 'Une fois arrivé, il se reforme. Sur un adversaire, jamais d’attente. À 0 : aucune.'),
      tendre: fiche('Fouet : temps pour tendre', 0.9, [0.1, 3, 0.05], 's', 'E gardé au sol, pour partir de toutes ses forces.'),
      enAvance: fiche('Propulsion : appui en avance', 0.4, [0.05, 1, 0.01], 's', 'Retenu, il part en touchant le bord. Plus haut : plus facile.'),
      enRetard: fiche('Propulsion : appui en retard', 0.2, [0, 0.6, 0.01], 's', 'Après avoir touché le bord.'),
      propulseVite: fiche('Propulsion : vitesse', 30, [10, 70, 1], 'm/s', 'Au départ du bord, vers là où tu pousses.'),
      propulseHaut: fiche('Propulsion : hauteur', 12.5, [0, 30, 0.5], 'm/s', 'Plus bas : il file plus à plat. Plus haut : un plus grand arc.'),
    },
  },
  combat: {
    titre: 'Combat',
    fiches: {
      portee: fiche('Portée des coups', 8, [2, 20, 0.5], 'm', 'Il file jusqu’à un adversaire à cette distance.'),
      elan: fiche('Vitesse pour l’atteindre', 24, [8, 60, 1], 'm/s', 'Plus haut : il est sur lui plus vite.'),
      garde: fiche('Temps pour l’envoyer en l’air', 0.2, [0.1, 0.6, 0.01], 's', 'Touche gardée au moins ce temps-là.'),
      lourd: fiche('Temps pour le coup lourd', 0.32, [0.1, 1, 0.01], 's', 'Touche de l’arme gardée au moins ce temps-là.'),
      charge: fiche('Temps pour le charger à fond', 0.55, [0.1, 2, 0.05], 's', 'Toujours gardée : aucune garde ne l’arrête plus.'),
      suspension: fiche('Temps en l’air', 1.1, [0.3, 4, 0.1], 's', 'Avant qu’un adversaire soulevé retombe. Chaque coup le remet à zéro.'),
      arret: fiche('Arrêt à l’impact', 100, [0, 300, 5], '%', 'Plus haut : on sent plus le choc. À 0 : aucun.'),
      ralenti: fiche('Coup de grâce : ralenti', 100, [0, 300, 10], '%', 'Un court instant, quand un coup en achève un. À 0 : aucun.'),
      zoom: fiche('Coup de grâce : caméra', 100, [0, 200, 10], '%', 'De combien elle se rapproche. À 0 : elle ne bouge pas.'),
      eclair: fiche('Coup de grâce : éclair', 100, [0, 100, 10], '%', 'L’image qui claque en noir et blanc. À 0 : aucun éclair.'),
      secousse: fiche('Secousse de l’image', 100, [0, 300, 5], '%', 'À chaque coup qui touche.'),
      fouet: fiche('Fouet : portée sur eux', 16, [4, 40, 1], 'm', 'Jusqu’à un adversaire.'),
      attirer: fiche('Fouet : temps pour attirer', 0.18, [0.1, 0.6, 0.01], 's', 'Touche gardée au moins ce temps-là, il vient à toi. Plus court : c’est toi qui y vas.'),
      esquive: fiche('Longueur de l’esquive', 3.2, [1, 8, 0.2], 'm', 'Ctrl, ou B, près d’un adversaire.'),
      parfaite: fiche('Esquive parfaite', 0.32, [0, 1, 0.02], 's', 'Juste avant le coup : l’adversaire en reste sonné.'),
      contre: fiche('Contre : temps entre deux', 0.45, [0, 1.5, 0.05], 's', 'Marteler la touche ne contre jamais. À 0 : aucun contre.'),
      finisher: fiche('Finisher : coups pour remplir', 24, [0, 100, 1], '', 'Les contres, les esquives parfaites et les coups de grâce comptent aussi. À 0 : jamais.'),
    },
  },
  formes: {
    titre: 'Armes',
    fiches: {
      duree: fiche('Arme dehors', 6, [0, 60, 1], 's', 'Après son dernier coup d’arme, elle rentre. À 0 : elle reste dehors.'),
    },
  },
  effets: {
    titre: 'Effets',
    fiches: {
      mots: fiche('Onomatopées', 1, [0, 2.5, 0.05], '×', 'Le WOUCH du dash. 0 : aucun mot.'),
    },
  },
} as const satisfies Groupes

export type ReglagesDuPremier = ValeursDe<typeof FICHES_DU_PREMIER>
