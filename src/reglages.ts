/**
 * Toutes les valeurs du jeu, au même endroit.
 *
 * Le jeu relit ces valeurs à chaque pas de calcul : en changer une agit tout de suite.
 * Le panneau de réglages se construit tout seul à partir de cette liste.
 * Unités : mètres, secondes, degrés.
 */

export interface Fiche {
  nom: string
  /** Valeur de départ. */
  depart: number
  min: number
  max: number
  pas: number
  unite: string
  aide: string
}

const fiche = (
  nom: string,
  depart: number,
  [min, max, pas]: readonly [number, number, number],
  unite: string,
  aide: string,
): Fiche => ({ nom, depart, min, max, pas, unite, aide })

export const FICHES = {
  course: {
    titre: 'Course',
    fiches: {
      croisiere: fiche('Vitesse de croisière', 8.8, [3, 20, 0.1], 'm/s', 'Atteinte presque tout de suite.'),
      lancee: fiche('Vitesse lancée', 12.2, [3, 30, 0.1], 'm/s', 'Atteinte en continuant de courir.'),
      dureeElan: fiche('Temps pour se lancer', 1.55, [0.1, 5, 0.05], 's', 'De la croisière à la vitesse lancée.'),
      depart: fiche('Départ', 42, [5, 120, 1], 'm/s²', 'Plus haut : il démarre plus sec.'),
      relance: fiche('Relance', 38, [5, 120, 1], 'm/s²', 'Accélération entre 5 m/s et la croisière.'),
      freinage: fiche('Freinage', 25, [4, 80, 1], 'm/s²', 'Quand on lâche la direction.'),
      virageLent: fiche('Virage à petite vitesse', 890, [100, 2000, 10], '°/s', 'Plus haut : il tourne plus sec.'),
      virageLance: fiche('Virage à pleine vitesse', 395, [60, 1500, 5], '°/s', 'Plus bas : de grandes courbes.'),
      perteVirage: fiche('Vitesse perdue en virage', 4, [0, 40, 1], '%', 'Pour un virage à angle droit.'),
      demiTour: fiche('Freinage du demi-tour', 45, [10, 120, 1], 'm/s²', 'Quand on repart dans l’autre sens.'),
      angleDemiTour: fiche('Angle du demi-tour', 120, [90, 180, 5], '°', 'Au-delà, il freine. À 180, il tourne toujours.'),
      record: fiche('Vitesse maximale', 14.5, [8, 40, 0.5], 'm/s', 'Glissades, roulades et bonds ne lancent pas au-delà.'),
      usure: fiche('Perte de la vitesse gagnée', 3, [0, 20, 0.5], 'm/s²', 'Au-dessus de la vitesse lancée. À 0, il la garde.'),
    },
  },
  saut: {
    titre: 'Saut',
    fiches: {
      impulsion: fiche('Force du saut', 9.3, [3, 20, 0.1], 'm/s', 'Plus haut : il monte plus haut.'),
      montee: fiche('Gravité en montée', 23.5, [5, 60, 0.5], 'm/s²', 'Plus haut : un saut plus sec.'),
      sommet: fiche('Gravité au sommet', 14.5, [2, 60, 0.5], 'm/s²', 'Plus bas : il flotte en haut du saut.'),
      chute: fiche('Gravité en chute', 29, [5, 80, 0.5], 'm/s²', 'Plus haut : il retombe plus vite.'),
      appuiCourt: fiche('Coupe du petit saut', 42, [0, 120, 1], 'm/s²', 'En courant, freine la montée dès qu’on lâche Espace.'),
      controle: fiche('Contrôle en l’air', 24, [0, 80, 1], 'm/s²', 'Pour corriger sa trajectoire.'),
      chuteMax: fiche('Chute maximale', 27, [8, 60, 1], 'm/s', 'Il ne tombe jamais plus vite.'),
      tolAvant: fiche('Tolérance avant le sol', 0.14, [0, 0.4, 0.01], 's', 'Un appui un peu trop tôt compte quand même.'),
      tolApres: fiche('Tolérance après le bord', 0.12, [0, 0.4, 0.01], 's', 'Un appui un peu trop tard compte quand même.'),
      elanPente: fiche('Élan des pentes', 60, [0, 150, 5], '%', 'Hauteur gagnée en sautant sur une montée.'),
      bond: fiche('Vitesse gagnée par bond', 5.5, [0, 30, 0.5], '%', 'Quand il ressaute dès qu’il touche le sol.'),
      delaiBond: fiche('Tolérance du bond', 0.16, [0, 0.5, 0.01], 's', 'Après avoir touché le sol.'),
      superSaut: fiche('Force du super saut', 6.2, [0, 20, 0.1], 'm/s', 'En plus, avec Espace gardé à l’arrêt.'),
      charge: fiche('Temps pour le charger', 0.6, [0.1, 3, 0.05], 's', 'Avant, le saut monte déjà un peu plus haut.'),
      second: fiche('Force du second saut', 9, [3, 20, 0.1], 'm/s', 'Espace encore une fois, en l’air.'),
      enLAir: fiche('Sauts en l’air', 1, [0, 5, 1], '', 'Le sol et chaque nouvelle prise les rendent. À 0 : aucun.'),
    },
  },
  glisse: {
    titre: 'Glisse',
    fiches: {
      gain: fiche('Vitesse gagnée en glissant', 12, [0, 60, 1], '%', 'Au début de la glissade.'),
      elan: fiche('Temps sans frottement', 0.45, [0, 3, 0.05], 's', 'Ensuite, le sol le ralentit.'),
      frottement: fiche('Frottement', 9, [0, 40, 0.5], 'm/s²', 'Plus bas : il glisse plus loin si Ctrl est gardé.'),
      dureeMin: fiche('Glissade la plus courte', 0.4, [0.1, 1.5, 0.05], 's', 'Quand Ctrl est à peine touché.'),
      virage: fiche('Virage en glissant', 80, [0, 400, 5], '°/s', 'Plus haut : il tourne plus sec.'),
      pente: fiche('Élan des descentes', 20, [0, 60, 1], 'm/s²', 'Plus haut : les pentes le lancent.'),
      tolerance: fiche('Tolérance avant le sol', 0.2, [0, 0.6, 0.01], 's', 'Ctrl pressé un peu trop tôt compte quand même.'),
      hauteurRoulade: fiche('Roulade : hauteur de chute', 2.4, [0.5, 12, 0.1], 'm', 'Tombé d’au moins cette hauteur, il roule.'),
      airRoulade: fiche('Roulade : temps en l’air', 1.2, [0.3, 4, 0.05], 's', 'Ou après un vol au moins aussi long.'),
      gainRoulade: fiche('Vitesse gagnée en roulant', 10, [0, 60, 1], '%', 'La chute le relance.'),
      dureeRoulade: fiche('Durée de la roulade', 0.36, [0.2, 1.2, 0.01], 's', 'Plus bas : il se relève plus vite.'),
    },
  },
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
  parkour: {
    titre: 'Parkour',
    fiches: {
      franchir: fiche('Hauteur à franchir', 1.6, [0.5, 2, 0.05], 'm', 'Plus haut que ça, il se hisse.'),
      allure: fiche('Vitesse gardée au minimum', 7.6, [3, 14, 0.1], 'm/s', 'Un obstacle ou un mur le relance à cette vitesse.'),
      hisser: fiche('Vitesse pour se hisser', 100, [40, 250, 5], '%', 'Plus haut : il est plus vite sur le toit.'),
      grimpe: fiche('Hauteur grimpée', 3, [0, 8, 0.1], 'm', 'En courant droit dans un mur.'),
      descente: fiche('Descente contre un mur', 3.2, [0, 15, 0.1], 'm/s', 'Quand il freine contre lui.'),
      dureeMur: fiche('Durée d’une course murale', 1.9, [0.3, 6, 0.1], 's', 'Ensuite, il retombe.'),
      poidsMur: fiche('Poids en course murale', 5, [0, 30, 0.5], 'm/s²', 'Plus bas : il court plus à plat.'),
      rebondHaut: fiche('Appui mural : hauteur', 8.8, [3, 20, 0.1], 'm/s', 'Quand il repousse un mur.'),
      rebondLoin: fiche('Appui mural : distance', 6.7, [2, 16, 0.1], 'm/s', 'De combien il s’écarte du mur.'),
      allonge: fiche('Allonge pour les barres', 0.34, [0, 2, 0.02], 'm', 'En plus de ses bras : il les attrape de plus loin.'),
      lancer: fiche('Élan en quittant une barre', 6.8, [2, 16, 0.1], 'm/s', 'Au moins cette vitesse, ou la sienne.'),
      poteau: fiche('Vitesse autour d’un poteau', 100, [30, 250, 5], '%', 'Plus haut : il tourne plus vite.'),
      gouttiere: fiche('Vitesse sur une gouttière', 5.6, [1, 15, 0.1], 'm/s', 'En montant.'),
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
      attaque: fiche('Temps entre deux attaques', 1.8, [0, 8, 0.1], 's', 'Une fois frappés, ils se défendent. À 0 : jamais.'),
      signe: fiche('Temps pour réagir', 0.75, [0.3, 2, 0.05], 's', 'Entre le signe et le coup.'),
      parade: fiche('Ils se couvrent', 25, [0, 100, 5], '%', 'Une fois frappés. Le coup gardé ouvre leur garde.'),
      esquive: fiche('Longueur de l’esquive', 3.2, [1, 8, 0.2], 'm', 'Ctrl, ou B, près d’un adversaire.'),
      parfaite: fiche('Esquive parfaite', 0.32, [0, 1, 0.02], 's', 'Juste avant le coup : l’adversaire en reste sonné.'),
      contre: fiche('Contre : temps entre deux', 0.45, [0, 1.5, 0.05], 's', 'Marteler la touche ne contre jamais. À 0 : aucun contre.'),
      finisher: fiche('Finisher : coups pour remplir', 24, [0, 100, 1], '', 'Les contres, les esquives parfaites et les coups de grâce comptent aussi. À 0 : jamais.'),
      retour: fiche('Temps pour se reformer', 2.5, [0.5, 20, 0.5], 's', 'Une fois qu’il s’est défait en encre.'),
    },
  },
  formes: {
    titre: 'Armes',
    fiches: {
      duree: fiche('Arme dehors', 6, [0, 60, 1], 's', 'Après son dernier coup d’arme, elle rentre. À 0 : elle reste dehors.'),
    },
  },
  camera: {
    titre: 'Caméra',
    fiches: {
      distance: fiche('Distance', 4.45, [2, 12, 0.05], 'm', 'À l’arrêt.'),
      recul: fiche('Recul avec la vitesse', 0.085, [0, 0.4, 0.005], 'm par m/s', '3 m de plus au maximum.'),
      hauteur: fiche('Hauteur visée', 1.4, [0.3, 3, 0.05], 'm', 'Le point que la caméra regarde.'),
      hauteurBasse: fiche('Hauteur visée au ras du sol', 1.05, [0.3, 3, 0.05], 'm', 'En glissade et en roulade.'),
      champ: fiche('Champ de vision', 62, [40, 100, 1], '°', 'Plus haut : on voit plus large.'),
      champVitesse: fiche('Champ avec la vitesse', 1.5, [0, 4, 0.1], '° par m/s', 'Donne l’impression de vitesse.'),
      suivi: fiche('Suivi', 12.5, [2, 40, 0.5], '', 'Plus haut : la caméra colle au perso.'),
      suiviHauteur: fiche('Suivi en hauteur', 9, [2, 40, 0.5], '', 'Pendant les sauts et les chutes.'),
      souris: fiche('Vitesse de la souris', 1, [0.2, 3, 0.05], '×', 'Sensibilité du regard.'),
      retour: fiche('Retour derrière lui', 1.5, [0, 6, 0.1], '', '0 : la caméra ne tourne jamais seule.'),
    },
  },
  dessin: {
    titre: 'Dessin',
    fiches: {
      trait: fiche('Épaisseur du trait', 1, [0, 2.5, 0.05], '×', 'Les contours à l’encre.'),
      traitPerso: fiche('Trait du perso', 1.15, [0, 2.5, 0.05], '×', 'Un peu plus épais que le décor.'),
      trame: fiche('Trame', 1, [0, 2, 0.05], '×', 'Force des points de manga dans l’ombre.'),
      points: fiche('Taille des points', 7, [4, 20, 0.5], 'px', 'Écart entre deux points de trame.'),
      grain: fiche('Grain', 1, [0, 3, 0.1], '×', 'Le grain du papier.'),
      poussiere: fiche('Poussière', 1, [0, 2.5, 0.05], '×', 'Les petits nuages sous ses pieds.'),
      mots: fiche('Onomatopées', 1, [0, 2.5, 0.05], '×', 'Le WOUCH du dash. 0 : aucun mot.'),
      soleil: fiche('Direction du soleil', 108, [0, 360, 1], '°', 'Fait tourner les ombres.'),
      hauteurSoleil: fiche('Hauteur du soleil', 52, [15, 88, 1], '°', 'Plus bas : des ombres plus longues.'),
    },
  },
  perso: {
    titre: 'Perso',
    fiches: {
      cadence: fiche('Cadence des pas', 1.35, [0.8, 2.6, 0.05], '×', 'Vitesse maximale des jambes.'),
      penche: fiche('Penché en virage', 1, [0, 2.5, 0.05], '×', 'Il s’incline dans les courbes.'),
      buste: fiche('Penché au départ', 1, [0, 2.5, 0.05], '×', 'Il se jette en avant quand il accélère.'),
      souplesse: fiche('Écrasement', 1, [0, 2.5, 0.05], '×', 'À l’impulsion et à la réception.'),
      fondu: fiche('Fondu des gestes', 0.09, [0.01, 0.4, 0.01], 's', 'Passage d’un mouvement au suivant.'),
    },
  },
  son: {
    titre: 'Son',
    fiches: {
      volume: fiche('Volume', 70, [0, 100, 5], '%', 'Tous les bruitages. M coupe ou remet le son.'),
      pas: fiche('Bruit des pas', 100, [0, 200, 5], '%', 'Plus il court vite, plus ils claquent.'),
    },
  },
  temps: {
    titre: 'Temps',
    fiches: {
      vitesse: fiche('Vitesse du jeu', 100, [5, 200, 5], '%', 'Plus bas : tout au ralenti, pour bien voir.'),
    },
  },
} as const satisfies Record<string, { titre: string; fiches: Record<string, Fiche> }>

