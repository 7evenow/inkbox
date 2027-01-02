import { choix, fiche, type Groupes, type ValeursDe } from '../../reglages'

/** Ses réglages. */
export const FICHES_DU_DEUXIEME = {
  propulsion: {
    titre: 'Propulsion',
    fiches: {
      portee: fiche('Portée', 38, [6, 60, 1], 'm', 'Jusqu’au bord que tu regardes.'),
      allure: fiche('Vitesse vers un bord', 32, [8, 60, 1], 'm/s', 'En moyenne : elle part d’un coup, puis ralentit.'),
      frappe: fiche('Temps d’arrêt sur l’explosion', 0.04, [0, 0.2, 0.005], 's', 'Elle l’encaisse, puis elle est jetée. Plus haut : plus lourd.'),
      appui: fiche('Départ : temps d’appui', 0.1, [0, 0.25, 0.005], 's', 'Elle se ramasse, puis l’explosion la jette : on voit son départ. À 0 : elle part aussitôt.'),
      attente: fiche('Temps entre deux', 0.3, [0, 6, 0.1], 's', 'Une fois arrivée. À 0 : aucun.'),
      fenetre: fiche('Renvoi : saut en avance', 0.5, [0.05, 1, 0.01], 's', 'Avant de toucher le bord, au moins. Plus tôt que ça, l’appui ne compte pas. Plus haut : plus facile.'),
      partDuVol: fiche('Renvoi : saut en avance, de loin', 60, [0, 100, 5], '%', 'Un long vol laisse plus de temps : la fin du vol où le saut compte. À 0 : toujours le même temps.'),
      enRetard: fiche('Renvoi : saut en retard', 0.25, [0, 0.6, 0.01], 's', 'Après avoir touché le bord.'),
      garde: fiche('Renvoi vers le haut : saut gardé', 0.18, [0.1, 0.4, 0.01], 's', 'Tapé dans la fenêtre et gardé ce temps-là : elle repart vers le ciel. Plus court : plus facile, mais un simple appui risque d’en donner un.'),
      rebondVite: fiche('Renvoi : vitesse', 31, [10, 70, 1], 'm/s', 'Au moins. Vers là où tu pousses, et jamais moins vite qu’elle n’arrivait.'),
      rebondHaut: fiche('Renvoi : hauteur', 12.5, [0, 30, 0.5], 'm/s', 'Plus haut : un plus grand arc.'),
      nombre: fiche('Sans cible : combien', 1, [0, 5, 1], '', 'Le sol et chaque prise les rendent. À 0 : il lui faut toujours un bord.'),
      vitesse: fiche('Sans cible : vitesse', 31, [8, 50, 0.5], 'm/s', 'Là où tu pousses, même dans l’autre sens.'),
      hauteur: fiche('Sans cible : montée', 11, [0, 30, 0.5], 'm/s', 'En regardant droit devant. Vers le ciel, elle monte bien plus.'),
      duree: fiche('Sans cible : temps tout droit', 0.12, [0.02, 0.6, 0.01], 's', 'Ensuite elle retombe sur sa lancée.'),
    },
  },
  combat: {
    titre: 'Corps à corps',
    fiches: {
      boxe: fiche('Nouveau combo', 1, [0, 1, 1], '', 'Carré : quatre combos de quatre coups, chacun avec son caractère. Le jeu les mélange. Triangle conclut : vers le haut après un coup, en face après deux, tout autour après trois. À 0 : les anciens enchaînements.'),
      lequelTir: fiche('Combo de tirs à revoir', 0, [0, 4, 1], '', '0 : le jeu les mélange. 1 : sec. 2 : toupie. 3 : sur les mains. 4 : aérien.'),
      lequel: fiche('Combo à revoir', 0, [0, 4, 1], '', '0 : le jeu les mélange. 1 : rafale. 2 : tournante. 3 : corps à corps. 4 : sautée.'),
      file: fiche('Membre qui file', 100, [0, 200, 5], '%', 'Juste avant de toucher, le bras ou la jambe disparaît dans une traînée à ses couleurs. À 0 : jamais.'),
      grossit: fiche('Membres qui grossissent', 30, [0, 200, 5], '%', 'Le poing ou le pied, juste quand il touche. À 0 : jamais.'),
      impact: fiche('Force des impacts', 100, [0, 200, 5], '%', 'L’éclat, les traits et l’air qui claquent autour d’elle à chaque coup du nouveau combo.'),
      camera: fiche('Caméra pendant le combo', 100, [0, 200, 5], '%', 'Elle se rapproche et vient un peu de côté, pour voir les coups. À 0 : elle reste derrière.'),
      copies: fiche('Membres multiples', 100, [0, 200, 5], '%', 'Les copies qu’un gros coup laisse derrière lui. À 0 : aucune.'),
      dessin: fiche('Impact dessiné', 75, [0, 100, 5], '%', 'L’image claque en deux couleurs quand un gros coup touche. À 0 : jamais.'),
      portee: fiche('Portée', 7, [2, 14, 0.5], 'm', 'Elle se jette sur quelqu’un à cette distance, au premier coup.'),
      porteeLancee: fiche('Portée, combo lancé', 10, [2, 20, 0.5], 'm', 'Dès qu’un coup a touché, elle va chercher le suivant jusque-là.'),
      elan: fiche('Vitesse de l’élan', 21, [8, 50, 1], 'm/s', 'Pour arriver sur lui. Plus bas : plus lourd.'),
      lourd: fiche('Appui pour un coup lourd', 0.18, [0.08, 0.6, 0.01], 's', 'La touche gardée ce temps-là. Plus court, un appui rapide risque d’en donner un.'),
      arret: fiche('Arrêt sur le choc', 100, [0, 250, 5], '%', 'Tout s’arrête un instant quand un coup touche. Plus haut : plus lourd.'),
      secousse: fiche('Secousses', 100, [0, 200, 5], '%', 'De l’image, quand un coup touche.'),
      suspension: fiche('Temps en l’air', 1.05, [0.2, 3, 0.05], 's', 'Envoyé en l’air, il y reste ce temps-là, et autant après chaque coup.'),
      bond: fiche('Propulsion sur un ennemi : portée', 10, [0, 24, 0.5], 'm', 'S’il est devant toi. À 0 : elle vise toujours la ville.'),
      vitesse: fiche('Propulsion sur un ennemi : vitesse', 24, [8, 60, 1], 'm/s', 'Plus bas : elle se voit mieux.'),
      parfaite: fiche('Contre, esquive parfaite : appui en avance', 0.32, [0, 1, 0.02], 's', 'Juste avant le coup, quand le signe au-dessus de sa tête est jaune. Plus haut : plus facile.'),
      esquive: fiche('Esquive : distance', 3.2, [1, 8, 0.2], 'm', 'Ctrl, ou rond, avec ou sans adversaire. Près de quelqu’un, c’est la longueur du tour qu’elle fait autour de lui. Vue au dernier moment, elle va un peu plus loin.'),
      glissee: fiche('Esquive de côté, sans ennemi : en glissant', 70, [0, 100, 5], '%', 'Une fois sur combien elle glisse sur ses pieds. Le reste du temps, elle se jette. À 0 : jamais.'),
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
    titre: 'Éclipse',
    fiches: {
      portee: fiche('Distance', 80, [20, 200, 5], 'm', 'L1 et R2, ou X et Maj, gardés à fond. Un appui bref va trois fois moins loin.'),
    },
  },
  elan: {
    titre: 'Élan en l’air',
    fiches: {
      garde: fiche('Élan gardé', 85, [0, 100, 5], '%', 'Lancée par une explosion ou par son vol, sans rien pousser. À 0 : elle ralentit comme après un simple saut.'),
      salto: choix('Salto arrière au sommet', ['Oui', 'Non'], 'Son vol lâché en montant, s’il lui reste assez de temps en l’air.'),
      pose: choix('Montée, sommet et chute', ['Calculés', 'Animations'], 'Ses poses en l’air. Son départ et sa réception restent des animations.'),
      leger: fiche('Légèreté', 50, [0, 80, 5], '%', 'Lancée, elle monte plus haut et flotte avant de retomber. À 0 : elle pèse autant qu’après un simple saut.'),
    },
  },
  chute: {
    titre: 'Chute, au choix',
    fiches: {
      plane: fiche('À plat : vitesse', 15, [6, 40, 0.5], 'm/s', 'Sans rien demander. Plus bas : elle plane plus longtemps.'),
      pique: fiche('En piqué : vitesse', 32, [15, 50, 1], 'm/s', 'En regardant vers le bas et en poussant devant toi. Lève le regard : elle se redresse et file.'),
      frein: fiche('Freinée par ses paumes : vitesse', 7, [0, 20, 0.5], 'm/s', 'En tirant à l’opposé de son élan. À 0 : elle ne freine pas.'),
      tient: fiche('Freinée par ses paumes : durée', 1.6, [0, 6, 0.1], 's', 'Le sol et chaque prise la rendent.'),
      seule: fiche('Sans explosion : au bout de', 0.6, [0.3, 5, 0.1], 's', 'Tombée d’un toit, elle se penche et devient contrôlable après ce temps de chute. Au maximum : jamais, ou presque.'),
      sol: fiche('Se remet debout : avant le sol', 0.25, [0.1, 1.2, 0.05], 's', 'Un petit coup de ses paumes la redresse. Plus court : elle reste à plat plus près du sol.'),
      virage: fiche('Virage', 150, [0, 400, 10], '°/s', 'Elle tourne sans perdre son élan. À 0 : de larges courbes, comme avant.'),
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