type Fiches = typeof FICHES

/** Les valeurs en cours : `reglages.course.croisiere`, par exemple. */
export type Reglages = {
  -readonly [G in keyof Fiches]: { -readonly [R in keyof Fiches[G]['fiches']]: number }
}

/** Un jeu de valeurs neuf, égal aux valeurs de départ. */
export function reglagesDeDepart(): Reglages {
  const valeurs = Object.entries(FICHES).map(([groupe, { fiches }]) => [
    groupe,
    Object.fromEntries(Object.entries(fiches).map(([nom, { depart }]) => [nom, depart])),
  ])
  return Object.fromEntries(valeurs) as Reglages
}

/** Un réglage du jeu : sa fiche, et de quoi lire ou changer sa valeur. */
export interface Reglage {
  /** Son nom dans le code : `course.croisiere`, par exemple. */
  cle: string
  groupe: keyof Fiches
  fiche: Fiche
  valeur: number
}

/** Tous les réglages, dans l'ordre du panneau. Changer `valeur` change le jeu. */
export function lister(reglages: Reglages): Reglage[] {
  return (Object.keys(FICHES) as (keyof Fiches)[]).flatMap((groupe) => {
    const valeurs: Record<string, number> = reglages[groupe]
    return Object.entries<Fiche>(FICHES[groupe].fiches).map(([nom, fiche]) => ({
      cle: `${groupe}.${nom}`,
      groupe,
      fiche,
      get valeur() {
        return valeurs[nom]!
      },
      set valeur(valeur: number) {
        valeurs[nom] = arrondir(fiche, valeur)
      },
    }))
  })
}

export const estChange = ({ fiche, valeur }: Reglage): boolean => valeur !== fiche.depart

/** Garde une valeur dans ses limites, sur un cran du curseur. */
function arrondir({ min, max, pas }: Fiche, valeur: number): number {
  const cran = min + Math.round((valeur - min) / pas) * pas
  return Number(Math.min(max, Math.max(min, cran)).toFixed(decimales(pas)))
}

/** Le nombre de chiffres après la virgule d'un pas : 2 pour 0,05. */
const decimales = (pas: number): number => (String(pas).split('.')[1] ?? '').length

/** La valeur telle qu'on la lit : « 8,8 m/s ». */
export function enTexte({ pas, unite }: Fiche, valeur: number): string {
  const nombre = valeur.toLocaleString('fr-FR', { minimumFractionDigits: decimales(pas), maximumFractionDigits: decimales(pas) })
  if (unite === '') return nombre
  return unite === '×' ? `× ${nombre}` : `${nombre} ${unite}`
}
